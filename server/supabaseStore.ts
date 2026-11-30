import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Announcement,
  ArchiveEditionRecord,
  AthleteEntry,
  AuditLogEntry,
  BracketFixture,
  CommunityMessage,
  EditionSettings,
  EventResult,
  MediaStory,
  ScoringSchemeConfig,
  SportEvent,
  StaffProfile,
  StaffRole,
} from '../src/domain/types';
import type { RoleCredentialMap } from './auth';
import {
  extractStoragePathFromPublicUrl,
  type SupabaseEnvConfig,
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
  SETTINGS_SINGLETON_ID,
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
  type AnnouncementRow,
  type ArchiveEditionRow,
  type AthleteEntryRow,
  type AuditLogRow,
  type BracketFixtureRow,
  type CommunityMessageRow,
  type EditionSettingsRow,
  type EventResultRow,
  type HouseRow,
  type MediaStoryRow,
  type ProfileRow,
  type ScheduleDayRow,
  type SportEventRow,
  type StaffRoleCredentialRow,
  type VenueRow,
} from './supabaseMappers';
import type {
  AppDataStore,
  AuditLogInput,
  PersistentDatabase,
  TransitionResultInput,
  TransitionResultOutcome,
} from './store';
import { cloneOfficialSeed } from './store';

export class SupabaseSchemaNotInitializedError extends Error {
  public readonly operation: string;

  constructor(operation: string) {
    super(
      `Supabase schema pending setup during "${operation}". Apply supabase/schema.sql in Supabase SQL Editor to activate PostgreSQL persistence.`,
    );
    this.name = 'SupabaseSchemaNotInitializedError';
    this.operation = operation;
  }
}

function handleDbError(operation: string, error: { message?: string; code?: string }): never {
  if (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    error.message?.includes('Could not find the table')
  ) {
    throw new SupabaseSchemaNotInitializedError(operation);
  }
  console.error(`[Supabase] ${operation} failed:`, error);
  throw new Error('Database operation failed. Please try again shortly.');
}

export class SupabaseDataStore implements AppDataStore {
  private readonly client: SupabaseClient;
  private readonly config: SupabaseEnvConfig;
  private seedPromise: Promise<void> | null = null;
  private seeded = false;

  constructor(client: SupabaseClient, config: SupabaseEnvConfig) {
    this.client = client;
    this.config = config;
  }

  private async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    if (!this.seedPromise) {
      this.seedPromise = this.initializeSeedIfEmpty()
        .then(() => {
          this.seeded = true;
        })
        .catch((err) => {
          this.seedPromise = null;
          throw err;
        });
    }
    await this.seedPromise;
  }

  private async initializeSeedIfEmpty(): Promise<void> {
    const { data, error } = await this.client
      .from('edition_settings')
      .select('id')
      .eq('id', SETTINGS_SINGLETON_ID)
      .maybeSingle();

    if (error) {
      handleDbError('check edition_settings', error);
    }

    if (data) {
      // Ensure profiles table is populated if upgrading from an earlier schema run
      const { data: existingProfiles, error: profilesCheckError } = await this.client
        .from('profiles')
        .select('role');
      if (profilesCheckError) {
        handleDbError('check profiles', profilesCheckError);
      }
      if (!existingProfiles || existingProfiles.length < 3) {
        const seed = cloneOfficialSeed();
        const upsertProfiles = await this.client
          .from('profiles')
          .upsert(seed.profiles.map(toProfileRow), { onConflict: 'role' });
        if (upsertProfiles.error) {
          handleDbError('seed profiles', upsertProfiles.error);
        }
      }
      return;
    }

    const seed = cloneOfficialSeed();
    await this.seedOperationalTables(seed);
  }

  private async seedOperationalTables(seed: PersistentDatabase): Promise<void> {
    // Insert parent/reference tables first to satisfy foreign keys
    const housesRes = await this.client
      .from('houses')
      .upsert(seed.houses.map((h, i) => toHouseRow(h, i)), { onConflict: 'id' });
    if (housesRes.error) handleDbError('seed houses', housesRes.error);

    const venuesRes = await this.client
      .from('venues')
      .upsert(seed.venues.map((v, i) => toVenueRow(v, i)), { onConflict: 'id' });
    if (venuesRes.error) handleDbError('seed venues', venuesRes.error);

    const scheduleRes = await this.client
      .from('schedule_days')
      .upsert(seed.schedule.map((d, i) => toScheduleDayRow(d, i)), {
        onConflict: 'id',
      });
    if (scheduleRes.error) handleDbError('seed schedule_days', scheduleRes.error);

    const eventsRes = await this.client
      .from('sport_events')
      .upsert(seed.events.map((e, i) => toSportEventRow(e, i)), {
        onConflict: 'event_id',
      });
    if (eventsRes.error) handleDbError('seed sport_events', eventsRes.error);

    const fixturesRes = await this.client
      .from('bracket_fixtures')
      .upsert(seed.fixtures.map(toBracketFixtureRow), {
        onConflict: 'match_id',
      });
    if (fixturesRes.error) handleDbError('seed bracket_fixtures', fixturesRes.error);

    if (seed.entries.length > 0) {
      const entriesRes = await this.client
        .from('athlete_entries')
        .upsert(seed.entries.map(toAthleteEntryRow), { onConflict: 'id' });
      if (entriesRes.error) handleDbError('seed athlete_entries', entriesRes.error);
    }

    if (seed.results.length > 0) {
      const resultsRes = await this.client
        .from('event_results')
        .upsert(seed.results.map(toEventResultRow), {
          onConflict: 'result_id',
        });
      if (resultsRes.error) handleDbError('seed event_results', resultsRes.error);
    }

    if (seed.announcements.length > 0) {
      const annRes = await this.client
        .from('announcements')
        .upsert(seed.announcements.map(toAnnouncementRow), { onConflict: 'id' });
      if (annRes.error) handleDbError('seed announcements', annRes.error);
    }

    if (seed.mediaStories.length > 0) {
      const mediaRes = await this.client
        .from('media_stories')
        .upsert(
          seed.mediaStories.map((m) => toMediaStoryRow(m, null)),
          { onConflict: 'id' },
        );
      if (mediaRes.error) handleDbError('seed media_stories', mediaRes.error);
    }

    if (seed.archiveEditions.length > 0) {
      const archiveRes = await this.client
        .from('archive_editions')
        .upsert(seed.archiveEditions.map(toArchiveEditionRow), {
          onConflict: 'id',
        });
      if (archiveRes.error) handleDbError('seed archive_editions', archiveRes.error);
    }

    if (seed.communityMessages.length > 0) {
      const commRes = await this.client
        .from('community_messages')
        .upsert(seed.communityMessages.map(toCommunityMessageRow), {
          onConflict: 'id',
        });
      if (commRes.error) handleDbError('seed community_messages', commRes.error);
    }

    if (seed.auditLog.length > 0) {
      const auditRes = await this.client
        .from('audit_logs')
        .upsert(seed.auditLog.map(toAuditLogRow), { onConflict: 'id' });
      if (auditRes.error) handleDbError('seed audit_logs', auditRes.error);
    }

    if (seed.profiles.length > 0) {
      const profilesRes = await this.client
        .from('profiles')
        .upsert(seed.profiles.map(toProfileRow), { onConflict: 'role' });
      if (profilesRes.error) handleDbError('seed profiles', profilesRes.error);
    }

    const settingsRes = await this.client
      .from('edition_settings')
      .upsert(
        toEditionSettingsRow(seed.settings, seed.scoringConfig, seed.changelog),
        { onConflict: 'id' },
      );
    if (settingsRes.error) handleDbError('seed edition_settings', settingsRes.error);
  }

  private async touchFreshness(): Promise<string> {
    const now = new Date().toISOString();
    const { error } = await this.client
      .from('edition_settings')
      .update({ data_freshness_at: now })
      .eq('id', SETTINGS_SINGLETON_ID);
    if (error) {
      console.error('[Supabase] touchFreshness warning:', error);
    }
    return now;
  }

  public async getState(): Promise<PersistentDatabase> {
    await this.ensureSeeded();

    const [
      settingsRes,
      housesRes,
      venuesRes,
      scheduleRes,
      eventsRes,
      fixturesRes,
      entriesRes,
      resultsRes,
      announcementsRes,
      mediaRes,
      archiveRes,
      communityRes,
      auditRes,
      credentialsRes,
      profilesRes,
    ] = await Promise.all([
      this.client
        .from('edition_settings')
        .select('*')
        .eq('id', SETTINGS_SINGLETON_ID)
        .single(),
      this.client.from('houses').select('*').order('sort_order', { ascending: true }),
      this.client.from('venues').select('*').order('sort_order', { ascending: true }),
      this.client
        .from('schedule_days')
        .select('*')
        .order('sort_order', { ascending: true }),
      this.client
        .from('sport_events')
        .select('*')
        .order('sort_order', { ascending: true }),
      this.client
        .from('bracket_fixtures')
        .select('*')
        .order('display_order', { ascending: true }),
      this.client
        .from('athlete_entries')
        .select('*')
        .order('created_at', { ascending: false }),
      this.client
        .from('event_results')
        .select('*')
        .order('created_at', { ascending: false }),
      this.client
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false }),
      this.client
        .from('media_stories')
        .select('*')
        .order('created_at', { ascending: false }),
      this.client
        .from('archive_editions')
        .select('*')
        .order('year', { ascending: false }),
      this.client
        .from('community_messages')
        .select('*')
        .order('created_at', { ascending: false }),
      this.client
        .from('audit_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(500),
      this.client.from('staff_role_credentials').select('*'),
      this.client.from('profiles').select('*'),
    ]);

    if (settingsRes.error) handleDbError('load edition_settings', settingsRes.error);
    if (housesRes.error) handleDbError('load houses', housesRes.error);
    if (venuesRes.error) handleDbError('load venues', venuesRes.error);
    if (scheduleRes.error) handleDbError('load schedule_days', scheduleRes.error);
    if (eventsRes.error) handleDbError('load sport_events', eventsRes.error);
    if (fixturesRes.error) handleDbError('load bracket_fixtures', fixturesRes.error);
    if (entriesRes.error) handleDbError('load athlete_entries', entriesRes.error);
    if (resultsRes.error) handleDbError('load event_results', resultsRes.error);
    if (announcementsRes.error) handleDbError('load announcements', announcementsRes.error);
    if (mediaRes.error) handleDbError('load media_stories', mediaRes.error);
    if (archiveRes.error) handleDbError('load archive_editions', archiveRes.error);
    if (communityRes.error) handleDbError('load community_messages', communityRes.error);
    if (auditRes.error) handleDbError('load audit_logs', auditRes.error);
    if (credentialsRes.error) handleDbError('load staff_role_credentials', credentialsRes.error);
    if (profilesRes.error) handleDbError('load profiles', profilesRes.error);

    const parsedSettings = fromEditionSettingsRow(
      settingsRes.data as EditionSettingsRow,
    );

    return {
      settings: parsedSettings.settings,
      scoringConfig: parsedSettings.scoringConfig,
      changelog: parsedSettings.changelog,
      houses: (housesRes.data as HouseRow[]).map(fromHouseRow),
      venues: (venuesRes.data as VenueRow[]).map(fromVenueRow),
      schedule: (scheduleRes.data as ScheduleDayRow[]).map(fromScheduleDayRow),
      events: (eventsRes.data as SportEventRow[]).map(fromSportEventRow),
      fixtures: (fixturesRes.data as BracketFixtureRow[]).map(fromBracketFixtureRow),
      entries: (entriesRes.data as AthleteEntryRow[]).map(fromAthleteEntryRow),
      results: (resultsRes.data as EventResultRow[]).map(fromEventResultRow),
      announcements: (announcementsRes.data as AnnouncementRow[]).map(
        fromAnnouncementRow,
      ),
      mediaStories: (mediaRes.data as MediaStoryRow[]).map(fromMediaStoryRow),
      archiveEditions: (archiveRes.data as ArchiveEditionRow[]).map(
        fromArchiveEditionRow,
      ),
      communityMessages: (communityRes.data as CommunityMessageRow[]).map(
        fromCommunityMessageRow,
      ),
      auditLog: (auditRes.data as AuditLogRow[]).map(fromAuditLogRow),
      roleCredentials: fromStaffCredentialRows(
        credentialsRes.data as StaffRoleCredentialRow[],
      ),
      profiles: (profilesRes.data as ProfileRow[]).map(fromProfileRow),
    };
  }

  public async getProfiles(): Promise<StaffProfile[]> {
    await this.ensureSeeded();
    const { data, error } = await this.client.from('profiles').select('*');
    if (error) handleDbError('fetch profiles', error);
    return (data as ProfileRow[]).map(fromProfileRow);
  }

  public async getProfileByRole(role: StaffRole): Promise<StaffProfile | null> {
    await this.ensureSeeded();
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('role', role)
      .maybeSingle();
    if (error) handleDbError('fetch profile by role', error);
    return data ? fromProfileRow(data as ProfileRow) : null;
  }

  public async updateProfileAssignments(
    role: StaffRole,
    assignedEventIds: string[],
  ): Promise<StaffProfile> {
    await this.ensureSeeded();
    const now = new Date().toISOString();
    const { data, error } = await this.client
      .from('profiles')
      .update({
        assigned_event_ids: Array.from(new Set(assignedEventIds)),
        updated_at: now,
      })
      .eq('role', role)
      .select('*')
      .single();
    if (error) handleDbError('update profile assignments', error);
    await this.touchFreshness();
    return fromProfileRow(data as ProfileRow);
  }

  public async getRoleCredentials(): Promise<RoleCredentialMap> {
    await this.ensureSeeded();
    const { data, error } = await this.client
      .from('staff_role_credentials')
      .select('*');
    if (error) handleDbError('fetch staff_role_credentials', error);
    return fromStaffCredentialRows(data as StaffRoleCredentialRow[]);
  }

  public async upsertRoleCredentials(
    credentials: RoleCredentialMap,
  ): Promise<RoleCredentialMap> {
    await this.ensureSeeded();
    const rows = toStaffCredentialRows(credentials);
    if (rows.length > 0) {
      const { error } = await this.client
        .from('staff_role_credentials')
        .upsert(rows, { onConflict: 'role' });
      if (error) handleDbError('upsert staff_role_credentials', error);
      await this.touchFreshness();
    }
    return this.getRoleCredentials();
  }

  public async createCommunityMessage(record: CommunityMessage): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('community_messages')
      .insert(toCommunityMessageRow(record));
    if (error) handleDbError('insert community_messages', error);
    await this.touchFreshness();
  }

  public async updateCommunityMessage(record: CommunityMessage): Promise<void> {
    await this.ensureSeeded();
    const row = toCommunityMessageRow(record);
    const { error } = await this.client
      .from('community_messages')
      .update({
        status: row.status,
        moderated_by: row.moderated_by,
        moderated_at: row.moderated_at,
      })
      .eq('id', record.id);
    if (error) handleDbError('update community_messages', error);
    await this.touchFreshness();
  }

  public async createResult(result: EventResult): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('event_results')
      .insert(toEventResultRow(result));
    if (error) handleDbError('insert event_results', error);
    await this.touchFreshness();
  }

  public async updateResult(result: EventResult): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('event_results')
      .upsert(toEventResultRow(result), { onConflict: 'result_id' });
    if (error) handleDbError('update event_results', error);
    await this.touchFreshness();
  }

  public async transitionResult(
    input: TransitionResultInput,
  ): Promise<TransitionResultOutcome> {
    await this.ensureSeeded();
    const { data: beforeRow } = await this.client
      .from('event_results')
      .select('workflow_status')
      .eq('result_id', input.resultId)
      .maybeSingle();

    const { data, error } = await this.client.rpc('transition_result', {
      p_result_id: input.resultId,
      p_actor_role: input.actorRole,
      p_actor_name: input.actorName,
      p_target_status: input.targetStatus,
      p_reason: input.reason ?? null,
    });

    if (error) {
      const code = (error as { code?: string }).code;
      const msg = error.message || 'Transition rejected by database policy.';
      if (code === '42501') {
        return { ok: false, statusCode: 403, error: msg };
      }
      if (code === 'P0002') {
        return { ok: false, statusCode: 404, error: msg };
      }
      if (code === '22023') {
        return { ok: false, statusCode: 400, error: msg };
      }
      handleDbError('rpc transition_result', error);
    }

    const updated = fromEventResultRow(data as EventResultRow);
    return {
      ok: true,
      result: updated,
      previousStatus:
        (beforeRow as { workflow_status?: EventResult['workflow_status'] } | null)
          ?.workflow_status ?? 'draft',
    };
  }

  public async replaceBracketPlacementResults(
    sport: 'football' | 'cricket',
    eventId: string,
    results: EventResult[],
  ): Promise<void> {
    await this.ensureSeeded();
    const prefix = `BRACKET-${sport.toUpperCase()}-`;
    const delRes = await this.client
      .from('event_results')
      .delete()
      .like('result_id', `${prefix}%`);
    if (delRes.error) handleDbError('delete prior bracket results', delRes.error);

    if (results.length > 0) {
      const insRes = await this.client
        .from('event_results')
        .upsert(results.map(toEventResultRow), { onConflict: 'result_id' });
      if (insRes.error) handleDbError('insert bracket results', insRes.error);
    }

    const evRes = await this.client
      .from('sport_events')
      .update({ status: 'completed' })
      .eq('event_id', eventId);
    if (evRes.error) handleDbError('mark bracket event completed', evRes.error);

    await this.touchFreshness();
  }

  public async updateFixture(fixture: BracketFixture): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('bracket_fixtures')
      .upsert(toBracketFixtureRow(fixture), { onConflict: 'match_id' });
    if (error) handleDbError('update bracket_fixtures', error);
    await this.touchFreshness();
  }

  public async updateEvent(event: SportEvent): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('sport_events')
      .update({
        status: event.status,
        start_time: event.startTime,
        venue_id: event.venueId,
        date: event.date,
        updated_at: event.updatedAt ?? new Date().toISOString(),
      })
      .eq('event_id', event.event_id);
    if (error) handleDbError('update sport_events', error);
    await this.touchFreshness();
  }

  public async createEntry(entry: AthleteEntry): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('athlete_entries')
      .insert(toAthleteEntryRow(entry));
    if (error) handleDbError('insert athlete_entries', error);
    await this.touchFreshness();
  }

  public async deleteEntry(entryId: string): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('athlete_entries')
      .delete()
      .eq('id', entryId);
    if (error) handleDbError('delete athlete_entries', error);
    await this.touchFreshness();
  }

  public async createAnnouncement(announcement: Announcement): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('announcements')
      .insert(toAnnouncementRow(announcement));
    if (error) handleDbError('insert announcements', error);
    await this.touchFreshness();
  }

  public async updateAnnouncement(announcement: Announcement): Promise<void> {
    await this.ensureSeeded();
    const row = toAnnouncementRow(announcement);
    const { error } = await this.client
      .from('announcements')
      .update({
        status: row.status,
        revision: row.revision,
        published_at: row.published_at,
      })
      .eq('id', announcement.id);
    if (error) handleDbError('update announcements', error);
    await this.touchFreshness();
  }

  public async uploadMediaImage(
    buffer: Buffer,
    extension: 'jpg' | 'png' | 'webp',
    mimeType: string,
  ): Promise<{ imageUrl: string; storagePath: string | null }> {
    const storagePath = `media/${crypto.randomUUID()}.${extension}`;
    const bucket = this.config.storageBucket;

    const { error } = await this.client.storage
      .from(bucket)
      .upload(storagePath, buffer, {
        contentType: mimeType,
        cacheControl: '86400',
        upsert: false,
      });

    if (error) {
      console.error('[Supabase Storage] upload failed:', error);
      throw new Error(
        `Unable to upload media to Supabase Storage bucket "${bucket}". Ensure the bucket exists by running supabase/schema.sql.`,
      );
    }

    const { data } = this.client.storage.from(bucket).getPublicUrl(storagePath);
    return {
      imageUrl: data.publicUrl,
      storagePath,
    };
  }

  public async deleteMediaImage(
    imageUrl: string | null,
    storagePath?: string | null,
  ): Promise<void> {
    const bucket = this.config.storageBucket;
    const resolvedPath =
      storagePath || extractStoragePathFromPublicUrl(imageUrl, bucket);
    if (!resolvedPath) return;

    const { error } = await this.client.storage
      .from(bucket)
      .remove([resolvedPath]);
    if (error) {
      console.error('[Supabase Storage] remove warning:', error);
    }
  }

  public async createMediaStory(
    record: MediaStory,
    storagePath: string | null = null,
  ): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('media_stories')
      .insert(toMediaStoryRow(record, storagePath));
    if (error) handleDbError('insert media_stories', error);
    await this.touchFreshness();
  }

  public async updateMediaStory(record: MediaStory): Promise<void> {
    await this.ensureSeeded();
    const row = toMediaStoryRow(record);
    const { error } = await this.client
      .from('media_stories')
      .update({
        consent_verified: row.consent_verified,
        status: row.status,
        published_at: row.published_at,
      })
      .eq('id', record.id);
    if (error) handleDbError('update media_stories', error);
    await this.touchFreshness();
  }

  public async deleteMediaStory(id: string): Promise<void> {
    await this.ensureSeeded();
    const { data: existing } = await this.client
      .from('media_stories')
      .select('image_url, storage_path')
      .eq('id', id)
      .maybeSingle();

    if (existing) {
      await this.deleteMediaImage(
        (existing as { image_url: string | null }).image_url,
        (existing as { storage_path: string | null }).storage_path,
      );
    }

    const { error } = await this.client
      .from('media_stories')
      .delete()
      .eq('id', id);
    if (error) handleDbError('delete media_stories', error);
    await this.touchFreshness();
  }

  public async createArchiveEdition(
    record: ArchiveEditionRecord,
  ): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('archive_editions')
      .insert(toArchiveEditionRow(record));
    if (error) handleDbError('insert archive_editions', error);
    await this.touchFreshness();
  }

  public async updateArchiveEdition(
    record: ArchiveEditionRecord,
  ): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('archive_editions')
      .update({ status: record.status })
      .eq('id', record.id);
    if (error) handleDbError('update archive_editions', error);
    await this.touchFreshness();
  }

  public async deleteArchiveEdition(id: string): Promise<void> {
    await this.ensureSeeded();
    const { error } = await this.client
      .from('archive_editions')
      .delete()
      .eq('id', id);
    if (error) handleDbError('delete archive_editions', error);
    await this.touchFreshness();
  }

  public async updateSettings(settings: EditionSettings): Promise<EditionSettings> {
    await this.ensureSeeded();
    const freshness = new Date().toISOString();
    const { error } = await this.client
      .from('edition_settings')
      .update({
        standings_finalised: settings.standingsFinalised,
        college_name: settings.collegeName,
        event_theme: settings.eventTheme,
        event_motto: settings.eventMotto,
        data_freshness_at: freshness,
      })
      .eq('id', SETTINGS_SINGLETON_ID);
    if (error) handleDbError('update edition_settings', error);
    return { ...settings, dataFreshnessAt: freshness };
  }

  public async updateScoringSchemeStatus(
    status: ScoringSchemeConfig['status'],
  ): Promise<ScoringSchemeConfig> {
    await this.ensureSeeded();
    const state = await this.getState();
    const nextConfig: ScoringSchemeConfig = {
      ...state.scoringConfig,
      status,
    };
    const { error } = await this.client
      .from('edition_settings')
      .update({
        scoring_config: nextConfig,
        data_freshness_at: new Date().toISOString(),
      })
      .eq('id', SETTINGS_SINGLETON_ID);
    if (error) handleDbError('update scoring_config status', error);
    return nextConfig;
  }

  public async appendAudit(entry: AuditLogInput): Promise<AuditLogEntry> {
    await this.ensureSeeded();
    const record: AuditLogEntry = {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const { error } = await this.client
      .from('audit_logs')
      .insert(toAuditLogRow(record));
    if (error) handleDbError('insert audit_logs', error);
    return record;
  }

  public async resetKeepCredentials(
    actorName: string,
  ): Promise<PersistentDatabase> {
    await this.ensureSeeded();

    // Clear child tables first, preserving staff_role_credentials
    const deleteTables: Array<{ table: string; pk: string }> = [
      { table: 'event_results', pk: 'result_id' },
      { table: 'athlete_entries', pk: 'id' },
      { table: 'bracket_fixtures', pk: 'match_id' },
      { table: 'announcements', pk: 'id' },
      { table: 'media_stories', pk: 'id' },
      { table: 'archive_editions', pk: 'id' },
      { table: 'community_messages', pk: 'id' },
      { table: 'audit_logs', pk: 'id' },
      { table: 'schedule_days', pk: 'id' },
      { table: 'sport_events', pk: 'event_id' },
      { table: 'venues', pk: 'id' },
      { table: 'houses', pk: 'id' },
      { table: 'edition_settings', pk: 'id' },
    ];

    for (const { table, pk } of deleteTables) {
      const { error } = await this.client.from(table).delete().not(pk, 'is', null);
      if (error) handleDbError(`reset delete ${table}`, error);
    }

    const freshSeed = cloneOfficialSeed();
    await this.seedOperationalTables(freshSeed);
    await this.appendAudit({
      actorRole: 'admin',
      actorName,
      action: 'RESET_TO_OFFICIAL_SEED',
      entityType: 'settings',
      entityId: SETTINGS_SINGLETON_ID,
      summary:
        'Reset event operational records in Supabase to pristine Official Resource Kit seed.',
    });

    return this.getState();
  }

  public async purgeDemoData(actorName: string): Promise<{
    removedEntries: number;
    removedResults: number;
    removedAnnouncements: number;
    removedMedia: number;
    removedArchive: number;
  }> {
    await this.ensureSeeded();

    const del = async (table: string): Promise<number> => {
      const { data, error } = await this.client
        .from(table)
        .delete()
        .eq('is_demo', true)
        .select('*');
      if (error) handleDbError(`purge demo ${table}`, error);
      return Array.isArray(data) ? data.length : 0;
    };

    const removedResults = await del('event_results');
    const removedEntries = await del('athlete_entries');
    const removedAnnouncements = await del('announcements');
    const removedMedia = await del('media_stories');
    const removedArchive = await del('archive_editions');

    await this.appendAudit({
      actorRole: 'admin',
      actorName,
      action: 'PURGE_DEMO_DATA',
      entityType: 'settings',
      entityId: 'demo-data',
      summary: `Purged all DEMO records in Supabase (${removedEntries} demo entries, ${removedResults} demo results, ${removedAnnouncements} demo notices). Official records preserved.`,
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
    await this.purgeDemoData(actorName);
    const seed = cloneOfficialSeed();
    const demoEntries = seed.entries.filter((e) => e.isDemo);
    const demoResults = seed.results.filter((r) => r.isDemo);
    const demoAnnouncements = seed.announcements.filter((a) => a.isDemo);

    for (const entry of demoEntries) {
      await this.createEntry(entry);
    }
    for (const res of demoResults) {
      await this.createResult(res);
    }
    for (const ann of demoAnnouncements) {
      await this.createAnnouncement(ann);
    }

    await this.appendAudit({
      actorRole: 'admin',
      actorName,
      action: 'RESET_DEMO_DATA',
      entityType: 'settings',
      entityId: 'demo-data',
      summary: `Restored fresh DEMO dataset in Supabase (${demoEntries.length} demo athletes, ${demoResults.length} demo results). Official records preserved.`,
    });

    return {
      demoEntries: demoEntries.length,
      demoResults: demoResults.length,
    };
  }
}
