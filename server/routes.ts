import fs from 'node:fs';
import path from 'node:path';
import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import {
  deriveTournamentFinalPlacements,
  resolveBracketFixtures,
  validateEntriesEligibility,
} from '../src/domain/bracketEngine';
import {
  canPublishMediaItem,
  validateBase64ImageUpload,
} from '../src/domain/mediaValidation';
import { validateResultInput } from '../src/domain/resultValidation';
import { computeStandings } from '../src/domain/scoringEngine';
import { OFFICIAL_VENUES } from '../src/domain/officialSeed';
import {
  buildVenueSearchQuery,
  isGoogleMapsQuotaExceeded,
  parsePlacesTextSearchResponse,
  type VenueMapLocation,
} from '../src/domain/venueMapUtils';
import type {
  Announcement,
  ArchiveEditionRecord,
  AthleteEntry,
  CommunityMessage,
  EventResult,
  EventStatus,
  HouseId,
  MedalAward,
  MediaStory,
  PublicBootstrapPayload,
  ResultStatus,
  StaffRole,
} from '../src/domain/types';
import {
  type AuthenticatedRequest,
  type RoleCredentialMap,
  getRoleConfigurationStatus,
  hashPasscode,
  issueSessionToken,
  requireAuth,
  requireRole,
  verifyRolePasscode,
} from './auth';
import {
  getActiveBackendMode,
  resolveSafeUploadPath,
  store,
} from './store';
import { SlidingWindowRateLimiter } from './rateLimiter';

const VALID_HOUSES = new Set<HouseId>([
  'group-a',
  'group-b',
  'group-c',
  'group-d',
]);

const VALID_RESULT_STATUSES = new Set<ResultStatus>([
  'FINISHED',
  'DNS',
  'DNF',
  'DQ',
  'WITHDRAWN',
  'UNRANKED',
]);

const VALID_MEDALS = new Set<MedalAward>(['gold', 'silver', 'bronze', 'none']);
const VALID_EVENT_STATUSES = new Set<EventStatus>([
  'scheduled',
  'live',
  'completed',
  'canceled',
]);

function cleanString(val: unknown, maxLen = 240): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function asyncHandler(
  fn: (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => Promise<void> | void,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req as AuthenticatedRequest, res, next)).catch(next);
  };
}

export function buildApiRouter(): Router {
  const router = Router();

  // Prevent browser/proxy caching of private staff/auth endpoints (T11 Back-button safety)
  router.use(
    ['/auth', '/staff', '/results', '/rpc', '/admin', '/entries', '/settings'],
    (_req, res, next) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, private',
      );
      res.setHeader('Pragma', 'no-cache');
      next();
    },
  );

  // ---------------------------------------------------------------------------
  // PUBLIC HEALTH CHECK ENDPOINT (Checklist 1.3 — reads one house row live)
  // ---------------------------------------------------------------------------
  router.get(
    '/health',
    asyncHandler(async (_req, res) => {
      try {
        const db = await store.getState();
        const firstHouse = db.houses[0] ?? null;
        const publishedCount = db.results.filter(
          (r) => !r.isDemo && r.workflow_status === 'published' && r.approved,
        ).length;
        res.json({
          ok: true,
          status: 'Connected',
          backendMode: getActiveBackendMode(),
          sampleTeam: firstHouse
            ? {
                id: firstHouse.id,
                name: firstHouse.name,
                colourName: firstHouse.colourName,
              }
            : null,
          counts: {
            houses: db.houses.length,
            events: db.events.length,
            venues: db.venues.length,
            publishedResults: publishedCount,
          },
          dataVersion: db.settings.version,
          checkedAt: new Date().toISOString(),
        });
      } catch (err) {
        res.status(503).json({
          ok: false,
          status: 'Error',
          backendMode: getActiveBackendMode(),
          sampleTeam: null,
          counts: { houses: 0, events: 0, venues: 0, publishedResults: 0 },
          dataVersion: 'unknown',
          checkedAt: new Date().toISOString(),
          error:
            err instanceof Error
              ? err.message
              : 'Unable to reach data store.',
        });
      }
    }),
  );

  // ---------------------------------------------------------------------------
  // PUBLIC READ-ONLY ENDPOINT (strictly filters unpublished & private records)
  // ---------------------------------------------------------------------------
  router.get(
    '/public/bootstrap',
    asyncHandler(async (_req, res) => {
      const db = await store.getState();

    const publishedResults = db.results.filter(
      (r) => !r.isDemo && r.workflow_status === 'published' && r.approved,
    );
    const demoResults = db.results.filter((r) => r.isDemo);

    const standings = computeStandings(
      db.houses,
      db.events,
      db.results,
      db.scoringConfig,
      { includeDemo: false },
    );

    const publicAnnouncements = db.announcements.filter(
      (a) => a.status === 'published',
    );
    const publicMedia = db.mediaStories.filter(
      (m) => m.status === 'published' || m.consentVerified,
    );
    const publicArchiveEditions = db.archiveEditions.filter(
      (a) => a.status === 'published',
    );
    const publicCommunity = db.communityMessages.filter(
      (c) => c.status === 'approved',
    );
    const publicEntries = db.entries.filter((e) => e.approved || e.isDemo);

    const payload: PublicBootstrapPayload = {
      settings: db.settings,
      houses: db.houses,
      venues: db.venues,
      schedule: db.schedule,
      events: db.events,
      fixtures: db.fixtures,
      entries: publicEntries,
      publishedResults,
      demoResults,
      announcements: publicAnnouncements,
      mediaStories: publicMedia,
      archiveEditions: publicArchiveEditions,
      communityMessages: publicCommunity,
      changelog: db.changelog,
      scoringConfig: db.scoringConfig,
      standings,
    };

    res.json(payload);
    }),
  );

  // ---------------------------------------------------------------------------
  // GOOGLE MAPS VENUE LOCATION PROXY (Places API New - prevents browser CORS)
  // ---------------------------------------------------------------------------
  const venueMapCache: Record<string, { data: VenueMapLocation; cachedAtMs: number }> = {};
  const VENUE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  router.get('/venues/map-client-config', (_req, res) => {
    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({
      configured: Boolean(apiKey),
      apiKey,
    });
  });

  router.get(
    '/venues/:venueId/map-location',
    asyncHandler(async (req, res) => {
      const venueId = cleanString(req.params.venueId, 100);
      let venue = OFFICIAL_VENUES.find((v) => v.id === venueId);
      try {
        const db = await store.getState();
        venue = db.venues.find((v) => v.id === venueId) ?? venue;
      } catch {
        // Fall back to static official venue metadata if database tables are still initializing
      }
      if (!venue) {
        res.status(404).json({ error: 'Venue not found.' });
        return;
      }

    const cached = venueMapCache[venueId];
    if (cached && Date.now() - cached.cachedAtMs < VENUE_CACHE_TTL_MS) {
      res.json({ mapLocation: cached.data });
      return;
    }

    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    if (!apiKey) {
      res.status(503).json({
        error: 'Google Maps API key is not configured for this environment.',
      });
      return;
    }

    const fieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.googleMapsUri',
      'places.googleMapsLinks',
    ].join(',');

    const candidateQueries = [
      buildVenueSearchQuery(venue),
      ...(venue.alsoKnownAs[0]
        ? [buildVenueSearchQuery(venue, venue.alsoKnownAs[0])]
        : []),
    ];

    try {
      for (const textQuery of candidateQueries) {
        const gmpRes = await fetch(
          'https://places.googleapis.com/v1/places:searchText',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey,
              'X-Goog-FieldMask': fieldMask,
              'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
            },
            body: JSON.stringify({
              textQuery,
              regionCode: 'in',
              languageCode: 'en',
              pageSize: 1,
            }),
          },
        );

        const gmpJson = await gmpRes.json().catch(() => ({}));
        if (isGoogleMapsQuotaExceeded(gmpRes.status, gmpJson)) {
          res.status(429).json({
            error: 'Google Maps Platform quota exceeded.',
            status: 'RESOURCE_EXHAUSTED',
          });
          return;
        }

        if (!gmpRes.ok) {
          continue;
        }

        const parsed = parsePlacesTextSearchResponse(venue.id, gmpJson);
        if (parsed) {
          venueMapCache[venue.id] = {
            data: parsed,
            cachedAtMs: Date.now(),
          };
          res.json({ mapLocation: parsed });
          return;
        }
      }

      res.status(404).json({
        error: 'Unable to locate this venue on Google Maps.',
      });
    } catch {
      res.status(502).json({
        error: 'Unable to reach Google Maps location service.',
      });
    }
    }),
  );

  // ---------------------------------------------------------------------------
  // SAFE PUBLIC IMAGE SERVING FOR UPLOADED MEDIA & ARCHIVE PHOTOS
  // ---------------------------------------------------------------------------
  router.get('/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    const safePath = resolveSafeUploadPath(filename);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Uploaded media file not found.' });
      return;
    }
    const ext = path.extname(safePath).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    const contentType = mimeMap[ext];
    if (!contentType) {
      res.status(404).json({ error: 'Unsupported media file.' });
      return;
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(safePath);
  });

  // ---------------------------------------------------------------------------
  // PUBLIC MODERATED COMMUNITY SUBMISSION (always enters pending queue + spam guard)
  // ---------------------------------------------------------------------------
  const communityRateLimits = new Map<string, number[]>();
  const COMMUNITY_WINDOW_MS = 5 * 60 * 1000;
  const COMMUNITY_MAX_PER_WINDOW = 3;

  router.post(
    '/community',
    asyncHandler(async (req, res) => {
      // Honeypot spam trap: real users leave hidden "website" field blank
      const honeypot = cleanString(req.body?.website, 100);
      if (honeypot.length > 0) {
        res.status(400).json({
          error: 'Submission rejected by spam protection.',
        });
        return;
      }

      // Per-IP sliding-window rate limit
      const clientIp =
        (typeof req.headers['x-forwarded-for'] === 'string'
          ? req.headers['x-forwarded-for'].split(',')[0].trim()
          : req.ip) || 'unknown';
      const nowMs = Date.now();
      const recent = (communityRateLimits.get(clientIp) ?? []).filter(
        (ts) => nowMs - ts < COMMUNITY_WINDOW_MS,
      );
      if (recent.length >= COMMUNITY_MAX_PER_WINDOW) {
        res.status(429).json({
          error:
            'Too many messages submitted recently. Please wait a few minutes before submitting again.',
        });
        return;
      }

      const rawAuthor = typeof req.body?.authorName === 'string' ? req.body.authorName.trim() : '';
      const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const rawHouseId = req.body?.houseId;
      const houseId: HouseId | null =
        typeof rawHouseId === 'string' && VALID_HOUSES.has(rawHouseId as HouseId)
          ? (rawHouseId as HouseId)
          : null;

      if (rawAuthor.length < 2 || rawAuthor.length > 60) {
        res.status(400).json({
          error: 'Please provide your name (between 2 and 60 characters).',
        });
        return;
      }
      if (rawMessage.length < 5 || rawMessage.length > 280) {
        res.status(400).json({
          error: 'Please write a message between 5 and 280 characters.',
        });
        return;
      }

      // Basic anti-spam content checks (excessive URLs or repeated-character flood)
      const urlMatches = rawMessage.match(/https?:\/\/|www\./gi) ?? [];
      if (urlMatches.length > 1 || /(.)\1{9,}/.test(rawMessage)) {
        res.status(400).json({
          error: 'Message flagged by spam protection. Avoid links or repeated character floods.',
        });
        return;
      }

      const authorName = cleanString(rawAuthor, 60);
      const message = cleanString(rawMessage, 280);

      recent.push(nowMs);
      communityRateLimits.set(clientIp, recent);

      const rawSubmissionType = req.body?.submissionType;
      const submissionType: CommunityMessage['submissionType'] =
        rawSubmissionType === 'feedback' ||
        rawSubmissionType === 'correction_report' ||
        rawSubmissionType === 'cheer'
          ? rawSubmissionType
          : 'cheer';

      const record: CommunityMessage = {
        id: `COMM-${Date.now()}`,
        authorName,
        houseId,
        message,
        submissionType,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      await store.createCommunityMessage(record);

      res.status(201).json({
        message:
          'Thank you! Your message has been submitted to the moderation queue and will appear publicly once approved by an organiser or administrator.',
        id: record.id,
        status: record.status,
      });
    }),
  );

  // ---------------------------------------------------------------------------
  // AUTHENTICATION & FIRST-RUN ROLE PASSCODE CLAIM (with sliding-window rate limit)
  // ---------------------------------------------------------------------------
  const authSetupLimiter = new SlidingWindowRateLimiter(5, 10 * 60 * 1000);
  const authLoginLimiter = new SlidingWindowRateLimiter(6, 5 * 60 * 1000);

  const getClientIp = (req: Request): string =>
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : req.ip) || 'unknown';

  router.get(
    '/auth/status',
    asyncHandler(async (_req, res) => {
      const credentials = await store.getRoleCredentials();
      res.json(getRoleConfigurationStatus(credentials));
    }),
  );

  router.post(
    '/auth/setup',
    asyncHandler(async (req, res) => {
      const setupKey = `setup:${getClientIp(req)}`;
      const rateCheck = authSetupLimiter.check(setupKey);
      if (!rateCheck.allowed) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
        res.status(429).json({
          error: `Too many setup attempts. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.`,
        });
        return;
      }

      const existingCredentials = await store.getRoleCredentials();
      const status = getRoleConfigurationStatus(existingCredentials);
      if (status.initialized) {
        authSetupLimiter.recordAttempt(setupKey);
        res.status(409).json({
          error: 'Role passcodes are already configured. Please sign in normally.',
        });
        return;
      }

      const adminPasscode = cleanString(req.body?.adminPasscode, 128);
      const organiserPasscode = cleanString(req.body?.organiserPasscode, 128);
      const judgePasscode = cleanString(req.body?.judgePasscode, 128);

      const neededAdmin = !status.roles.admin.configured;
      const neededOrg = !status.roles.organiser.configured;
      const neededJudge = !status.roles.judge.configured;

      if (neededAdmin && adminPasscode.length < 6) {
        authSetupLimiter.recordAttempt(setupKey);
        res.status(400).json({ error: 'Administrator passcode must be at least 6 characters.' });
        return;
      }
      if (neededOrg && organiserPasscode.length < 6) {
        authSetupLimiter.recordAttempt(setupKey);
        res.status(400).json({ error: 'Organiser passcode must be at least 6 characters.' });
        return;
      }
      if (neededJudge && judgePasscode.length < 6) {
        authSetupLimiter.recordAttempt(setupKey);
        res.status(400).json({ error: 'Judge passcode must be at least 6 characters.' });
        return;
      }

      // Enforce distinct passcodes per A06 ("no shared admin credentials")
      const chosen = [
        neededAdmin ? adminPasscode : null,
        neededOrg ? organiserPasscode : null,
        neededJudge ? judgePasscode : null,
      ].filter(Boolean) as string[];
      if (new Set(chosen).size !== chosen.length) {
        authSetupLimiter.recordAttempt(setupKey);
        res.status(400).json({
          error:
            'Each back-office role (Administrator, Organiser, Judge) must have a distinct passcode.',
        });
        return;
      }

      const nextCredentials: RoleCredentialMap = {};
      if (neededAdmin) nextCredentials.admin = hashPasscode(adminPasscode);
      if (neededOrg) nextCredentials.organiser = hashPasscode(organiserPasscode);
      if (neededJudge) nextCredentials.judge = hashPasscode(judgePasscode);

      const savedCredentials = await store.upsertRoleCredentials(nextCredentials);
      authSetupLimiter.clear(setupKey);

      await store.appendAudit({
        actorRole: 'admin',
        actorName: 'Initial Setup',
        action: 'CLAIM_ROLE_PASSCODES',
        entityType: 'auth',
        entityId: 'staff-credentials',
        summary: 'Initialized distinct salted scrypt passcodes for Administrator, Organiser, and Judge roles.',
      });

      res.status(201).json({
        ok: true,
        ...getRoleConfigurationStatus(savedCredentials),
      });
    }),
  );

  router.post(
    '/auth/login',
    asyncHandler(async (req, res) => {
      const role = req.body?.role as StaffRole;
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const displayNameInput = cleanString(req.body?.displayName, 60);

      if (role !== 'admin' && role !== 'organiser' && role !== 'judge') {
        res.status(400).json({ error: 'Select a valid role: admin, organiser, or judge.' });
        return;
      }

      const loginKey = `login:${getClientIp(req)}:${role}`;
      const rateCheck = authLoginLimiter.check(loginKey);
      if (!rateCheck.allowed) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed sign-in attempts for ${role}. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.`,
        });
        return;
      }

      const roleCredentials = await store.getRoleCredentials();
      const configStatus = getRoleConfigurationStatus(roleCredentials);
      if (!configStatus.roles[role].configured) {
        res.status(400).json({
          error: 'Role passcodes have not been initialized yet. Complete first-run setup first.',
        });
        return;
      }

      const valid = verifyRolePasscode(role, passcode, roleCredentials);
      if (!valid) {
        const afterFailure = authLoginLimiter.recordAttempt(loginKey);
        if (!afterFailure.allowed) {
          await store.appendAudit({
            actorRole: role,
            actorName: displayNameInput || 'Unknown Staff Attempt',
            action: 'AUTH_RATE_LIMITED',
            entityType: 'auth',
            entityId: `rate-limit-${role}`,
            summary: `Temporarily locked sign-in attempts for role "${role}" after repeated invalid passcodes.`,
          });
          res.setHeader('Retry-After', String(afterFailure.retryAfterSeconds));
          res.status(429).json({
            error: `Too many failed sign-in attempts for ${role}. Please wait ${afterFailure.retryAfterSeconds} seconds before trying again.`,
          });
          return;
        }
        res.status(401).json({
          error: `Invalid passcode for the selected role (${afterFailure.remaining} attempt${afterFailure.remaining === 1 ? '' : 's'} remaining before temporary cooldown).`,
        });
        return;
      }

      authLoginLimiter.clear(loginKey);

      const profile = await store.getProfileByRole(role);
      if (!profile || !profile.active) {
        res.status(403).json({
          error: `Profile for role "${role}" is not active in the database.`,
        });
        return;
      }

      const displayName = displayNameInput || profile.displayName;
      const user = {
        role: profile.role,
        displayName,
        assignedEventIds: profile.assignedEventIds,
      };
      const token = issueSessionToken(user);

      await store.appendAudit({
        actorRole: profile.role,
        actorName: displayName,
        action: 'STAFF_SIGN_IN',
        entityType: 'auth',
        entityId: profile.id,
        summary: `${displayName} signed into the ${profile.role} workspace.`,
      });

      res.json({ token, user });
    }),
  );

  router.get(
    '/auth/me',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const profile = await store.getProfileByRole(req.staffUser!.role);
      if (!profile || !profile.active) {
        res.status(403).json({ error: 'Staff profile is inactive.' });
        return;
      }
      res.json({
        user: {
          ...req.staffUser!,
          assignedEventIds: profile.assignedEventIds,
        },
      });
    }),
  );

  // ---------------------------------------------------------------------------
  // PROTECTED STAFF WORKSPACE DATA (Role-scoped from database profiles table)
  // ---------------------------------------------------------------------------
  router.get(
    '/staff/workspace',
    requireAuth,
    requireRole('admin', 'organiser', 'judge'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const db = await store.getState();
      const role = req.staffUser!.role;
      const profile = db.profiles.find((p) => p.role === role && p.active);
      if (!profile) {
        res.status(403).json({
          error: `Access denied. Active database profile not found for role "${role}".`,
        });
        return;
      }

      const isJudge = role === 'judge';
      const assignedSet = new Set(profile.assignedEventIds);

      const scopedEvents = isJudge
        ? db.events.filter((ev) => assignedSet.has(ev.event_id))
        : db.events;
      const scopedResults = isJudge
        ? db.results.filter((r) => assignedSet.has(r.event_id))
        : db.results;
      const scopedEntries = isJudge
        ? db.entries.filter((e) => e.eventIds.some((id) => assignedSet.has(id)))
        : db.entries;

      const eligibilityIssues = isJudge
        ? []
        : validateEntriesEligibility(db.entries, db.events, db.houses);

      res.json({
        user: {
          ...req.staffUser!,
          assignedEventIds: profile.assignedEventIds,
        },
        settings: db.settings,
        results: scopedResults,
        entries: scopedEntries,
        fixtures: isJudge ? [] : db.fixtures,
        events: scopedEvents,
        announcements: isJudge ? [] : db.announcements,
        mediaStories: isJudge ? [] : db.mediaStories,
        archiveEditions: isJudge ? [] : db.archiveEditions,
        communityMessages: isJudge ? [] : db.communityMessages,
        auditLog: isJudge ? [] : db.auditLog.slice(0, 120),
        eligibilityIssues,
        roleConfig: getRoleConfigurationStatus(db.roleCredentials),
        ...(role === 'admin' ? { profiles: db.profiles } : {}),
      });
    }),
  );

  // ---------------------------------------------------------------------------
  // RESULTS ENTRY, EDIT/RESUBMIT, APPROVAL WORKFLOW & CORRECTIONS (A03, A04, A07)
  // ---------------------------------------------------------------------------
  router.post(
    '/results',
    requireAuth,
    requireRole('judge', 'organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const db = await store.getState();
      const user = req.staffUser!;

      const eventId = cleanString(req.body?.event_id, 80);
      const houseId = req.body?.house_id as HouseId;
      const competitor = cleanString(req.body?.competitor_or_team, 120);
      const rawPerformance = typeof req.body?.performance === 'string' ? req.body.performance : '';
      const resultType = (req.body?.result_type ?? 'time') as EventResult['result_type'];
      const resultStatus = (req.body?.result_status ?? 'FINISHED') as ResultStatus;
      const medalAward = (req.body?.medal_award ?? 'none') as MedalAward;
      const notes = cleanString(req.body?.notes, 240);
      const isDemo = Boolean(req.body?.isDemo);
      const submitImmediately = Boolean(req.body?.submit);

      const event = db.events.find((e) => e.event_id === eventId);
      if (!event) {
        res.status(400).json({ error: 'Selected event does not exist.' });
        return;
      }

      // Enforce judge assigned-event scope from DB profiles table (T1 / T10)
      if (user.role === 'judge') {
        const profile = db.profiles.find((p) => p.role === 'judge' && p.active);
        if (!profile || !profile.assignedEventIds.includes(eventId)) {
          res.status(403).json({
            error: 'Not allowed: you are not assigned to enter results for this event.',
          });
          return;
        }
      }

      if (!VALID_HOUSES.has(houseId)) {
        res.status(400).json({ error: 'Select a valid official house.' });
        return;
      }
      if (!VALID_MEDALS.has(medalAward)) {
        res.status(400).json({ error: 'Invalid medal award.' });
        return;
      }

      const validation = validateResultInput({
        competitorOrTeam: competitor,
        resultStatus,
        resultType,
        performance: rawPerformance,
        position: req.body?.position,
      });
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      // Enforce strict separation: newly entered results can ONLY start as draft or submitted.
      const initialWorkflow = submitImmediately ? 'submitted' : 'draft';
      const now = new Date().toISOString();
      const resultId = `${isDemo ? 'DEMO-RES' : 'RES'}-${Date.now()}`;

      const newResult: EventResult = {
        result_id: resultId,
        event_id: eventId,
        house_id: houseId,
        participant_id: cleanString(req.body?.participant_id, 60) || null,
        competitor_or_team: competitor,
        position: validation.normalizedPosition,
        performance: validation.normalizedPerformance,
        result_type: resultType,
        result_status: resultStatus,
        workflow_status: initialWorkflow,
        approved: false,
        scoring_eligible: resultStatus === 'FINISHED',
        medal_award: resultStatus === 'FINISHED' ? medalAward : 'none',
        revision: 1,
        approved_at: null,
        notes: notes || null,
        isDemo,
        reviewHistory: [
          {
            revision: 1,
            action: submitImmediately ? 'submitted' : 'entered',
            byRole: user.role,
            byName: user.displayName,
            at: now,
            reason: notes || undefined,
          },
        ],
      };

      await store.createResult(newResult);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: submitImmediately ? 'SUBMIT_RESULT' : 'CREATE_RESULT_DRAFT',
        entityType: 'result',
        entityId: resultId,
        summary: `Entered ${event.event_name} (${event.gender_group}) result for ${competitor} (${houseId}, mark ${newResult.performance}, pos ${newResult.position ?? resultStatus}) as ${initialWorkflow}.`,
        newValue: {
          position: newResult.position,
          performance: newResult.performance,
          medal_award: newResult.medal_award,
          workflow_status: newResult.workflow_status,
        },
      });

      res.status(201).json(newResult);
    }),
  );

  // Edit a draft or returned result and optionally resubmit (T5)
  router.patch(
    '/results/:resultId',
    requireAuth,
    requireRole('judge', 'organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const resultId = req.params.resultId;
      const db = await store.getState();
      const target = db.results.find((r) => r.result_id === resultId);
      if (!target) {
        res.status(404).json({ error: 'Result record not found.' });
        return;
      }

      if (user.role === 'judge') {
        const profile = db.profiles.find((p) => p.role === 'judge' && p.active);
        if (!profile || !profile.assignedEventIds.includes(target.event_id)) {
          res.status(403).json({
            error: 'Not allowed: judge is not assigned to this event.',
          });
          return;
        }
      }

      if (
        target.workflow_status !== 'draft' &&
        target.workflow_status !== 'returned'
      ) {
        res.status(400).json({
          error:
            'Only draft or returned results can be edited here. Published results require an Admin correction.',
        });
        return;
      }

      const competitor =
        req.body?.competitor_or_team !== undefined
          ? cleanString(req.body.competitor_or_team, 120)
          : target.competitor_or_team;
      const houseId = (req.body?.house_id ?? target.house_id) as HouseId;
      const resultType = (req.body?.result_type ?? target.result_type) as EventResult['result_type'];
      const resultStatus = (req.body?.result_status ?? target.result_status) as ResultStatus;
      const medalAward = (req.body?.medal_award ?? target.medal_award) as MedalAward;
      const rawPerformance =
        req.body?.performance !== undefined
          ? String(req.body.performance)
          : target.performance;
      const rawPos =
        req.body?.position !== undefined ? req.body.position : target.position;
      const notes =
        req.body?.notes !== undefined
          ? cleanString(req.body.notes, 240)
          : (target.notes ?? '');
      const submitNow = Boolean(req.body?.submit);

      if (!VALID_HOUSES.has(houseId)) {
        res.status(400).json({ error: 'Select a valid official house.' });
        return;
      }
      if (!VALID_MEDALS.has(medalAward)) {
        res.status(400).json({ error: 'Invalid medal award.' });
        return;
      }

      const validation = validateResultInput({
        competitorOrTeam: competitor,
        resultStatus,
        resultType,
        performance: rawPerformance,
        position: rawPos,
      });
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const prevSnapshot = {
        competitor_or_team: target.competitor_or_team,
        position: target.position,
        performance: target.performance,
        medal_award: target.medal_award,
        result_status: target.result_status,
        workflow_status: target.workflow_status,
      };

      const now = new Date().toISOString();
      const updated: EventResult = structuredClone(target);
      updated.revision += 1;
      updated.competitor_or_team = competitor;
      updated.house_id = houseId;
      updated.result_type = resultType;
      updated.result_status = resultStatus;
      updated.position = validation.normalizedPosition;
      updated.performance = validation.normalizedPerformance;
      updated.scoring_eligible = resultStatus === 'FINISHED';
      updated.medal_award = resultStatus === 'FINISHED' ? medalAward : 'none';
      updated.notes = notes || null;

      if (submitNow) {
        const wasReturned = target.workflow_status === 'returned';
        updated.workflow_status = 'submitted';
        updated.approved = false;
        updated.rejection_reason = null;
        updated.reviewHistory.push({
          revision: updated.revision,
          action: wasReturned ? 'resubmitted' : 'submitted',
          byRole: user.role,
          byName: user.displayName,
          at: now,
          reason: notes || (wasReturned ? 'Fixed returned result and resubmitted' : undefined),
          previousPosition: prevSnapshot.position,
          previousPerformance: prevSnapshot.performance,
          previousMedal: prevSnapshot.medal_award,
          previousResultStatus: prevSnapshot.result_status,
        });
      } else {
        updated.reviewHistory.push({
          revision: updated.revision,
          action: 'edited',
          byRole: user.role,
          byName: user.displayName,
          at: now,
          reason: notes || 'Updated draft values',
          previousPosition: prevSnapshot.position,
          previousPerformance: prevSnapshot.performance,
          previousMedal: prevSnapshot.medal_award,
          previousResultStatus: prevSnapshot.result_status,
        });
      }

      await store.updateResult(updated);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: submitNow ? 'RESUBMIT_RESULT' : 'EDIT_RESULT_DRAFT',
        entityType: 'result',
        entityId: resultId,
        summary: `${submitNow ? 'Fixed and submitted' : 'Edited'} result ${resultId} (${competitor}, mark ${updated.performance}).`,
        previousValue: prevSnapshot,
        newValue: {
          competitor_or_team: updated.competitor_or_team,
          position: updated.position,
          performance: updated.performance,
          medal_award: updated.medal_award,
          workflow_status: updated.workflow_status,
          revision: updated.revision,
        },
      });

      res.json(updated);
    }),
  );

  async function handleWorkflowTransition(
    req: AuthenticatedRequest,
    res: Response,
    resultId: string,
    targetStatus: EventResult['workflow_status'],
    reason: string,
  ): Promise<void> {
    const user = req.staffUser!;
    const outcome = await store.transitionResult({
      resultId,
      actorRole: user.role,
      actorName: user.displayName,
      targetStatus,
      reason: reason || undefined,
    });

    if (!outcome.ok) {
      res.status(outcome.statusCode).json({ error: outcome.error });
      return;
    }

    await store.appendAudit({
      actorRole: user.role,
      actorName: user.displayName,
      action: `RESULT_${targetStatus.toUpperCase()}`,
      entityType: 'result',
      entityId: resultId,
      summary: `Transitioned result ${resultId} (${outcome.result.competitor_or_team}) from ${outcome.previousStatus} to ${targetStatus}.`,
      reason: reason || undefined,
      previousValue: {
        workflow_status: outcome.previousStatus,
        approved: outcome.previousStatus === 'published' || outcome.previousStatus === 'approved',
      },
      newValue: {
        workflow_status: outcome.result.workflow_status,
        approved: outcome.result.approved,
      },
    });

    res.json(outcome.result);
  }

  router.patch(
    '/results/:resultId/workflow',
    requireAuth,
    requireRole('judge', 'organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const resultId = req.params.resultId;
      const targetStatus = req.body?.targetStatus as EventResult['workflow_status'];
      const reason = cleanString(req.body?.reason, 280);
      await handleWorkflowTransition(req, res, resultId, targetStatus, reason);
    }),
  );

  // Explicit RPC endpoint mirroring database transition_result() (T10 verification)
  router.post(
    '/rpc/transition_result',
    requireAuth,
    requireRole('judge', 'organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const resultId = cleanString(req.body?.resultId ?? req.body?.p_result_id, 100);
      const targetStatus = (req.body?.targetStatus ??
        req.body?.p_target_status) as EventResult['workflow_status'];
      const reason = cleanString(req.body?.reason ?? req.body?.p_reason, 280);
      if (!resultId || !targetStatus) {
        res.status(400).json({ error: 'resultId and targetStatus are required.' });
        return;
      }
      await handleWorkflowTransition(req, res, resultId, targetStatus, reason);
    }),
  );

  router.post(
    '/results/:resultId/correct',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const resultId = req.params.resultId;
      const reason = cleanString(req.body?.reason, 280);
      const rawPerformance =
        typeof req.body?.performance === 'string' ? req.body.performance : '';
      const resultStatus = req.body?.result_status as ResultStatus;
      const medalAward = req.body?.medal_award as MedalAward;

      if (reason.length < 5) {
        res.status(400).json({
          error: 'An official correction requires a documented reason (at least 5 characters).',
        });
        return;
      }
      if (!VALID_MEDALS.has(medalAward)) {
        res.status(400).json({ error: 'Invalid medal award.' });
        return;
      }

      const db = await store.getState();
      const target = db.results.find((r) => r.result_id === resultId);
      if (!target) {
        res.status(404).json({ error: 'Result not found.' });
        return;
      }

      const validation = validateResultInput({
        competitorOrTeam: target.competitor_or_team,
        resultStatus,
        resultType: target.result_type,
        performance: rawPerformance,
        position: req.body?.position,
      });
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const previousSnapshot = {
        position: target.position,
        performance: target.performance,
        medal_award: target.medal_award,
        result_status: target.result_status,
        revision: target.revision,
      };

      const now = new Date().toISOString();
      const updated: EventResult = structuredClone(target);
      updated.revision += 1;
      updated.position = validation.normalizedPosition;
      updated.performance = validation.normalizedPerformance;
      updated.result_status = resultStatus;
      updated.scoring_eligible = resultStatus === 'FINISHED';
      updated.medal_award = resultStatus === 'FINISHED' ? medalAward : 'none';
      if (updated.workflow_status === 'published') {
        updated.approved_at = now;
        updated.approved_by = user.displayName;
      }

      updated.reviewHistory.push({
        revision: updated.revision,
        action: 'corrected',
        byRole: user.role,
        byName: user.displayName,
        at: now,
        reason,
        previousPosition: previousSnapshot.position,
        previousPerformance: previousSnapshot.performance,
        previousMedal: previousSnapshot.medal_award,
        previousResultStatus: previousSnapshot.result_status,
      });

      await store.updateResult(updated);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'RESULT_CORRECTION',
        entityType: 'result',
        entityId: resultId,
        summary: `Issued Revision ${updated.revision} correction on ${resultId} (${target.competitor_or_team}).`,
        reason,
        previousValue: previousSnapshot,
        newValue: {
          position: updated.position,
          performance: updated.performance,
          medal_award: updated.medal_award,
          result_status: updated.result_status,
          revision: updated.revision,
        },
      });

      res.json(updated);
    }),
  );

  // ---------------------------------------------------------------------------
  // FIXTURES & BRACKET PROGRESSION (Organiser updates, Admin approves/publishes)
  // ---------------------------------------------------------------------------
  router.patch(
    '/fixtures/:matchId',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const matchId = req.params.matchId;
      const db = await store.getState();
      const fixture = db.fixtures.find((f) => f.match_id === matchId);
      if (!fixture) {
        res.status(404).json({ error: 'Fixture not found.' });
        return;
      }

      const status = req.body?.status;
      if (status && !['scheduled', 'live', 'completed'].includes(status)) {
        res.status(400).json({ error: 'Invalid match status.' });
        return;
      }

      const approvedRequested = req.body?.approved;
      if (approvedRequested === true && user.role !== 'admin') {
        res.status(403).json({
          error: 'Only an Administrator can mark a fixture outcome as officially approved.',
        });
        return;
      }

      const winnerHouseId = req.body?.winner_house_id;
      if (
        winnerHouseId !== undefined &&
        winnerHouseId !== null &&
        winnerHouseId !== '' &&
        !VALID_HOUSES.has(winnerHouseId)
      ) {
        res.status(400).json({ error: 'Invalid winner house ID.' });
        return;
      }

      const prev = {
        status: fixture.status,
        home_score: fixture.home_score,
        away_score: fixture.away_score,
        winner_house_id: fixture.winner_house_id,
        approved: fixture.approved,
      };

      const updatedFixture = structuredClone(fixture);
      if (status) updatedFixture.status = status;
      if (req.body?.home_score !== undefined) {
        updatedFixture.home_score = cleanString(req.body.home_score, 30) || null;
      }
      if (req.body?.away_score !== undefined) {
        updatedFixture.away_score = cleanString(req.body.away_score, 30) || null;
      }
      if (req.body?.scheduled_time !== undefined) {
        updatedFixture.scheduled_time = cleanString(req.body.scheduled_time, 30) || null;
      }
      if (req.body?.venue !== undefined) {
        updatedFixture.venue = cleanString(req.body.venue, 120) || null;
      }
      if (winnerHouseId !== undefined) {
        updatedFixture.winner_house_id = winnerHouseId
          ? (winnerHouseId as HouseId)
          : null;
      }
      if (typeof approvedRequested === 'boolean' && user.role === 'admin') {
        updatedFixture.approved = approvedRequested;
      }
      updatedFixture.updatedAt = new Date().toISOString();

      await store.updateFixture(updatedFixture);

      // Automatically sync tournament championship points (20/12/8/0) ONLY when both Final & 3rd-Place are approved
      const nextDb = await store.getState();
      const sportFixtures = nextDb.fixtures.filter((f) => f.sport === updatedFixture.sport);
      const derived = deriveTournamentFinalPlacements(sportFixtures, nextDb.houses);
      const eventId =
        updatedFixture.sport === 'football' ? 'sport-boys-17' : 'sport-boys-18';

      if (derived.complete) {
        const now = new Date().toISOString();
        const medalByPos: Record<number, MedalAward> = {
          1: 'gold',
          2: 'silver',
          3: 'bronze',
          4: 'none',
        };
        const created: EventResult[] = derived.placements.map((p) => ({
          result_id: `BRACKET-${updatedFixture.sport.toUpperCase()}-P${p.position}`,
          event_id: eventId,
          house_id: p.houseId,
          competitor_or_team: `${p.houseName} ${updatedFixture.sport === 'football' ? 'Football' : 'Cricket'} XI`,
          position: p.position,
          performance:
            p.position === 1
              ? 'Champion'
              : p.position === 2
                ? 'Runner-up'
                : p.position === 3
                  ? '3rd Place'
                  : '4th Place',
          result_type: 'rank',
          result_status: 'FINISHED',
          workflow_status: 'published',
          approved: true,
          scoring_eligible: true,
          medal_award: medalByPos[p.position],
          revision: 1,
          approved_at: now,
          approved_by: user.displayName,
          notes: 'Derived from approved Final and Third-Place Playoff fixtures.',
          isDemo: false,
          reviewHistory: [
            {
              revision: 1,
              action: 'published',
              byRole: user.role,
              byName: user.displayName,
              at: now,
              reason: 'Published from approved tournament bracket.',
            },
          ],
        }));
        await store.replaceBracketPlacementResults(updatedFixture.sport, eventId, created);
      } else {
        await store.replaceBracketPlacementResults(updatedFixture.sport, eventId, []);
      }

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'UPDATE_FIXTURE',
        entityType: 'fixture',
        entityId: matchId,
        summary: `Updated ${fixture.sport} fixture ${matchId} (${updatedFixture.status}, time ${updatedFixture.scheduled_time ?? 'To be announced'}, score ${updatedFixture.home_score ?? '-'} : ${updatedFixture.away_score ?? '-'}).`,
        previousValue: prev,
        newValue: {
          status: updatedFixture.status,
          scheduled_time: updatedFixture.scheduled_time,
          venue: updatedFixture.venue,
          home_score: updatedFixture.home_score,
          away_score: updatedFixture.away_score,
          winner_house_id: updatedFixture.winner_house_id,
          approved: updatedFixture.approved,
        },
      });

      res.json(updatedFixture);
    }),
  );

  // Admin convenience: publish derived final team-sport placements once both Final & 3rd-Place are approved
  router.post(
    '/fixtures/:sport/publish-placements',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const sport = req.params.sport;
      if (sport !== 'football' && sport !== 'cricket') {
        res.status(400).json({ error: 'Sport must be football or cricket.' });
        return;
      }
      const user = req.staffUser!;
      const db = await store.getState();
      const sportFixtures = db.fixtures.filter((f) => f.sport === sport);
      const derived = deriveTournamentFinalPlacements(sportFixtures, db.houses);

      if (!derived.complete) {
        res.status(400).json({
          error:
            'Both the Final and Third-Place Playoff must be completed and approved before publishing final team placements.',
        });
        return;
      }

      const eventId = sport === 'football' ? 'sport-boys-17' : 'sport-boys-18';
      const now = new Date().toISOString();
      const medalByPos: Record<number, MedalAward> = {
        1: 'gold',
        2: 'silver',
        3: 'bronze',
        4: 'none',
      };

      const created: EventResult[] = derived.placements.map((p) => ({
        result_id: `BRACKET-${sport.toUpperCase()}-P${p.position}`,
        event_id: eventId,
        house_id: p.houseId,
        competitor_or_team: `${p.houseName} ${sport === 'football' ? 'Football' : 'Cricket'} XI`,
        position: p.position,
        performance:
          p.position === 1
            ? 'Champion'
            : p.position === 2
              ? 'Runner-up'
              : p.position === 3
                ? '3rd Place'
                : '4th Place',
        result_type: 'rank',
        result_status: 'FINISHED',
        workflow_status: 'published',
        approved: true,
        scoring_eligible: true,
        medal_award: medalByPos[p.position],
        revision: 1,
        approved_at: now,
        approved_by: user.displayName,
        notes: 'Derived from approved Final and Third-Place Playoff fixtures.',
        isDemo: false,
        reviewHistory: [
          {
            revision: 1,
            action: 'published',
            byRole: user.role,
            byName: user.displayName,
            at: now,
            reason: 'Published from approved tournament bracket.',
          },
        ],
      }));

      await store.replaceBracketPlacementResults(sport, eventId, created);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'PUBLISH_TOURNAMENT_PLACEMENTS',
        entityType: 'fixture',
        entityId: eventId,
        summary: `Published approved ${sport} final placements (20/12/8/0 points) from completed bracket.`,
        newValue: derived.placements,
      });

      res.json({
        ok: true,
        results: created,
        resolved: resolveBracketFixtures(sportFixtures, db.houses),
      });
    }),
  );

  // ---------------------------------------------------------------------------
  // SCHEDULE & EVENTS MANAGEMENT (Organiser & Admin)
  // ---------------------------------------------------------------------------
  router.patch(
    '/events/:eventId',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const eventId = req.params.eventId;
      const db = await store.getState();
      const ev = db.events.find((e) => e.event_id === eventId);
      if (!ev) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      const status = req.body?.status as EventStatus | undefined;
      if (status && !VALID_EVENT_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid event status.' });
        return;
      }

      const prev = {
        status: ev.status,
        startTime: ev.startTime,
        venueId: ev.venueId,
        date: ev.date,
      };

      const updated = structuredClone(ev);
      if (status) updated.status = status;
      if (req.body?.startTime !== undefined) {
        updated.startTime = cleanString(req.body.startTime, 40) || null;
      }
      if (req.body?.venueId !== undefined) {
        updated.venueId = cleanString(req.body.venueId, 80) || null;
      }
      if (req.body?.date !== undefined) {
        const cleanDate = cleanString(req.body.date, 20);
        if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
          updated.date = cleanDate;
        }
      }
      updated.updatedAt = new Date().toISOString();

      await store.updateEvent(updated);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'UPDATE_EVENT_SCHEDULE',
        entityType: 'event',
        entityId: eventId,
        summary: `Updated event ${ev.event_name} (${ev.gender_group}): status=${updated.status}, date=${updated.date}, time=${updated.startTime ?? 'To be announced'}.`,
        previousValue: prev,
        newValue: {
          status: updated.status,
          startTime: updated.startTime,
          venueId: updated.venueId,
          date: updated.date,
          updatedAt: updated.updatedAt,
        },
      });

      res.json(updated);
    }),
  );

  // ---------------------------------------------------------------------------
  // ENTRIES & REGISTRATIONS MANAGEMENT (Organiser & Admin)
  // ---------------------------------------------------------------------------
  router.post(
    '/entries',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const displayName = cleanString(req.body?.displayName, 80);
      const houseId = req.body?.houseId as HouseId;
      const genderCategory = req.body?.genderCategory;
      const rawEventIds = Array.isArray(req.body?.eventIds) ? req.body.eventIds : [];
      const eventIds = rawEventIds
        .filter((id: unknown): id is string => typeof id === 'string')
        .slice(0, 10);
      const isDemo = Boolean(req.body?.isDemo);

      if (displayName.length < 2) {
        res.status(400).json({ error: 'Athlete display name is required.' });
        return;
      }
      if (!VALID_HOUSES.has(houseId)) {
        res.status(400).json({ error: 'Select a valid house.' });
        return;
      }
      if (genderCategory !== 'Boys' && genderCategory !== 'Girls') {
        res.status(400).json({ error: 'Gender category must be Boys or Girls.' });
        return;
      }
      if (eventIds.length === 0) {
        res.status(400).json({ error: 'Select at least one event.' });
        return;
      }

      const entry: AthleteEntry = {
        id: `${isDemo ? 'DEMO-ATH' : 'ATH'}-${Date.now()}`,
        displayName,
        houseId,
        genderCategory,
        eventIds,
        squadRole: cleanString(req.body?.squadRole, 60) || undefined,
        isDemo,
        approved: user.role === 'admin' && !isDemo,
      };

      await store.createEntry(entry);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'CREATE_ENTRY',
        entityType: 'entry',
        entityId: entry.id,
        summary: `Registered ${displayName} (${houseId}, ${genderCategory}) in ${eventIds.join(', ')}.`,
      });

      res.status(201).json(entry);
    }),
  );

  router.delete(
    '/entries/:entryId',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const entryId = req.params.entryId;
      const db = await store.getState();
      const exists = db.entries.find((e) => e.id === entryId);
      if (!exists) {
        res.status(404).json({ error: 'Entry not found.' });
        return;
      }

      await store.deleteEntry(entryId);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'DELETE_ENTRY',
        entityType: 'entry',
        entityId: entryId,
        summary: `Removed entry ${exists.displayName} (${exists.houseId}).`,
      });

      res.json({ ok: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // ANNOUNCEMENTS EDITORIAL WORKFLOW (A05)
  // ---------------------------------------------------------------------------
  router.post(
    '/announcements',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const headline = cleanString(req.body?.headline, 140);
      const body = cleanString(req.body?.body, 1000);
      const category = (req.body?.category ?? 'official') as Announcement['category'];
      const publishNow = Boolean(req.body?.publishNow) && user.role === 'admin';

      if (headline.length < 4 || body.length < 8) {
        res.status(400).json({ error: 'Headline and announcement body are required.' });
        return;
      }

      const announcement: Announcement = {
        id: `ANN-${Date.now()}`,
        headline,
        body,
        category: ['official', 'news', 'schedule', 'result', 'ceremony', 'demo'].includes(category)
          ? category
          : 'official',
        status: publishNow ? 'published' : 'draft',
        isDemo: category === 'demo',
        publishedAt: publishNow ? new Date().toISOString() : null,
        revision: 1,
        authorRole: user.role,
      };

      await store.createAnnouncement(announcement);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: publishNow ? 'PUBLISH_ANNOUNCEMENT' : 'DRAFT_ANNOUNCEMENT',
        entityType: 'announcement',
        entityId: announcement.id,
        summary: `${publishNow ? 'Published' : 'Drafted'} announcement: "${headline}".`,
      });

      res.status(201).json(announcement);
    }),
  );

  router.patch(
    '/announcements/:id/status',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const id = req.params.id;
      const status = req.body?.status as Announcement['status'];
      if (!['draft', 'approved', 'published', 'archived'].includes(status)) {
        res.status(400).json({ error: 'Invalid announcement status.' });
        return;
      }

      const db = await store.getState();
      const target = db.announcements.find((a) => a.id === id);
      if (!target) {
        res.status(404).json({ error: 'Announcement not found.' });
        return;
      }

      const prevStatus = target.status;
      const updated = structuredClone(target);
      updated.status = status;
      updated.revision += 1;
      if (status === 'published') {
        updated.publishedAt = new Date().toISOString();
      } else if (status === 'draft') {
        updated.publishedAt = null;
      }

      await store.updateAnnouncement(updated);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action:
          prevStatus === 'published' && status === 'draft'
            ? 'ANNOUNCEMENT_UNPUBLISHED'
            : `ANNOUNCEMENT_${status.toUpperCase()}`,
        entityType: 'announcement',
        entityId: id,
        summary: `Updated announcement "${target.headline}" status from ${prevStatus} to ${status}.`,
      });

      res.json(updated);
    }),
  );

  // ---------------------------------------------------------------------------
  // MEDIA GALLERY & PREVIOUS-YEAR SPORTS PHOTOS (P16, P13, Q02, A05)
  // ---------------------------------------------------------------------------
  const VALID_MEDIA_CATEGORIES = new Set<MediaStory['category']>([
    'Athletics',
    'Team Sports',
    'Ceremonies',
    'House Spirit',
    'Archive Highlight',
  ]);

  router.post(
    '/media',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const title = cleanString(req.body?.title, 120);
      const caption = cleanString(req.body?.caption, 500);
      const collection =
        req.body?.collection === 'archive' ? 'archive' : 'current';
      const rawYear = Number(req.body?.editionYear);
      const editionYear =
        Number.isInteger(rawYear) && rawYear >= 1990 && rawYear <= 2035
          ? rawYear
          : collection === 'archive'
            ? 2025
            : 2026;
      const editionLabel =
        cleanString(req.body?.editionLabel, 80) ||
        (collection === 'archive'
          ? `Invictus 1.0 (${editionYear})`
          : `Invictus 2.0 (${editionYear})`);
      const rawCategory = req.body?.category as MediaStory['category'];
      const category: MediaStory['category'] = VALID_MEDIA_CATEGORIES.has(
        rawCategory,
      )
        ? rawCategory
        : collection === 'archive'
          ? 'Archive Highlight'
          : 'Athletics';
      const rawHouseId = req.body?.houseId;
      const houseId: HouseId | null =
        typeof rawHouseId === 'string' && VALID_HOUSES.has(rawHouseId as HouseId)
          ? (rawHouseId as HouseId)
          : null;
      const credit = cleanString(req.body?.credit, 80) || null;
      const consentVerified = Boolean(req.body?.consentVerified);
      const isDemo = Boolean(req.body?.isDemo);
      const publishRequested = Boolean(req.body?.publishNow);
      const imageDataUrl =
        typeof req.body?.imageDataUrl === 'string'
          ? req.body.imageDataUrl.trim()
          : '';

      if (title.length < 3) {
        res.status(400).json({ error: 'Photo title must be at least 3 characters.' });
        return;
      }
      if (caption.length < 5) {
        res.status(400).json({ error: 'Caption must be at least 5 characters.' });
        return;
      }

      // Enforce Q02 consent gate: auto-publish if consentVerified and publishRequested (or staff/admin upload with consent)
      let initialStatus: MediaStory['status'] = 'draft';
      if ((publishRequested || (consentVerified && ['admin', 'organiser'].includes(user.role))) ) {
        const consentCheck = canPublishMediaItem({ consentVerified, isDemo });
        if (consentCheck.allowed) {
          initialStatus = 'published';
        }
      }

      let imageUrl: string | null = null;
      let uploadedStoragePath: string | null = null;
      if (imageDataUrl) {
        let validated;
        try {
          validated = validateBase64ImageUpload(imageDataUrl);
        } catch (err) {
          res.status(400).json({
            error:
              err instanceof Error
                ? err.message
                : 'Invalid image file uploaded.',
          });
          return;
        }

        const uploaded = await store.uploadMediaImage(
          validated.buffer,
          validated.extension,
          validated.mimeType,
        );
        imageUrl = uploaded.imageUrl;
        uploadedStoragePath = uploaded.storagePath;
      }

      const now = new Date().toISOString();
      const record: MediaStory = {
        id: `MED-${Date.now()}`,
        title,
        caption,
        collection,
        editionYear,
        editionLabel,
        category,
        houseId,
        imageUrl,
        credit,
        consentVerified,
        status: initialStatus,
        isDemo,
        publishedAt: initialStatus === 'published' ? now : null,
        uploadedByRole: user.role,
        uploadedAt: now,
      };

      try {
        await store.createMediaStory(record, uploadedStoragePath);
      } catch (err) {
        if (imageUrl || uploadedStoragePath) {
          await store.deleteMediaImage(imageUrl, uploadedStoragePath);
        }
        throw err;
      }

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: imageUrl ? 'UPLOAD_MEDIA_PHOTO' : 'CREATE_MEDIA_STORY',
        entityType: 'media',
        entityId: record.id,
        summary: `${initialStatus === 'published' ? 'Published' : 'Uploaded draft'} ${collection === 'archive' ? `archive photo (${editionLabel})` : '2026 gallery item'}: "${title}" (consent=${consentVerified}).`,
      });

      res.status(201).json(record);
    }),
  );

  router.patch(
    '/media/:id',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const id = req.params.id;
      const db = await store.getState();
      const target = db.mediaStories.find((m) => m.id === id);
      if (!target) {
        res.status(404).json({ error: 'Media item not found.' });
        return;
      }

      const nextStatus = req.body?.status as MediaStory['status'] | undefined;
      if (
        nextStatus !== undefined &&
        !['draft', 'published', 'archived'].includes(nextStatus)
      ) {
        res.status(400).json({ error: 'Invalid media status.' });
        return;
      }

      const nextConsent =
        typeof req.body?.consentVerified === 'boolean'
          ? req.body.consentVerified
          : target.consentVerified;
      const effectiveStatus = nextStatus ?? target.status;

      if (effectiveStatus === 'published') {
        const consentCheck = canPublishMediaItem({
          consentVerified: nextConsent,
          isDemo: target.isDemo,
        });
        if (!consentCheck.allowed) {
          res.status(400).json({ error: consentCheck.reason });
          return;
        }
      }

      const prev = {
        status: target.status,
        consentVerified: target.consentVerified,
      };

      const updated = structuredClone(target);
      updated.consentVerified = nextConsent;
      updated.status = effectiveStatus;
      if (effectiveStatus === 'published' && !updated.publishedAt) {
        updated.publishedAt = new Date().toISOString();
      }

      await store.updateMediaStory(updated);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: `MEDIA_${effectiveStatus.toUpperCase()}`,
        entityType: 'media',
        entityId: id,
        summary: `Updated media item "${target.title}": status=${updated.status}, consentVerified=${updated.consentVerified}.`,
        previousValue: prev,
        newValue: {
          status: updated.status,
          consentVerified: updated.consentVerified,
        },
      });

      res.json(updated);
    }),
  );

  router.delete(
    '/media/:id',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const id = req.params.id;
      const db = await store.getState();
      const target = db.mediaStories.find((m) => m.id === id);
      if (!target) {
        res.status(404).json({ error: 'Media item not found.' });
        return;
      }

      await store.deleteMediaStory(id);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'DELETE_MEDIA_ITEM',
        entityType: 'media',
        entityId: id,
        summary: `Removed media item "${target.title}" (${target.editionLabel}).`,
      });

      res.json({ ok: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // HISTORICAL ARCHIVE — PAST EDITIONS LEDGER (P13, A05)
  // ---------------------------------------------------------------------------
  router.post(
    '/archive-editions',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const editionName = cleanString(req.body?.editionName, 80);
      const rawYear = Number(req.body?.year);
      const championHouse = cleanString(req.body?.championHouse, 80);
      const runnerUpHouse = cleanString(req.body?.runnerUpHouse, 80) || null;
      const highlights = cleanString(req.body?.highlights, 400);
      const verified = Boolean(req.body?.verified);
      const isDemo = Boolean(req.body?.isDemo);
      const publishNow = Boolean(req.body?.publishNow) && user.role === 'admin';

      if (editionName.length < 3) {
        res.status(400).json({ error: 'Edition name is required (at least 3 characters).' });
        return;
      }
      if (!Number.isInteger(rawYear) || rawYear < 1990 || rawYear > 2030) {
        res.status(400).json({ error: 'Enter a valid edition year (1990–2030).' });
        return;
      }
      if (championHouse.length < 2) {
        res.status(400).json({ error: 'Champion house or status is required.' });
        return;
      }
      if (highlights.length < 5) {
        res.status(400).json({ error: 'Provide a short edition highlight summary.' });
        return;
      }

      const record: ArchiveEditionRecord = {
        id: `ARCH-${Date.now()}`,
        editionName,
        year: rawYear,
        championHouse,
        runnerUpHouse,
        highlights,
        verified: isDemo ? false : verified,
        isDemo,
        status: publishNow ? 'published' : 'draft',
      };

      await store.createArchiveEdition(record);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: publishNow ? 'PUBLISH_ARCHIVE_EDITION' : 'DRAFT_ARCHIVE_EDITION',
        entityType: 'archive',
        entityId: record.id,
        summary: `${publishNow ? 'Published' : 'Drafted'} historical archive record for ${editionName} (${rawYear}).`,
      });

      res.status(201).json(record);
    }),
  );

  router.patch(
    '/archive-editions/:id/status',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const id = req.params.id;
      const status = req.body?.status;
      if (status !== 'draft' && status !== 'published') {
        res.status(400).json({ error: 'Status must be draft or published.' });
        return;
      }

      const db = await store.getState();
      const target = db.archiveEditions.find((a) => a.id === id);
      if (!target) {
        res.status(404).json({ error: 'Archive edition record not found.' });
        return;
      }

      const updated = structuredClone(target);
      updated.status = status;

      await store.updateArchiveEdition(updated);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: `ARCHIVE_EDITION_${status.toUpperCase()}`,
        entityType: 'archive',
        entityId: id,
        summary: `Updated archive edition "${target.editionName}" (${target.year}) status to ${status}.`,
      });

      res.json(updated);
    }),
  );

  router.delete(
    '/archive-editions/:id',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const id = req.params.id;
      const db = await store.getState();
      const target = db.archiveEditions.find((a) => a.id === id);
      if (!target) {
        res.status(404).json({ error: 'Archive edition record not found.' });
        return;
      }

      await store.deleteArchiveEdition(id);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'DELETE_ARCHIVE_EDITION',
        entityType: 'archive',
        entityId: id,
        summary: `Removed archive edition record "${target.editionName}" (${target.year}).`,
      });

      res.json({ ok: true });
    }),
  );

  // ---------------------------------------------------------------------------
  // COMMUNITY MODERATION (Organiser & Admin — P18)
  // ---------------------------------------------------------------------------
  router.patch(
    '/community/:id/moderate',
    requireAuth,
    requireRole('organiser', 'admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const id = req.params.id;
      const decision = req.body?.decision;
      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({ error: 'Decision must be approved or rejected.' });
        return;
      }

      const db = await store.getState();
      const msg = db.communityMessages.find((m) => m.id === id);
      if (!msg) {
        res.status(404).json({ error: 'Community message not found.' });
        return;
      }

      const updated = structuredClone(msg);
      updated.status = decision;
      updated.moderatedBy = user.displayName;
      updated.moderatedAt = new Date().toISOString();

      await store.updateCommunityMessage(updated);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: `COMMUNITY_${decision.toUpperCase()}`,
        entityType: 'community',
        entityId: id,
        summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} community message from ${msg.authorName}.`,
      });

      res.json(updated);
    }),
  );

  // ---------------------------------------------------------------------------
  // ADMIN EDITION SETTINGS & RESET (A01)
  // ---------------------------------------------------------------------------
  router.patch(
    '/settings',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const currentDb = await store.getState();
      const prev = structuredClone(currentDb.settings);
      const draft = structuredClone(currentDb.settings);

      if (typeof req.body?.standingsFinalised === 'boolean') {
        draft.standingsFinalised = req.body.standingsFinalised;
      }
      if (req.body?.collegeName !== undefined) {
        draft.collegeName = cleanString(req.body.collegeName, 120) || null;
      }
      if (req.body?.eventTheme !== undefined) {
        draft.eventTheme = cleanString(req.body.eventTheme, 120) || null;
      }
      if (req.body?.eventMotto !== undefined) {
        draft.eventMotto = cleanString(req.body.eventMotto, 140) || null;
      }

      const scoringSchemeStatus = req.body?.scoringSchemeStatus;
      if (
        scoringSchemeStatus === 'CONFIRMED' ||
        scoringSchemeStatus === 'TBA' ||
        scoringSchemeStatus === 'DEMO'
      ) {
        await store.updateScoringSchemeStatus(scoringSchemeStatus);
        draft.scoringSchemeStatus = scoringSchemeStatus;
      }

      const next = await store.updateSettings(draft);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'UPDATE_EDITION_SETTINGS',
        entityType: 'settings',
        entityId: 'invictus-2.0',
        summary: `Updated edition settings (standingsFinalised=${next.standingsFinalised}, scoringStatus=${scoringSchemeStatus ?? currentDb.scoringConfig.status}).`,
        previousValue: {
          standingsFinalised: prev.standingsFinalised,
          collegeName: prev.collegeName,
          scoringSchemeStatus: currentDb.scoringConfig.status,
        },
        newValue: {
          standingsFinalised: next.standingsFinalised,
          collegeName: next.collegeName,
          scoringSchemeStatus: scoringSchemeStatus ?? currentDb.scoringConfig.status,
        },
      });

      res.json(next);
    }),
  );

  // Admin: update Judge event assignments in profiles table (T1 / A06)
  router.patch(
    '/admin/profiles/:role',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const role = req.params.role as StaffRole;
      if (role !== 'admin' && role !== 'organiser' && role !== 'judge') {
        res.status(400).json({ error: 'Invalid role profile.' });
        return;
      }

      const db = await store.getState();
      const validEventIds = new Set(db.events.map((e) => e.event_id));
      const rawIds = Array.isArray(req.body?.assignedEventIds)
        ? req.body.assignedEventIds
        : [];
      const sanitizedIds = rawIds.filter(
        (id: unknown): id is string =>
          typeof id === 'string' && validEventIds.has(id),
      );

      const prevProfile = await store.getProfileByRole(role);
      const updated = await store.updateProfileAssignments(role, sanitizedIds);

      await store.appendAudit({
        actorRole: user.role,
        actorName: user.displayName,
        action: 'UPDATE_PROFILE_ASSIGNMENTS',
        entityType: 'profile',
        entityId: updated.id,
        summary: `Updated assigned events for role "${role}" (${sanitizedIds.length} event(s)).`,
        previousValue: { assignedEventIds: prevProfile?.assignedEventIds ?? [] },
        newValue: { assignedEventIds: updated.assignedEventIds },
      });

      res.json(updated);
    }),
  );

  router.post(
    '/admin/reset-seed',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      await store.resetKeepCredentials(user.displayName);
      res.json({ ok: true });
    }),
  );

  router.post(
    '/admin/demo/purge',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const summary = await store.purgeDemoData(user.displayName);
      res.json({ ok: true, ...summary });
    }),
  );

  router.post(
    '/admin/demo/reset',
    requireAuth,
    requireRole('admin'),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.staffUser!;
      const summary = await store.resetDemoData(user.displayName);
      res.json({ ok: true, ...summary });
    }),
  );

  // Centralized sanitized API error handler
  router.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      console.error('[API] Unhandled route error:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'An unexpected server error occurred.';
      res.status(500).json({ error: message });
    },
  );

  return router;
}
