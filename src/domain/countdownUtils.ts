import type { EditionSettings, ScheduleDay } from './types';

export type EventCountdownPhase = 'UPCOMING' | 'LIVE' | 'COMPLETED';

export interface CountdownBreakdown {
  phase: EventCountdownPhase;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalRemainingSeconds: number;
  statusBadge: 'COUNTDOWN' | 'ONGOING' | 'COMPLETED';
}

export interface EventTimeWindow {
  startAtIso: string;
  endAtIso: string;
  startAtMs: number;
  endAtMs: number;
  startDateIso: string;
  endDateIso: string;
  hasOfficialStartTime: boolean;
}

const DEFAULT_START_DATE = '2026-12-02';
const DEFAULT_END_DATE = '2026-12-09';
const DEFAULT_START_ISO = '2026-12-02T09:00:00+05:30';
const DEFAULT_END_ISO = '2026-12-09T18:00:00+05:30';

export function padCountdownUnit(value: number): string {
  const safe = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  return String(safe).padStart(2, '0');
}

/**
 * Returns the YYYY-MM-DD calendar date in the given IANA timezone (default Asia/Kolkata).
 */
export function getCalendarDateInTimeZone(
  epochMs: number,
  timeZone = 'Asia/Kolkata',
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(epochMs));
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Computes exact whole calendar days remaining from `nowMs` (in `timeZone`) to `targetDateIso` (YYYY-MM-DD).
 * Used when official start times are still "To be announced" so no fake clock hours/minutes are shown.
 */
export function computeCalendarDaysUntil(
  nowMs: number,
  targetDateIso: string,
  timeZone = 'Asia/Kolkata',
): number {
  if (!Number.isFinite(nowMs) || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateIso)) {
    return 0;
  }
  const todayIso = getCalendarDateInTimeZone(nowMs, timeZone);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const [gy, gm, gd] = targetDateIso.split('-').map(Number);
  const todayUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const targetUtc = Date.UTC(gy, (gm || 1) - 1, gd || 1);
  return Math.max(0, Math.round((targetUtc - todayUtc) / 86_400_000));
}

export function resolveEventTimeWindow(
  settings: Pick<
    EditionSettings,
    'eventStartAt' | 'eventEndAt' | 'closingCeremonyDate' | 'timeZone'
  >,
  schedule: Pick<ScheduleDay, 'date' | 'startTime' | 'endTime'>[] = [],
): EventTimeWindow {
  const sortedDates = [...schedule]
    .map((day) => day.date)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();

  const firstScheduleDay = schedule.find((d) => d.date === sortedDates[0]);
  const startDateIso = sortedDates[0] ?? DEFAULT_START_DATE;
  const hasOfficialStartTime = Boolean(
    firstScheduleDay?.startTime &&
      /^\d{1,2}:\d{2}/.test(firstScheduleDay.startTime.trim()),
  );

  const fallbackStartTime = hasOfficialStartTime
    ? `${firstScheduleDay!.startTime!.trim().slice(0, 5).padStart(5, '0')}:00`
    : '00:00:00';

  const fallbackStartIso = `${startDateIso}T${fallbackStartTime}+05:30`;

  const closingDate = /^\d{4}-\d{2}-\d{2}$/.test(settings.closingCeremonyDate)
    ? settings.closingCeremonyDate
    : sortedDates[sortedDates.length - 1] ?? DEFAULT_END_DATE;
  const fallbackEndIso = `${closingDate}T23:59:59+05:30`;

  const candidateStartIso = hasOfficialStartTime
    ? fallbackStartIso
    : settings.eventStartAt?.trim() || fallbackStartIso;
  const candidateEndIso = settings.eventEndAt?.trim() || fallbackEndIso;

  const parsedStart = Date.parse(candidateStartIso);
  const parsedEnd = Date.parse(candidateEndIso);

  const startAtIso = Number.isFinite(parsedStart)
    ? candidateStartIso
    : DEFAULT_START_ISO;
  const startAtMs = Number.isFinite(parsedStart)
    ? parsedStart
    : Date.parse(DEFAULT_START_ISO);

  const rawEndIso = Number.isFinite(parsedEnd)
    ? candidateEndIso
    : DEFAULT_END_ISO;
  const rawEndMs = Number.isFinite(parsedEnd)
    ? parsedEnd
    : Date.parse(DEFAULT_END_ISO);

  const endAtMs = rawEndMs >= startAtMs ? rawEndMs : startAtMs;
  const endAtIso = rawEndMs >= startAtMs ? rawEndIso : startAtIso;

  return {
    startAtIso,
    endAtIso,
    startAtMs,
    endAtMs,
    startDateIso,
    endDateIso: closingDate,
    hasOfficialStartTime,
  };
}

export function computeCountdownState(
  nowMs: number,
  startAtMs: number,
  endAtMs: number,
): CountdownBreakdown {
  if (!Number.isFinite(nowMs) || !Number.isFinite(startAtMs) || !Number.isFinite(endAtMs)) {
    return {
      phase: 'UPCOMING',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalRemainingSeconds: 0,
      statusBadge: 'COUNTDOWN',
    };
  }

  if (nowMs < startAtMs) {
    const totalRemainingSeconds = Math.max(
      0,
      Math.floor((startAtMs - nowMs) / 1000),
    );
    const days = Math.floor(totalRemainingSeconds / 86400);
    const hours = Math.floor((totalRemainingSeconds % 86400) / 3600);
    const minutes = Math.floor((totalRemainingSeconds % 3600) / 60);
    const seconds = totalRemainingSeconds % 60;

    return {
      phase: 'UPCOMING',
      days,
      hours,
      minutes,
      seconds,
      totalRemainingSeconds,
      statusBadge: 'COUNTDOWN',
    };
  }

  if (nowMs <= endAtMs) {
    return {
      phase: 'LIVE',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalRemainingSeconds: 0,
      statusBadge: 'ONGOING',
    };
  }

  return {
    phase: 'COMPLETED',
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalRemainingSeconds: 0,
    statusBadge: 'COMPLETED',
  };
}
