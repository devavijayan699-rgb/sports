import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CONFIRMED_SCORING_CONFIG,
  DEFAULT_STAFF_PROFILES,
  DEMO_ENTRIES,
  DEMO_RESULTS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ARCHIVE_EDITIONS,
  INITIAL_COMMUNITY_MESSAGES,
  INITIAL_MEDIA_STORIES,
  INITIAL_SETTINGS,
  OFFICIAL_CHANGELOG,
  OFFICIAL_EVENTS,
  OFFICIAL_FIXTURES,
  OFFICIAL_HOUSES,
  OFFICIAL_SCHEDULE,
  OFFICIAL_VENUES,
} from '../src/domain/officialSeed';
import type {
  Announcement,
  ArchiveEditionRecord,
  AthleteEntry,
  AuditLogEntry,
  BracketFixture,
  ChangelogRelease,
  CommunityMessage,
  EditionSettings,
  EventResult,
  House,
  MediaStory,
  ScheduleDay,
  ScoringSchemeConfig,
  SportEvent,
  StaffProfile,
  StaffRole,
  Venue,
  WorkflowStatus,
} from '../src/domain/types';
import type { RoleCredentialMap } from './auth';
import { getSupabaseAdminClient } from './supabaseClient';
import {
  SupabaseDataStore,
  SupabaseSchemaNotInitializedError,
} from './supabaseStore';

export interface PersistentDatabase {
  settings: EditionSettings;
  houses: House[];
  venues: Venue[];
  schedule: ScheduleDay[];
  events: SportEvent[];
  fixtures: BracketFixture[];
  entries: AthleteEntry[];
  results: EventResult[];
  announcements: Announcement[];
  mediaStories: MediaStory[];
  archiveEditions: ArchiveEditionRecord[];
  communityMessages: CommunityMessage[];
  changelog: ChangelogRelease[];
  scoringConfig: ScoringSchemeConfig;
  auditLog: AuditLogEntry[];
  roleCredentials: RoleCredentialMap;
  profiles: StaffProfile[];
}

export interface TransitionResultInput {
  resultId: string;
  actorRole: StaffRole;
  actorName: string;
  targetStatus: WorkflowStatus;
  reason?: string;
}

export type TransitionResultOutcome =
  | {
      ok: true;
      result: EventResult;
      previousStatus: WorkflowStatus;
    }
  | {
      ok: false;
      statusCode: 400 | 403 | 404;
      error: string;
    };

export interface AuditLogInput {
  actorRole: StaffRole;
  actorName: string;
  action: string;
  entityType: AuditLogEntry['entityType'];
  entityId: string;
  summary: string;
  reason?: string;
  previousValue?: unknown;
  newValue?: unknown;
}

export interface AppDataStore {
  getState(): Promise<PersistentDatabase>;
  getProfiles(): Promise<StaffProfile[]>;
  getProfileByRole(role: StaffRole): Promise<StaffProfile | null>;
  updateProfileAssignments(
    role: StaffRole,
    assignedEventIds: string[],
  ): Promise<StaffProfile>;
  getRoleCredentials(): Promise<RoleCredentialMap>;
  upsertRoleCredentials(
    credentials: RoleCredentialMap,
  ): Promise<RoleCredentialMap>;
  createCommunityMessage(record: CommunityMessage): Promise<void>;
  updateCommunityMessage(record: CommunityMessage): Promise<void>;
  createResult(result: EventResult): Promise<void>;
  updateResult(result: EventResult): Promise<void>;
  transitionResult(
    input: TransitionResultInput,
  ): Promise<TransitionResultOutcome>;
  replaceBracketPlacementResults(
    sport: 'football' | 'cricket',
    eventId: string,
    results: EventResult[],
  ): Promise<void>;
  updateFixture(fixture: BracketFixture): Promise<void>;
  updateEvent(event: SportEvent): Promise<void>;
  createEntry(entry: AthleteEntry): Promise<void>;
  deleteEntry(entryId: string): Promise<void>;
  createAnnouncement(announcement: Announcement): Promise<void>;
  updateAnnouncement(announcement: Announcement): Promise<void>;
  uploadMediaImage(
    buffer: Buffer,
    extension: 'jpg' | 'png' | 'webp',
    mimeType: string,
  ): Promise<{ imageUrl: string; storagePath: string | null }>;
  deleteMediaImage(
    imageUrl: string | null,
    storagePath?: string | null,
  ): Promise<void>;
  createMediaStory(
    record: MediaStory,
    storagePath?: string | null,
  ): Promise<void>;
  updateMediaStory(record: MediaStory): Promise<void>;
  deleteMediaStory(id: string): Promise<void>;
  createArchiveEdition(record: ArchiveEditionRecord): Promise<void>;
  updateArchiveEdition(record: ArchiveEditionRecord): Promise<void>;
  deleteArchiveEdition(id: string): Promise<void>;
  updateSettings(settings: EditionSettings): Promise<EditionSettings>;
  updateScoringSchemeStatus(
    status: ScoringSchemeConfig['status'],
  ): Promise<ScoringSchemeConfig>;
  appendAudit(entry: AuditLogInput): Promise<AuditLogEntry>;
  resetKeepCredentials(actorName: string): Promise<PersistentDatabase>;
  purgeDemoData(actorName: string): Promise<{
    removedEntries: number;
    removedResults: number;
    removedAnnouncements: number;
    removedMedia: number;
    removedArchive: number;
  }>;
  resetDemoData(actorName: string): Promise<{
    demoEntries: number;
    demoResults: number;
  }>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

export function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(filename)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function cloneOfficialSeed(): PersistentDatabase {
  return {
    settings: structuredClone(INITIAL_SETTINGS),
    houses: structuredClone(OFFICIAL_HOUSES),
    venues: structuredClone(OFFICIAL_VENUES),
    schedule: structuredClone(OFFICIAL_SCHEDULE),
    events: structuredClone(OFFICIAL_EVENTS),
    fixtures: structuredClone(OFFICIAL_FIXTURES),
    entries: structuredClone(DEMO_ENTRIES),
    results: structuredClone(DEMO_RESULTS),
    announcements: structuredClone(INITIAL_ANNOUNCEMENTS),
    mediaStories: structuredClone(INITIAL_MEDIA_STORIES),
    archiveEditions: structuredClone(INITIAL_ARCHIVE_EDITIONS),
    communityMessages: structuredClone(INITIAL_COMMUNITY_MESSAGES),
    changelog: structuredClone(OFFICIAL_CHANGELOG),
    scoringConfig: structuredClone(CONFIRMED_SCORING_CONFIG),
    auditLog: [
      {
        id: 'AUD-SEED-001',
        timestamp: '2026-11-28T09:00:00+05:30',
        actorRole: 'admin',
        actorName: 'System Bootstrap',
        action: 'SEED_OFFICIAL_KIT',
        entityType: 'settings',
        entityId: 'invictus-2.0',
        summary:
          'Initialized Invictus 2.0 store from Official Resource Kit v1.0.0 and Confirmed Points Scheme v2.0.',
      },
    ],
    roleCredentials: {},
    profiles: structuredClone(DEFAULT_STAFF_PROFILES),
  };
}

function migrateLegacyResults(results: EventResult[]): EventResult[] {
  return results.map((r) => {
    const rawStatus = r.workflow_status as string;
    const workflow_status: WorkflowStatus =
      rawStatus === 'verified'
        ? 'approved'
        : rawStatus === 'rejected'
          ? 'returned'
          : (r.workflow_status ?? 'draft');
    const reviewHistory = Array.isArray(r.reviewHistory)
      ? r.reviewHistory.map((h) => {
          const rawAction = h.action as string;
          return {
            ...h,
            action: (rawAction === 'verified'
              ? 'approved'
              : rawAction === 'rejected'
                ? 'returned'
                : h.action) as EventResult['reviewHistory'][number]['action'],
          };
        })
      : [];
    return {
      ...r,
      workflow_status,
      reviewHistory,
    };
  });
}

class LocalJsonDataStore implements AppDataStore {
  private db: PersistentDatabase;

  constructor() {
    this.db = this.load();
  }

  private load(): PersistentDatabase {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      ensureUploadsDir();
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistentDatabase>;
        const defaults = cloneOfficialSeed();

        // Reconcile official kit static metadata while preserving operational state
        const mergedSettings: EditionSettings = {
          ...defaults.settings,
          ...(parsed.settings ?? {}),
          websiteDemonstrationDate:
            parsed.settings?.websiteDemonstrationDate === '2026-12-01' ||
            !parsed.settings?.websiteDemonstrationDate
              ? defaults.settings.websiteDemonstrationDate
              : parsed.settings.websiteDemonstrationDate,
        };

        const mergedEvents: SportEvent[] = Array.isArray(parsed.events) && parsed.events.length > 0
          ? parsed.events.map((ev) => {
              const seedEv = defaults.events.find((d) => d.event_id === ev.event_id);
              if (!seedEv) return ev;
              return {
                ...seedEv,
                ...ev,
                minParticipants: ev.minParticipants ?? seedEv.minParticipants,
                maxParticipants: ev.maxParticipants ?? seedEv.maxParticipants,
                teamRosterMin: ev.teamRosterMin ?? seedEv.teamRosterMin,
                teamRosterMax: ev.teamRosterMax ?? seedEv.teamRosterMax,
                maxSubstitutesPerGender:
                  ev.maxSubstitutesPerGender ?? seedEv.maxSubstitutesPerGender,
                sourceNote: seedEv.sourceNote ?? ev.sourceNote,
                formatClarificationNeeded:
                  seedEv.formatClarificationNeeded ?? ev.formatClarificationNeeded,
              };
            })
          : defaults.events;

        const parsedEntries = parsed.entries ?? defaults.entries;
        const hasLegacySmallDemoEntries =
          parsedEntries.some((e) => e.isDemo) &&
          !parsedEntries.some((e) => e.id === 'DEMO-A-02');
        const reconciledEntries = hasLegacySmallDemoEntries
          ? [...parsedEntries.filter((e) => !e.isDemo), ...defaults.entries]
          : parsedEntries;

        const parsedResults = migrateLegacyResults(parsed.results ?? defaults.results);
        const hasLegacySmallDemoResults =
          parsedResults.some((r) => r.isDemo) &&
          !parsedResults.some((r) => r.result_id === 'DEMO-RES-002');
        const reconciledResults = hasLegacySmallDemoResults
          ? [...parsedResults.filter((r) => !r.isDemo), ...defaults.results]
          : parsedResults;

        const reconciledFixtures: BracketFixture[] = Array.isArray(parsed.fixtures) && parsed.fixtures.length > 0
          ? parsed.fixtures.map((fx) => ({
              ...fx,
              scheduled_date:
                fx.scheduled_date === '2026-12-02' && !fx.updatedAt
                  ? null
                  : fx.scheduled_date,
            }))
          : defaults.fixtures;

        return {
          ...defaults,
          ...parsed,
          houses: defaults.houses,
          settings: mergedSettings,
          events: mergedEvents,
          fixtures: reconciledFixtures,
          entries: reconciledEntries,
          results: reconciledResults,
          changelog: defaults.changelog,
          profiles:
            Array.isArray(parsed.profiles) && parsed.profiles.length > 0
              ? parsed.profiles
              : defaults.profiles,
          archiveEditions: parsed.archiveEditions ?? defaults.archiveEditions,
          roleCredentials: parsed.roleCredentials ?? {},
          auditLog: parsed.auditLog ?? defaults.auditLog,
        };
      }
    } catch (err) {
      console.error('Failed to read store.json; initializing fresh seed:', err);
    }
    const fresh = cloneOfficialSeed();
    this.save(fresh);
    return fresh;
  }

  private save(nextDb: PersistentDatabase): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(nextDb, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  }

  private mutate(updater: (db: PersistentDatabase) => void): PersistentDatabase {
    updater(this.db);
    this.db.settings.dataFreshnessAt = new Date().toISOString();
    this.save(this.db);
    return this.db;
  }

  public async getState(): Promise<PersistentDatabase> {
    return this.db;
  }

  public async getProfiles(): Promise<StaffProfile[]> {
    return this.db.profiles;
  }

  public async getProfileByRole(role: StaffRole): Promise<StaffProfile | null> {
    return this.db.profiles.find((p) => p.role === role) ?? null;
  }

  public async updateProfileAssignments(
    role: StaffRole,
    assignedEventIds: string[],
  ): Promise<StaffProfile> {
    const now = new Date().toISOString();
    let updated: StaffProfile | null = null;
    this.mutate((state) => {
      const idx = state.profiles.findIndex((p) => p.role === role);
      if (idx !== -1) {
        state.profiles[idx] = {
          ...state.profiles[idx],
          assignedEventIds: Array.from(new Set(assignedEventIds)),
          updatedAt: now,
        };
        updated = state.profiles[idx];
      }
    });
    if (!updated) {
      throw new Error(`Profile not found for role "${role}".`);
    }
    return updated;
  }

  public async getRoleCredentials(): Promise<RoleCredentialMap> {
    return this.db.roleCredentials;
  }

  public async upsertRoleCredentials(
    credentials: RoleCredentialMap,
  ): Promise<RoleCredentialMap> {
    this.mutate((state) => {
      state.roleCredentials = {
        ...state.roleCredentials,
        ...credentials,
      };
    });
    return this.db.roleCredentials;
  }

  public async createCommunityMessage(record: CommunityMessage): Promise<void> {
    this.mutate((state) => {
      state.communityMessages.unshift(record);
    });
  }

  public async updateCommunityMessage(record: CommunityMessage): Promise<void> {
    this.mutate((state) => {
      const idx = state.communityMessages.findIndex((m) => m.id === record.id);
      if (idx !== -1) {
        state.communityMessages[idx] = record;
      }
    });
  }

  public async createResult(result: EventResult): Promise<void> {
    this.mutate((state) => {
      state.results.unshift(result);
    });
  }

  public async updateResult(result: EventResult): Promise<void> {
    this.mutate((state) => {
      const idx = state.results.findIndex(
        (r) => r.result_id === result.result_id,
      );
      if (idx !== -1) {
        state.results[idx] = result;
      }
    });
  }

  public async transitionResult(
    input: TransitionResultInput,
  ): Promise<TransitionResultOutcome> {
    const profile = this.db.profiles.find(
      (p) => p.role === input.actorRole && p.active,
    );
    if (!profile) {
      return {
        ok: false,
        statusCode: 403,
        error: `Not allowed: active profile not found for role "${input.actorRole}".`,
      };
    }

    const target = this.db.results.find((r) => r.result_id === input.resultId);
    if (!target) {
      return {
        ok: false,
        statusCode: 404,
        error: 'Result record not found.',
      };
    }

    if (
      input.actorRole === 'judge' &&
      !profile.assignedEventIds.includes(target.event_id)
    ) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Not allowed: judge is not assigned to this event.',
      };
    }

    const prevStatus = target.workflow_status;
    const cleanReason = (input.reason ?? '').trim().slice(0, 280);
    const now = new Date().toISOString();
    const updated: EventResult = structuredClone(target);
    let historyAction: EventResult['reviewHistory'][number]['action'];

    if (input.targetStatus === 'submitted') {
      if (prevStatus !== 'draft' && prevStatus !== 'returned') {
        return {
          ok: false,
          statusCode: 400,
          error: 'Only draft or returned results can be submitted.',
        };
      }
      updated.workflow_status = 'submitted';
      updated.approved = false;
      updated.rejection_reason = null;
      historyAction = prevStatus === 'returned' ? 'resubmitted' : 'submitted';
    } else if (input.targetStatus === 'returned') {
      if (input.actorRole === 'judge') {
        return {
          ok: false,
          statusCode: 403,
          error: 'Not allowed: judges cannot return results.',
        };
      }
      if (
        (input.actorRole === 'organiser' && prevStatus !== 'submitted') ||
        (input.actorRole === 'admin' &&
          prevStatus !== 'submitted' &&
          prevStatus !== 'approved')
      ) {
        return {
          ok: false,
          statusCode: 400,
          error:
            'Only submitted (or admin-reviewed approved) results can be returned.',
        };
      }
      if (cleanReason.length < 3) {
        return {
          ok: false,
          statusCode: 400,
          error: 'A reason (at least 3 characters) is required when returning a result.',
        };
      }
      updated.workflow_status = 'returned';
      updated.approved = false;
      updated.approved_at = null;
      updated.rejection_reason = cleanReason;
      historyAction = 'returned';
    } else if (input.targetStatus === 'approved') {
      if (input.actorRole !== 'admin') {
        return {
          ok: false,
          statusCode: 403,
          error: 'Not allowed: only an Administrator can approve results.',
        };
      }
      if (target.isDemo) {
        return {
          ok: false,
          statusCode: 400,
          error: 'Demonstration sample results cannot be approved as official.',
        };
      }
      if (prevStatus !== 'submitted') {
        return {
          ok: false,
          statusCode: 400,
          error: 'Only submitted results can be approved.',
        };
      }
      updated.workflow_status = 'approved';
      updated.approved = true;
      updated.approved_at = now;
      updated.approved_by = input.actorName;
      updated.rejection_reason = null;
      historyAction = 'approved';
    } else if (input.targetStatus === 'published') {
      if (input.actorRole !== 'admin') {
        return {
          ok: false,
          statusCode: 403,
          error: 'Not allowed: only an Administrator can publish official results.',
        };
      }
      if (target.isDemo) {
        return {
          ok: false,
          statusCode: 400,
          error: 'Demonstration sample results cannot be published as official.',
        };
      }
      if (prevStatus !== 'approved') {
        return {
          ok: false,
          statusCode: 400,
          error:
            'Result must be approved before it can be published (draft -> submitted -> approved -> published).',
        };
      }
      updated.workflow_status = 'published';
      updated.approved = true;
      updated.approved_at = now;
      updated.approved_by = input.actorName;
      updated.rejection_reason = null;
      historyAction = 'published';
    } else if (input.targetStatus === 'unpublished') {
      if (input.actorRole !== 'admin') {
        return {
          ok: false,
          statusCode: 403,
          error: 'Not allowed: only an Administrator can unpublish results.',
        };
      }
      if (prevStatus !== 'published') {
        return {
          ok: false,
          statusCode: 400,
          error: 'Only published results can be unpublished.',
        };
      }
      if (cleanReason.length < 3) {
        return {
          ok: false,
          statusCode: 400,
          error:
            'A reason (at least 3 characters) is required when unpublishing a result.',
        };
      }
      updated.workflow_status = 'unpublished';
      updated.approved = false;
      updated.approved_at = null;
      updated.rejection_reason = cleanReason;
      historyAction = 'unpublished';
    } else {
      return {
        ok: false,
        statusCode: 400,
        error: `Unsupported workflow transition to "${input.targetStatus}".`,
      };
    }

    updated.reviewHistory.push({
      revision: updated.revision,
      action: historyAction,
      byRole: input.actorRole,
      byName: input.actorName,
      at: now,
      ...(cleanReason ? { reason: cleanReason } : {}),
    });

    await this.updateResult(updated);
    return {
      ok: true,
      result: updated,
      previousStatus: prevStatus,
    };
  }

  public async replaceBracketPlacementResults(
    sport: 'football' | 'cricket',
    eventId: string,
    results: EventResult[],
  ): Promise<void> {
    const prefix = `BRACKET-${sport.toUpperCase()}-`;
    this.mutate((state) => {
      state.results = state.results.filter(
        (r) => !r.result_id.startsWith(prefix),
      );
      for (const item of results) {
        state.results.unshift(item);
      }
      const ev = state.events.find((e) => e.event_id === eventId);
      if (ev) ev.status = 'completed';
    });
  }

  public async updateFixture(fixture: BracketFixture): Promise<void> {
    this.mutate((state) => {
      const idx = state.fixtures.findIndex(
        (f) => f.match_id === fixture.match_id,
      );
      if (idx !== -1) {
        state.fixtures[idx] = fixture;
      }
    });
  }

  public async updateEvent(event: SportEvent): Promise<void> {
    this.mutate((state) => {
      const idx = state.events.findIndex((e) => e.event_id === event.event_id);
      if (idx !== -1) {
        state.events[idx] = event;
      }
    });
  }

  public async createEntry(entry: AthleteEntry): Promise<void> {
    this.mutate((state) => {
      state.entries.unshift(entry);
    });
  }

  public async deleteEntry(entryId: string): Promise<void> {
    this.mutate((state) => {
      state.entries = state.entries.filter((e) => e.id !== entryId);
    });
  }

  public async createAnnouncement(announcement: Announcement): Promise<void> {
    this.mutate((state) => {
      state.announcements.unshift(announcement);
    });
  }

  public async updateAnnouncement(announcement: Announcement): Promise<void> {
    this.mutate((state) => {
      const idx = state.announcements.findIndex(
        (a) => a.id === announcement.id,
      );
      if (idx !== -1) {
        state.announcements[idx] = announcement;
      }
    });
  }

  public async uploadMediaImage(
    buffer: Buffer,
    extension: 'jpg' | 'png' | 'webp',
    _mimeType: string,
  ): Promise<{ imageUrl: string; storagePath: string | null }> {
    ensureUploadsDir();
    const filename = `${crypto.randomUUID()}.${extension}`;
    const targetPath = resolveSafeUploadPath(filename);
    if (!targetPath) {
      throw new Error('Unable to allocate safe media storage path.');
    }
    fs.writeFileSync(targetPath, buffer);
    return {
      imageUrl: `/api/uploads/${filename}`,
      storagePath: null,
    };
  }

  public async deleteMediaImage(
    imageUrl: string | null,
    _storagePath?: string | null,
  ): Promise<void> {
    if (!imageUrl || !imageUrl.startsWith('/api/uploads/')) return;
    const filename = imageUrl.slice('/api/uploads/'.length);
    const safePath = resolveSafeUploadPath(filename);
    if (safePath && fs.existsSync(safePath)) {
      try {
        fs.unlinkSync(safePath);
      } catch {
        // Ignore unlink error if file was already removed
      }
    }
  }

  public async createMediaStory(
    record: MediaStory,
    _storagePath?: string | null,
  ): Promise<void> {
    this.mutate((state) => {
      state.mediaStories.unshift(record);
    });
  }

  public async updateMediaStory(record: MediaStory): Promise<void> {
    this.mutate((state) => {
      const idx = state.mediaStories.findIndex((m) => m.id === record.id);
      if (idx !== -1) {
        state.mediaStories[idx] = record;
      }
    });
  }

  public async deleteMediaStory(id: string): Promise<void> {
    const existing = this.db.mediaStories.find((m) => m.id === id);
    if (existing) {
      await this.deleteMediaImage(existing.imageUrl);
    }
    this.mutate((state) => {
      state.mediaStories = state.mediaStories.filter((m) => m.id !== id);
    });
  }

  public async createArchiveEdition(
    record: ArchiveEditionRecord,
  ): Promise<void> {
    this.mutate((state) => {
      state.archiveEditions.unshift(record);
    });
  }

  public async updateArchiveEdition(
    record: ArchiveEditionRecord,
  ): Promise<void> {
    this.mutate((state) => {
      const idx = state.archiveEditions.findIndex((a) => a.id === record.id);
      if (idx !== -1) {
        state.archiveEditions[idx] = record;
      }
    });
  }

  public async deleteArchiveEdition(id: string): Promise<void> {
    this.mutate((state) => {
      state.archiveEditions = state.archiveEditions.filter((a) => a.id !== id);
    });
  }

  public async updateSettings(
    settings: EditionSettings,
  ): Promise<EditionSettings> {
    this.mutate((state) => {
      state.settings = {
        ...state.settings,
        ...settings,
      };
    });
    return this.db.settings;
  }

  public async updateScoringSchemeStatus(
    status: ScoringSchemeConfig['status'],
  ): Promise<ScoringSchemeConfig> {
    this.mutate((state) => {
      state.scoringConfig = {
        ...state.scoringConfig,
        status,
      };
      state.settings.scoringSchemeStatus = status;
    });
    return this.db.scoringConfig;
  }

  public async appendAudit(entry: AuditLogInput): Promise<AuditLogEntry> {
    const record: AuditLogEntry = {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.db.auditLog.unshift(record);
    if (this.db.auditLog.length > 500) {
      this.db.auditLog = this.db.auditLog.slice(0, 500);
    }
    this.save(this.db);
    return record;
  }

  public async resetKeepCredentials(
    actorName: string,
  ): Promise<PersistentDatabase> {
    const preservedCredentials = structuredClone(this.db.roleCredentials);
    this.db = cloneOfficialSeed();
    this.db.roleCredentials = preservedCredentials;
    await this.appendAudit({
      actorRole: 'admin',
      actorName,
      action: 'RESET_TO_OFFICIAL_SEED',
      entityType: 'settings',
      entityId: 'invictus-2.0',
      summary:
        'Reset event operational records to pristine Official Resource Kit seed.',
    });
    return this.db;
  }

  public async purgeDemoData(actorName: string): Promise<{
    removedEntries: number;
    removedResults: number;
    removedAnnouncements: number;
    removedMedia: number;
    removedArchive: number;
  }> {
    let removedEntries = 0;
    let removedResults = 0;
    let removedAnnouncements = 0;
    let removedMedia = 0;
    let removedArchive = 0;

    this.mutate((state) => {
      const origEntries = state.entries.length;
      state.entries = state.entries.filter((e) => !e.isDemo);
      removedEntries = origEntries - state.entries.length;

      const origResults = state.results.length;
      state.results = state.results.filter((r) => !r.isDemo);
      removedResults = origResults - state.results.length;

      const origAnn = state.announcements.length;
      state.announcements = state.announcements.filter((a) => !a.isDemo);
      removedAnnouncements = origAnn - state.announcements.length;

      const origMedia = state.mediaStories.length;
      state.mediaStories = state.mediaStories.filter((m) => !m.isDemo);
      removedMedia = origMedia - state.mediaStories.length;

      const origArch = state.archiveEditions.length;
      state.archiveEditions = state.archiveEditions.filter((a) => !a.isDemo);
      removedArchive = origArch - state.archiveEditions.length;
    });

    await this.appendAudit({
      actorRole: 'admin',
      actorName,
      action: 'PURGE_DEMO_DATA',
      entityType: 'settings',
      entityId: 'demo-data',
      summary: `Purged all DEMO records (${removedEntries} demo entries, ${removedResults} demo results, ${removedAnnouncements} demo notices). Official records preserved.`,
    });

    return {
      removedEntries,
      removedResults,
      removedAnnouncements,
      removedMedia,
      removedArchive,
    };
  }

  public async resetDemoData(actorName: string): Promise<{
    demoEntries: number;
    demoResults: number;
  }> {
    const freshEntries = structuredClone(DEMO_ENTRIES);
    const freshResults = structuredClone(DEMO_RESULTS);
    const freshDemoNotices = structuredClone(
      INITIAL_ANNOUNCEMENTS.filter((a) => a.isDemo),
    );

    this.mutate((state) => {
      state.entries = [
        ...state.entries.filter((e) => !e.isDemo),
        ...freshEntries,
      ];
      state.results = [
        ...state.results.filter((r) => !r.isDemo),
        ...freshResults,
      ];
      state.announcements = [
        ...state.announcements.filter((a) => !a.isDemo),
        ...freshDemoNotices,
      ];
    });

    await this.appendAudit({
      actorRole: 'admin',
      actorName,
      action: 'RESET_DEMO_DATA',
      entityType: 'settings',
      entityId: 'demo-data',
      summary: `Restored fresh DEMO dataset (${freshEntries.length} demo athletes, ${freshResults.length} demo results across lifecycle states). Official records preserved.`,
    });

    return {
      demoEntries: freshEntries.length,
      demoResults: freshResults.length,
    };
  }
}

let primaryStore: AppDataStore | null = null;
let fallbackStore: LocalJsonDataStore | null = null;
let supabaseSchemaMissingUntilMs = 0;
let schemaFallbackWarned = false;
const SCHEMA_RETRY_COOLDOWN_MS = 60_000;

function getFallbackStore(): LocalJsonDataStore {
  if (!fallbackStore) {
    fallbackStore = new LocalJsonDataStore();
  }
  return fallbackStore;
}

function resolvePrimaryStore(): AppDataStore {
  if (primaryStore) return primaryStore;

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    console.log(
      `[Invictus 2.0] Using Supabase PostgreSQL backend & Storage bucket "${supabase.config.storageBucket}".`,
    );
    primaryStore = new SupabaseDataStore(supabase.client, supabase.config);
  } else {
    console.log(
      '[Invictus 2.0] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured yet; using local preview store fallback.',
    );
    primaryStore = getFallbackStore();
  }
  return primaryStore;
}

async function runWithStore<T>(
  operation: (active: AppDataStore) => Promise<T>,
): Promise<T> {
  const primary = resolvePrimaryStore();
  if (primary instanceof LocalJsonDataStore) {
    return operation(primary);
  }

  if (Date.now() < supabaseSchemaMissingUntilMs) {
    return operation(getFallbackStore());
  }

  try {
    const result = await operation(primary);
    if (schemaFallbackWarned) {
      schemaFallbackWarned = false;
      console.log(
        '[Invictus 2.0] Supabase schema detected — switched active storage back to Supabase PostgreSQL.',
      );
    }
    return result;
  } catch (err) {
    if (err instanceof SupabaseSchemaNotInitializedError) {
      supabaseSchemaMissingUntilMs = Date.now() + SCHEMA_RETRY_COOLDOWN_MS;
      if (!schemaFallbackWarned) {
        schemaFallbackWarned = true;
        console.log(
          '[Invictus 2.0] Local preview store active while awaiting supabase/schema.sql setup (auto-rechecks every 60s).',
        );
      }
      return operation(getFallbackStore());
    }
    throw err;
  }
}

export const store: AppDataStore = {
  getState: () => runWithStore((s) => s.getState()),
  getProfiles: () => runWithStore((s) => s.getProfiles()),
  getProfileByRole: (role) => runWithStore((s) => s.getProfileByRole(role)),
  updateProfileAssignments: (role, assignedEventIds) =>
    runWithStore((s) => s.updateProfileAssignments(role, assignedEventIds)),
  getRoleCredentials: () => runWithStore((s) => s.getRoleCredentials()),
  upsertRoleCredentials: (credentials) =>
    runWithStore((s) => s.upsertRoleCredentials(credentials)),
  createCommunityMessage: (record) =>
    runWithStore((s) => s.createCommunityMessage(record)),
  updateCommunityMessage: (record) =>
    runWithStore((s) => s.updateCommunityMessage(record)),
  createResult: (result) => runWithStore((s) => s.createResult(result)),
  updateResult: (result) => runWithStore((s) => s.updateResult(result)),
  transitionResult: (input) => runWithStore((s) => s.transitionResult(input)),
  replaceBracketPlacementResults: (sport, eventId, results) =>
    runWithStore((s) => s.replaceBracketPlacementResults(sport, eventId, results)),
  updateFixture: (fixture) => runWithStore((s) => s.updateFixture(fixture)),
  updateEvent: (event) => runWithStore((s) => s.updateEvent(event)),
  createEntry: (entry) => runWithStore((s) => s.createEntry(entry)),
  deleteEntry: (entryId) => runWithStore((s) => s.deleteEntry(entryId)),
  createAnnouncement: (announcement) =>
    runWithStore((s) => s.createAnnouncement(announcement)),
  updateAnnouncement: (announcement) =>
    runWithStore((s) => s.updateAnnouncement(announcement)),
  uploadMediaImage: (buffer, extension, mimeType) =>
    runWithStore((s) => s.uploadMediaImage(buffer, extension, mimeType)),
  deleteMediaImage: (imageUrl, storagePath) =>
    runWithStore((s) => s.deleteMediaImage(imageUrl, storagePath)),
  createMediaStory: (record, storagePath) =>
    runWithStore((s) => s.createMediaStory(record, storagePath)),
  updateMediaStory: (record) => runWithStore((s) => s.updateMediaStory(record)),
  deleteMediaStory: (id) => runWithStore((s) => s.deleteMediaStory(id)),
  createArchiveEdition: (record) =>
    runWithStore((s) => s.createArchiveEdition(record)),
  updateArchiveEdition: (record) =>
    runWithStore((s) => s.updateArchiveEdition(record)),
  deleteArchiveEdition: (id) => runWithStore((s) => s.deleteArchiveEdition(id)),
  updateSettings: (settings) => runWithStore((s) => s.updateSettings(settings)),
  updateScoringSchemeStatus: (status) =>
    runWithStore((s) => s.updateScoringSchemeStatus(status)),
  appendAudit: (entry) => runWithStore((s) => s.appendAudit(entry)),
  resetKeepCredentials: (actorName) =>
    runWithStore((s) => s.resetKeepCredentials(actorName)),
  purgeDemoData: (actorName) =>
    runWithStore((s) => s.purgeDemoData(actorName)),
  resetDemoData: (actorName) =>
    runWithStore((s) => s.resetDemoData(actorName)),
};

export function getActiveBackendMode(): 'supabase' | 'local-fallback' {
  const primary = resolvePrimaryStore();
  if (primary instanceof LocalJsonDataStore) {
    return 'local-fallback';
  }
  if (Date.now() < supabaseSchemaMissingUntilMs) {
    return 'local-fallback';
  }
  return 'supabase';
}
