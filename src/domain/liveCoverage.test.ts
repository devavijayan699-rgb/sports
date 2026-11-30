import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLatestDataChangeAt,
  formatVerifiedUpdate,
  getLiveCoverageSummary,
  isDataFresh,
  isLiveBannerActive,
} from './liveCoverage';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_COMMUNITY_MESSAGES,
  INITIAL_MEDIA_STORIES,
  OFFICIAL_EVENTS,
  OFFICIAL_FIXTURES,
  OFFICIAL_HOUSES,
} from './officialSeed';

test('getLiveCoverageSummary reports zero live items when all events and fixtures are scheduled', () => {
  const summary = getLiveCoverageSummary({
    events: OFFICIAL_EVENTS,
    fixtures: OFFICIAL_FIXTURES,
    houses: OFFICIAL_HOUSES,
  });

  assert.equal(summary.isAnyLive, false);
  assert.equal(summary.totalLiveCount, 0);
  assert.equal(summary.liveEvents.length, 0);
  assert.equal(summary.liveFixtures.length, 0);
  assert.ok(summary.upcomingEvents.length > 0);
  assert.ok(summary.upcomingFixtures.length > 0);
});

test('getLiveCoverageSummary captures active live events and fixtures cleanly', () => {
  const eventsCopy = OFFICIAL_EVENTS.map((ev, idx) =>
    idx === 0 ? { ...ev, status: 'live' as const } : ev,
  );
  const fixturesCopy = OFFICIAL_FIXTURES.map((fx) =>
    fx.match_id === 'F01'
      ? { ...fx, status: 'live' as const, home_score: '2', away_score: '1' }
      : fx,
  );

  const summary = getLiveCoverageSummary({
    events: eventsCopy,
    fixtures: fixturesCopy,
    houses: OFFICIAL_HOUSES,
  });

  assert.equal(summary.isAnyLive, true);
  assert.equal(summary.totalLiveCount, 2);
  assert.equal(summary.liveEvents.length, 1);
  assert.equal(summary.liveFixtures.length, 1);
  assert.equal(summary.liveFixtures[0].homeDisplayName, 'PATRIOT');
  assert.equal(summary.liveFixtures[0].awayDisplayName, 'CATALONIA');
  assert.equal(summary.liveFixtures[0].home_score, '2');
});

test('isDataFresh and isLiveBannerActive only allow LIVE badge when recently updated', () => {
  const now = Date.parse('2026-12-02T10:30:00+05:30');
  assert.equal(isDataFresh('2026-12-02T10:25:00+05:30', now, 15), true);
  assert.equal(isLiveBannerActive('2026-12-02T10:25:00+05:30', now, 15), true);

  // Stale timestamp (30 minutes old) must NOT show LIVE
  assert.equal(isDataFresh('2026-12-02T09:55:00+05:30', now, 15), false);
  assert.equal(isLiveBannerActive('2026-12-02T09:55:00+05:30', now, 15), false);

  // Null/invalid timestamp returns false and formats as To be announced
  assert.equal(isDataFresh(null, now, 15), false);
  assert.equal(formatVerifiedUpdate(null), 'To be announced');
  assert.ok(formatVerifiedUpdate('2026-12-02T10:25:00+05:30').includes('2026'));
});

test('computeLatestDataChangeAt returns the real latest timestamp across published entities and fixtures', () => {
  const latest = computeLatestDataChangeAt({
    events: OFFICIAL_EVENTS,
    fixtures: OFFICIAL_FIXTURES.map((fx, i) =>
      i === 0 ? { ...fx, updatedAt: '2026-11-30T14:00:00+05:30' } : fx,
    ),
    publishedResults: [],
    announcements: INITIAL_ANNOUNCEMENTS,
    mediaStories: INITIAL_MEDIA_STORIES,
    communityMessages: INITIAL_COMMUNITY_MESSAGES,
  });
  assert.equal(latest, '2026-11-30T14:00:00+05:30');
});
