import type {
  ResolvedFixture,
  ScheduleDay,
  SportEvent,
  Venue,
} from './types';
import { formatOfficialVenue, TBA_LABEL } from './officialValues';

/**
 * Escapes text per RFC 5545 Section 3.3.11 (backslash, semicolon, comma, newline).
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Folds long content lines at 75 octets/characters per RFC 5545 Section 3.1.
 */
export function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let cursor = 0;
  let limit = 75;
  while (cursor < line.length) {
    parts.push(line.slice(cursor, cursor + limit));
    cursor += limit;
    limit = 74; // Account for single leading space continuation
  }
  return parts.join('\r\n ');
}

function formatCompactDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function nextCalendarDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1));
  const yyyy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function parseStartTimeHHMM(rawTime: string | null | undefined): { hh: number; mm: number } | null {
  if (!rawTime) return null;
  const trimmed = rawTime.trim();
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match24) return null;
  let hh = Number(match24[1]);
  const mm = Number(match24[2]);
  const meridiem = match24[3]?.toUpperCase();
  if (mm < 0 || mm > 59) return null;
  if (meridiem) {
    if (hh < 1 || hh > 12) return null;
    if (meridiem === 'PM' && hh !== 12) hh += 12;
    if (meridiem === 'AM' && hh === 12) hh = 0;
  } else if (hh < 0 || hh > 23) {
    return null;
  }
  return { hh, mm };
}

function formatUtcStamp(date: Date): string {
  const yyyy = String(date.getUTCFullYear()).padStart(4, '0');
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mi = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${mi}${ss}Z`;
}

function pushDateOrTimedLines(
  lines: string[],
  isoDate: string,
  startTime: string | null | undefined,
  durationMinutes = 60,
): void {
  const parsed = parseStartTimeHHMM(startTime);
  if (!parsed) {
    // Truthful all-day event when start time is To be announced (never fabricates clock times)
    lines.push(`DTSTART;VALUE=DATE:${formatCompactDate(isoDate)}`);
    lines.push(`DTEND;VALUE=DATE:${nextCalendarDate(isoDate)}`);
    return;
  }
  const compact = formatCompactDate(isoDate);
  const startH = String(parsed.hh).padStart(2, '0');
  const startM = String(parsed.mm).padStart(2, '0');
  const endTotal = Math.min(23 * 60 + 59, parsed.hh * 60 + parsed.mm + durationMinutes);
  const endH = String(Math.floor(endTotal / 60)).padStart(2, '0');
  const endM = String(endTotal % 60).padStart(2, '0');
  lines.push(`DTSTART;TZID=Asia/Kolkata:${compact}T${startH}${startM}00`);
  lines.push(`DTEND;TZID=Asia/Kolkata:${compact}T${endH}${endM}00`);
}

export interface BuildIcsOptions {
  calendarName: string;
  events: SportEvent[];
  venues: Venue[];
  scheduleDays?: ScheduleDay[];
  fixtures?: ResolvedFixture[];
  includeClosingCeremony?: boolean;
  generatedAt?: Date;
}

/**
 * Generates an RFC 5545 compliant .ics calendar string for either the Full 3-Day Schedule
 * or a spectator's Personal Planner. Never invents clock times when startTime is null.
 */
export function buildScheduleIcs(options: BuildIcsOptions): string {
  const stamp = formatUtcStamp(options.generatedAt ?? new Date());
  const venueMap = new Map(options.venues.map((v) => [v.id, `${v.name}, ${v.city}`]));

  const rawLines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Invictus 2.0//Sports Day 2026 Portal//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(options.calendarName)}`,
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  // Export selected sport events
  for (const ev of options.events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) continue;
    const venueLabel = formatOfficialVenue(
      ev.venueId ? venueMap.get(ev.venueId) ?? ev.venueId : null,
    );
    const title = `${ev.displayName ?? ev.event_name} (${ev.gender_group}) — Invictus 2.0`;
    const descriptionParts = [
      `Category: ${ev.category} / ${ev.subcategory}`,
      `Format: ${ev.competitionFormat}`,
      `Start time: ${ev.startTime ?? TBA_LABEL}`,
      `Venue: ${venueLabel}`,
      `Status: ${ev.status}`,
    ];
    if (ev.event_id === 'ath-girls-walk-25' && ev.distanceMetres === null) {
      descriptionParts.push(`Distance: ${TBA_LABEL}`);
    }

    rawLines.push('BEGIN:VEVENT');
    rawLines.push(`UID:${ev.event_id}@invictus2026.local`);
    rawLines.push(`DTSTAMP:${stamp}`);
    pushDateOrTimedLines(rawLines, ev.date, ev.startTime, 60);
    rawLines.push(`SUMMARY:${escapeIcsText(title)}`);
    rawLines.push(`LOCATION:${escapeIcsText(venueLabel)}`);
    rawLines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`);
    rawLines.push('END:VEVENT');
  }

  // Optional knockout fixtures (e.g. for followed houses or full schedule)
  for (const fx of options.fixtures ?? []) {
    const date = fx.scheduled_date || '2026-12-02';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const venueLabel = formatOfficialVenue(fx.venue);
    const title = `${fx.sport.toUpperCase()} ${fx.match_id}: ${fx.homeDisplayName} vs ${fx.awayDisplayName}`;
    const desc = [
      `Round: ${fx.round.replace('_', ' ')}`,
      `Kick-off: ${fx.scheduled_time ?? TBA_LABEL}`,
      `Venue: ${venueLabel}`,
      `Status: ${fx.status}`,
    ].join('\n');

    rawLines.push('BEGIN:VEVENT');
    rawLines.push(`UID:fixture-${fx.match_id}@invictus2026.local`);
    rawLines.push(`DTSTAMP:${stamp}`);
    pushDateOrTimedLines(rawLines, date, fx.scheduled_time, 90);
    rawLines.push(`SUMMARY:${escapeIcsText(title)}`);
    rawLines.push(`LOCATION:${escapeIcsText(venueLabel)}`);
    rawLines.push(`DESCRIPTION:${escapeIcsText(desc)}`);
    rawLines.push('END:VEVENT');
  }

  // Optional Closing Ceremony (confirmed 9 Dec 2026 at Kalpetta District Stadium, time TBA)
  if (options.includeClosingCeremony) {
    const stadium = venueMap.get('kalpetta-district-stadium') ??
      'M. K. Jinachandran Memorial District Stadium, Kalpetta';
    rawLines.push('BEGIN:VEVENT');
    rawLines.push('UID:closing-ceremony-2026@invictus2026.local');
    rawLines.push(`DTSTAMP:${stamp}`);
    pushDateOrTimedLines(rawLines, '2026-12-09', null);
    rawLines.push(
      `SUMMARY:${escapeIcsText('Closing Ceremony & Championship Awards — Invictus 2.0')}`,
    );
    rawLines.push(`LOCATION:${escapeIcsText(stadium)}`);
    rawLines.push(
      `DESCRIPTION:${escapeIcsText(`Confirmed Closing Ceremony & Medal Presentation. Start time: ${TBA_LABEL}.`)}`,
    );
    rawLines.push('END:VEVENT');
  }

  rawLines.push('END:VCALENDAR');
  return `${rawLines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/**
 * Triggers a clean browser file download for a generated .ics string.
 */
export function downloadIcsFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
