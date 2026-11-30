import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCalendarDaysUntil,
  computeCountdownState,
  getCalendarDateInTimeZone,
  padCountdownUnit,
  resolveEventTimeWindow,
} from './countdownUtils';

test('resolveEventTimeWindow prefers settings.eventStartAt and marks hasOfficialStartTime false when schedule startTime is null', () => {
  const window = resolveEventTimeWindow({
    eventStartAt: '2026-12-02T09:00:00+05:30',
    eventEndAt: '2026-12-09T18:00:00+05:30',
    closingCeremonyDate: '2026-12-09',
    timeZone: 'Asia/Kolkata',
  });

  assert.equal(window.startAtIso, '2026-12-02T09:00:00+05:30');
  assert.equal(window.endAtIso, '2026-12-09T18:00:00+05:30');
  assert.equal(window.startAtMs, Date.parse('2026-12-02T09:00:00+05:30'));
  assert.equal(window.endAtMs, Date.parse('2026-12-09T18:00:00+05:30'));
  assert.equal(window.hasOfficialStartTime, false);
});

test('resolveEventTimeWindow uses truthful midnight/end-of-day fallback when startTime is TBA and switches to timed mode once set', () => {
  const tbaWindow = resolveEventTimeWindow(
    {
      closingCeremonyDate: '2026-12-09',
      timeZone: 'Asia/Kolkata',
    },
    [{ date: '2026-12-02', startTime: null, endTime: null }],
  );

  assert.equal(tbaWindow.startAtIso, '2026-12-02T00:00:00+05:30');
  assert.equal(tbaWindow.endAtIso, '2026-12-09T23:59:59+05:30');
  assert.equal(tbaWindow.startDateIso, '2026-12-02');
  assert.equal(tbaWindow.hasOfficialStartTime, false);

  const timedWindow = resolveEventTimeWindow(
    {
      closingCeremonyDate: '2026-12-09',
      timeZone: 'Asia/Kolkata',
    },
    [{ date: '2026-12-02', startTime: '09:30', endTime: '17:00' }],
  );

  assert.equal(timedWindow.startAtIso, '2026-12-02T09:30:00+05:30');
  assert.equal(timedWindow.hasOfficialStartTime, true);
});

test('computeCalendarDaysUntil returns exact calendar days in Asia/Kolkata without inventing hours', () => {
  const nov30Ist = Date.parse('2026-11-30T22:15:00+05:30');
  assert.equal(getCalendarDateInTimeZone(nov30Ist, 'Asia/Kolkata'), '2026-11-30');
  assert.equal(computeCalendarDaysUntil(nov30Ist, '2026-12-02', 'Asia/Kolkata'), 2);
  assert.equal(
    computeCalendarDaysUntil(Date.parse('2026-12-02T10:00:00+05:30'), '2026-12-02', 'Asia/Kolkata'),
    0,
  );
});

test('computeCountdownState breaks down days, hours, minutes, and seconds before start', () => {
  const start = Date.parse('2026-12-02T09:00:00+05:30');
  const end = Date.parse('2026-12-09T18:00:00+05:30');
  // 2 days, 3 hours, 15 minutes, 42 seconds before start
  const offsetMs = ((2 * 86400) + (3 * 3600) + (15 * 60) + 42) * 1000;
  const state = computeCountdownState(start - offsetMs, start, end);

  assert.equal(state.phase, 'UPCOMING');
  assert.equal(state.statusBadge, 'COUNTDOWN');
  assert.equal(state.days, 2);
  assert.equal(state.hours, 3);
  assert.equal(state.minutes, 15);
  assert.equal(state.seconds, 42);
  assert.equal(padCountdownUnit(state.days), '02');
});

test('computeCountdownState switches to LIVE / ONGOING at start and COMPLETED after end', () => {
  const start = Date.parse('2026-12-02T09:00:00+05:30');
  const end = Date.parse('2026-12-09T18:00:00+05:30');

  const atStart = computeCountdownState(start, start, end);
  assert.equal(atStart.phase, 'LIVE');
  assert.equal(atStart.statusBadge, 'ONGOING');

  const midEvent = computeCountdownState(start + 3600 * 1000, start, end);
  assert.equal(midEvent.phase, 'LIVE');
  assert.equal(midEvent.statusBadge, 'ONGOING');

  const afterEnd = computeCountdownState(end + 1000, start, end);
  assert.equal(afterEnd.phase, 'COMPLETED');
  assert.equal(afterEnd.statusBadge, 'COMPLETED');
});
