import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractStoragePathFromPublicUrl,
  resolveSupabaseConfig,
  sanitizeStorageBucketName,
} from './supabaseClient';
import {
  fromAnnouncementRow,
  fromArchiveEditionRow,
  fromAthleteEntryRow,
  fromAuditLogRow,
  fromBracketFixtureRow,
  fromCommunityMessageRow,
  fromEditionSettingsRow,
  fromEventResultRow,
  fromHouseRow,
  fromMediaStoryRow,
  fromProfileRow,
  fromScheduleDayRow,
  fromSportEventRow,
  fromStaffCredentialRows,
  fromVenueRow,
  toAnnouncementRow,
  toArchiveEditionRow,
  toAthleteEntryRow,
  toAuditLogRow,
  toBracketFixtureRow,
  toCommunityMessageRow,
  toEditionSettingsRow,
  toEventResultRow,
  toHouseRow,
  toMediaStoryRow,
  toProfileRow,
  toScheduleDayRow,
  toSportEventRow,
  toStaffCredentialRows,
  toVenueRow,
} from './supabaseMappers';
import {
  CONFIRMED_SCORING_CONFIG,
  DEFAULT_STAFF_PROFILES,
  DEMO_ENTRIES,
  DEMO_RESULTS,
  INITIAL_ANNOUNCEMENTS,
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

test('resolveSupabaseConfig rejects missing, placeholder, and non-HTTPS credentials', () => {
  assert.equal(resolveSupabaseConfig({}), null);
  assert.equal(
    resolveSupabaseConfig({
      SUPABASE_URL: 'https://your-project.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'MY_SUPABASE_SERVICE_ROLE_KEY',
    }),
    null,
  );
  assert.equal(
    resolveSupabaseConfig({
      SUPABASE_URL: 'http://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'real-secret-token-value',
    }),
    null,
  );
});

test('resolveSupabaseConfig parses valid HTTPS config and sanitizes bucket name', () => {
  const cfg = resolveSupabaseConfig({
    SUPABASE_URL: 'https://abcdefg.supabase.co/rest/v1',
    SUPABASE_SERVICE_ROLE_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test',
    SUPABASE_STORAGE_BUCKET: 'Invictus-Media-2026',
  });
  assert.deepEqual(cfg, {
    url: 'https://abcdefg.supabase.co',
    serviceRoleKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test',
    storageBucket: 'invictus-media-2026',
  });

  assert.equal(sanitizeStorageBucketName('INVALID/BUCKET!'), 'invictus-media');
  assert.equal(sanitizeStorageBucketName(undefined), 'invictus-media');
});

test('extractStoragePathFromPublicUrl extracts object keys safely and rejects traversal', () => {
  const publicUrl =
    'https://abcdefg.supabase.co/storage/v1/object/public/invictus-media/media/123e4567-e89b-12d3-a456-426614174000.png';
  assert.equal(
    extractStoragePathFromPublicUrl(publicUrl, 'invictus-media'),
    'media/123e4567-e89b-12d3-a456-426614174000.png',
  );
  assert.equal(
    extractStoragePathFromPublicUrl(publicUrl, 'other-bucket'),
    null,
  );
  assert.equal(
    extractStoragePathFromPublicUrl('/api/uploads/test.png', 'invictus-media'),
    null,
  );
  assert.equal(
    extractStoragePathFromPublicUrl(
      'https://abcdefg.supabase.co/storage/v1/object/public/invictus-media/../secret.png',
      'invictus-media',
    ),
    null,
  );
});

test('bidirectional relational mappers preserve official Invictus 2.0 domain entities losslessly', () => {
  const settingsRow = toEditionSettingsRow(
    INITIAL_SETTINGS,
    CONFIRMED_SCORING_CONFIG,
    OFFICIAL_CHANGELOG,
  );
  const restoredSettings = fromEditionSettingsRow(settingsRow);
  assert.deepEqual(restoredSettings.settings, INITIAL_SETTINGS);
  assert.deepEqual(restoredSettings.scoringConfig, CONFIRMED_SCORING_CONFIG);
  assert.deepEqual(restoredSettings.changelog, OFFICIAL_CHANGELOG);

  assert.deepEqual(fromHouseRow(toHouseRow(OFFICIAL_HOUSES[0], 0)), OFFICIAL_HOUSES[0]);
  assert.deepEqual(fromVenueRow(toVenueRow(OFFICIAL_VENUES[0], 0)), OFFICIAL_VENUES[0]);
  assert.deepEqual(
    fromScheduleDayRow(toScheduleDayRow(OFFICIAL_SCHEDULE[0], 0)),
    OFFICIAL_SCHEDULE[0],
  );
  assert.deepEqual(
    fromSportEventRow(toSportEventRow(OFFICIAL_EVENTS[0], 0)),
    OFFICIAL_EVENTS[0],
  );
  assert.deepEqual(
    fromBracketFixtureRow(toBracketFixtureRow(OFFICIAL_FIXTURES[0])),
    OFFICIAL_FIXTURES[0],
  );
  assert.deepEqual(
    fromAthleteEntryRow(toAthleteEntryRow(DEMO_ENTRIES[0])),
    DEMO_ENTRIES[0],
  );
  assert.deepEqual(
    fromEventResultRow(toEventResultRow(DEMO_RESULTS[0])),
    DEMO_RESULTS[0],
  );
  assert.deepEqual(
    fromAnnouncementRow(toAnnouncementRow(INITIAL_ANNOUNCEMENTS[0])),
    INITIAL_ANNOUNCEMENTS[0],
  );
  assert.deepEqual(
    fromMediaStoryRow(toMediaStoryRow(INITIAL_MEDIA_STORIES[0], 'media/demo.jpg')),
    INITIAL_MEDIA_STORIES[0],
  );
  const sampleArchive = {
    id: 'ARCH-2025',
    editionName: 'Invictus 1.0',
    year: 2025,
    championHouse: 'PATRIOT',
    runnerUpHouse: 'ROZARIO',
    highlights: 'Inaugural edition highlights.',
    verified: true,
    isDemo: false,
    status: 'published' as const,
  };
  assert.deepEqual(
    fromArchiveEditionRow(toArchiveEditionRow(sampleArchive)),
    sampleArchive,
  );
  assert.deepEqual(
    fromCommunityMessageRow(toCommunityMessageRow(INITIAL_COMMUNITY_MESSAGES[0])),
    INITIAL_COMMUNITY_MESSAGES[0],
  );

  const sampleAudit = {
    id: 'AUD-1',
    timestamp: '2026-12-01T10:00:00Z',
    actorRole: 'admin' as const,
    actorName: 'Chief Administrator',
    action: 'RESULT_PUBLISHED',
    entityType: 'result' as const,
    entityId: 'RES-1',
    summary: 'Published 100m result',
    reason: 'Verified photo finish',
    previousValue: { approved: false },
    newValue: { approved: true },
  };
  assert.deepEqual(fromAuditLogRow(toAuditLogRow(sampleAudit)), sampleAudit);

  const creds = {
    admin: { salt: 's1', hash: 'h1', updatedAt: '2026-12-01T00:00:00Z' },
    organiser: { salt: 's2', hash: 'h2', updatedAt: '2026-12-01T00:00:00Z' },
    judge: { salt: 's3', hash: 'h3', updatedAt: '2026-12-01T00:00:00Z' },
  };
  assert.deepEqual(fromStaffCredentialRows(toStaffCredentialRows(creds)), creds);
  assert.deepEqual(
    fromProfileRow(toProfileRow(DEFAULT_STAFF_PROFILES[2])),
    DEFAULT_STAFF_PROFILES[2],
  );
});
