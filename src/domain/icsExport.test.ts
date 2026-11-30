import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScheduleIcs,
  escapeIcsText,
  foldIcsLine,
} from './icsExport';
import { OFFICIAL_EVENTS, OFFICIAL_VENUES } from './officialSeed';
import type { SportEvent } from './types';

test('escapeIcsText escapes backslashes, commas, semicolons, and newlines per RFC 5545', () => {
  const escaped = escapeIcsText('Track, Field; Kalpetta\\Wayanad\nLine 2');
  assert.equal(escaped, 'Track\\, Field\\; Kalpetta\\\\Wayanad\\nLine 2');
});

test('foldIcsLine folds lines longer than 75 chars with CRLF + single space', () => {
  const longLine = `SUMMARY:${'A'.repeat(120)}`;
  const folded = foldIcsLine(longLine);
  assert.ok(folded.includes('\r\n '));
  const segments = folded.split('\r\n');
  assert.ok(segments[0].length <= 75);
  assert.ok(segments[1].startsWith(' '));
});

test('buildScheduleIcs exports TBA-time events as all-day VALUE=DATE entries without fabricating clock times', () => {
  const walkEvent = OFFICIAL_EVENTS.find((e) => e.event_id === 'ath-girls-walk-25')!;
  const ics = buildScheduleIcs({
    calendarName: 'Invictus 2.0 Test',
    events: [walkEvent],
    venues: OFFICIAL_VENUES,
    includeClosingCeremony: true,
    generatedAt: new Date('2026-11-30T10:00:00Z'),
  });

  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261209\r\n'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20261210\r\n'));
  assert.ok(ics.includes('Distance: To be announced'));
  assert.ok(ics.includes('UID:closing-ceremony-2026@invictus2026.local'));
  assert.ok(!ics.includes('DTSTART;TZID=Asia/Kolkata:20261209T090000'));
});

test('buildScheduleIcs exports timed events in Asia/Kolkata when an organiser enters an official start time', () => {
  const timedEvent: SportEvent = {
    ...OFFICIAL_EVENTS[0],
    startTime: '09:30',
  };
  const ics = buildScheduleIcs({
    calendarName: 'Invictus 2.0 Timed',
    events: [timedEvent],
    venues: OFFICIAL_VENUES,
    generatedAt: new Date('2026-11-30T10:00:00Z'),
  });

  assert.ok(ics.includes('DTSTART;TZID=Asia/Kolkata:20261209T093000\r\n'));
  assert.ok(ics.includes('DTEND;TZID=Asia/Kolkata:20261209T103000\r\n'));
});
