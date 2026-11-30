import { resolveBracketFixtures } from './bracketEngine';
import type {
  PublicBootstrapPayload,
  ResolvedFixture,
  SportEvent,
} from './types';

export const DEFAULT_LIVE_FRESHNESS_MINUTES = 15;

export interface LiveCoverageSummary {
  isAnyLive: boolean;
  totalLiveCount: number;
  liveEvents: SportEvent[];
  liveFixtures: ResolvedFixture[];
  upcomingEvents: SportEvent[];
  upcomingFixtures: ResolvedFixture[];
}

/**
 * Returns true ONLY when the data freshness timestamp is valid and updated within maxAgeMinutes.
 * Prevents displaying a false "LIVE" badge when data is stale or pre-event.
 */
export function isDataFresh(
  dataFreshnessAt: string | null | undefined,
  nowMs: number = Date.now(),
  maxAgeMinutes: number = DEFAULT_LIVE_FRESHNESS_MINUTES,
): boolean {
  if (!dataFreshnessAt) return false;
  const parsed = Date.parse(dataFreshnessAt);
  if (Number.isNaN(parsed)) return false;
  const ageMs = nowMs - parsed;
  const maxSkewMs = 2 * 60 * 1000;
  return ageMs >= -maxSkewMs && ageMs <= maxAgeMinutes * 60 * 1000;
}

/**
 * Determines whether a LIVE indicator may be displayed.
 * Requires data freshness; stale timestamps must render "Last verified update <time>".
 */
export function isLiveBannerActive(
  dataFreshnessAt: string | null | undefined,
  nowMs: number = Date.now(),
  maxAgeMinutes: number = DEFAULT_LIVE_FRESHNESS_MINUTES,
): boolean {
  return isDataFresh(dataFreshnessAt, nowMs, maxAgeMinutes);
}

export function formatVerifiedUpdate(
  isoTimestamp: string | null | undefined,
  timeZone: string = 'Asia/Kolkata',
): string {
  if (!isoTimestamp) return 'To be announced';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return 'To be announced';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone,
    }).format(parsed);
  } catch {
    return parsed.toISOString();
  }
}

export function computeLatestDataChangeAt(
  data: Pick<
    PublicBootstrapPayload,
    | 'events'
    | 'fixtures'
    | 'publishedResults'
    | 'announcements'
    | 'mediaStories'
    | 'communityMessages'
  >,
): string | null {
  const candidates: Array<string | null | undefined> = [
    ...data.events.map((ev) => ev.updatedAt),
    ...data.fixtures.map((fx) => fx.updatedAt),
    ...data.publishedResults.flatMap((res) => [
      res.approved_at,
      ...(res.reviewHistory ?? []).map((h) => h.at),
    ]),
    ...data.announcements
      .filter((a) => !a.isDemo && a.status === 'published')
      .map((a) => a.publishedAt),
    ...data.mediaStories
      .filter(
        (m) =>
          !m.isDemo &&
          m.status === 'published' &&
          m.consentVerified &&
          Boolean(m.imageUrl),
      )
      .map((m) => m.publishedAt),
    ...data.communityMessages
      .filter((c) => c.status === 'approved')
      .map((c) => c.moderatedAt ?? c.createdAt),
  ];

  let latestMs = -Infinity;
  let latestIso: string | null = null;

  for (const raw of candidates) {
    if (!raw) continue;
    const ms = Date.parse(raw);
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = raw;
    }
  }

  return latestIso;
}

export function getLiveCoverageSummary(
  data: Pick<
    PublicBootstrapPayload,
    'events' | 'fixtures' | 'houses'
  >,
): LiveCoverageSummary {
  const liveEvents = data.events.filter((ev) => ev.status === 'live');

  const resolvedFootball = resolveBracketFixtures(
    data.fixtures.filter((f) => f.sport === 'football'),
    data.houses,
  );
  const resolvedCricket = resolveBracketFixtures(
    data.fixtures.filter((f) => f.sport === 'cricket'),
    data.houses,
  );
  const allResolvedFixtures = [...resolvedFootball, ...resolvedCricket];

  const liveFixtures = allResolvedFixtures.filter((f) => f.status === 'live');

  const upcomingEvents = data.events
    .filter((ev) => ev.status === 'scheduled')
    .slice()
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      const timeA = a.startTime ?? '99:99';
      const timeB = b.startTime ?? '99:99';
      if (timeA !== timeB) return timeA.localeCompare(timeB);
      return a.event_name.localeCompare(b.event_name);
    })
    .slice(0, 6);

  const upcomingFixtures = allResolvedFixtures
    .filter((f) => f.status === 'scheduled')
    .slice(0, 4);

  const totalLiveCount = liveEvents.length + liveFixtures.length;

  return {
    isAnyLive: totalLiveCount > 0,
    totalLiveCount,
    liveEvents,
    liveFixtures,
    upcomingEvents,
    upcomingFixtures,
  };
}
