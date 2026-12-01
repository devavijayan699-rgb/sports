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
  HouseId,
  MediaStory,
  ScheduleDay,
  ScoringSchemeConfig,
  SportEvent,
  StaffProfile,
  StaffRole,
  Venue,
  WorkflowStatus,
} from '../src/domain/types';
import type { RoleCredentialMap, StoredCredentialHash } from './auth';

function normalizeWorkflowStatus(status: string): WorkflowStatus {
  if (status === 'verified') return 'approved';
  if (status === 'rejected') return 'returned';
  if (
    status === 'draft' ||
    status === 'submitted' ||
    status === 'approved' ||
    status === 'published' ||
    status === 'returned' ||
    status === 'unpublished'
  ) {
    return status;
  }
  return 'draft';
}

export const SETTINGS_SINGLETON_ID = 'invictus-2.0';

export interface EditionSettingsRow {
  id: string;
  event_title: string;
  display_title: string;
  edition_year: number;
  college_name: string | null;
  event_theme: string | null;
  event_motto: string | null;
  standings_finalised: boolean;
  show_demo_banner: boolean;
  version: string;
  last_updated: string;
  data_freshness_at: string;
  time_zone: string;
  developer_website_deadline: string;
  website_demonstration_date: string;
  closing_ceremony_date: string;
  closing_ceremony_venue_id: string;
  event_start_at: string | null;
  event_end_at: string | null;
  scoring_config: ScoringSchemeConfig;
  changelog: ChangelogRelease[];
}

export interface HouseRow {
  id: HouseId;
  code: House['code'];
  group_label: string;
  name: House['name'];
  colour_name: string;
  brand_hex: string;
  accent_text_hex: string;
  surface_tint_hex: string;
  logo_asset: string;
  motto: string | null;
  sort_order: number;
}

export interface VenueRow {
  id: string;
  name: string;
  also_known_as: string[];
  city: string;
  district: string;
  state: string;
  country: string;
  address_for_directions: string;
  venue_status: string;
  source_note: string;
  facilities: string[];
  accessibility_notes: string;
  sort_order: number;
}

export interface ScheduleDayRow {
  id: string;
  date: string;
  label: string;
  events: string[];
  venue_id: string | null;
  venue_status: string;
  start_time: string | null;
  end_time: string | null;
  sort_order: number;
}

export interface SportEventRow {
  event_id: string;
  event_name: string;
  display_name: string | null;
  gender_group: SportEvent['gender_group'];
  category: SportEvent['category'];
  subcategory: string;
  competition_format: string;
  scoring_category: SportEvent['scoring_category'];
  scored: boolean;
  status: SportEvent['status'];
  date: string;
  venue_id: string | null;
  start_time: string | null;
  min_participants: number | null;
  max_participants: number | null;
  team_roster_min: number | null;
  team_roster_max: number | null;
  max_substitutes_per_gender: number | null;
  source_note: string | null;
  limit_scope: string | null;
  format_clarification_needed: string | null;
  distance_metres: number | null;
  publication_status: string;
  updated_at?: string | null;
  sort_order: number;
}

export interface BracketFixtureRow {
  match_id: string;
  sport: BracketFixture['sport'];
  event_id: string;
  round: BracketFixture['round'];
  display_order: number;
  home_source: string;
  away_source: string;
  scheduled_date: string | null;
  scheduled_time: string | null;
  venue: string | null;
  status: BracketFixture['status'];
  winner_house_id: HouseId | null;
  home_score: string | null;
  away_score: string | null;
  approved: boolean;
  notes: string | null;
  updated_at?: string | null;
}

export interface AthleteEntryRow {
  id: string;
  display_name: string;
  house_id: HouseId;
  gender_category: AthleteEntry['genderCategory'];
  event_ids: string[];
  squad_role: string | null;
  eligibility_flag: string | null;
  photo_consent: boolean;
  photo_url: string | null;
  is_demo: boolean;
  approved: boolean;
}

export interface EventResultRow {
  result_id: string;
  event_id: string;
  house_id: HouseId;
  participant_id: string | null;
  competitor_or_team: string;
  position: number | null;
  performance: string;
  result_type: EventResult['result_type'];
  result_status: EventResult['result_status'];
  workflow_status: EventResult['workflow_status'];
  approved: boolean;
  scoring_eligible: boolean;
  medal_award: EventResult['medal_award'];
  revision: number;
  approved_at: string | null;
  approved_by: string | null;
  notes: string | null;
  rejection_reason: string | null;
  is_demo: boolean;
  review_history: EventResult['reviewHistory'];
}

export interface AnnouncementRow {
  id: string;
  headline: string;
  body: string;
  category: Announcement['category'];
  status: Announcement['status'];
  is_demo: boolean;
  published_at: string | null;
  revision: number;
  author_role: StaffRole;
}

export interface MediaStoryRow {
  id: string;
  title: string;
  caption: string;
  collection: MediaStory['collection'];
  edition_year: number;
  edition_label: string;
  category: MediaStory['category'];
  house_id: HouseId | null;
  image_url: string | null;
  storage_path: string | null;
  credit: string | null;
  consent_verified: boolean;
  status: MediaStory['status'];
  is_demo: boolean;
  published_at: string | null;
  uploaded_by_role: StaffRole | null;
  uploaded_at: string | null;
}

export interface ArchiveEditionRow {
  id: string;
  edition_name: string;
  year: number;
  champion_house: string;
  runner_up_house: string | null;
  highlights: string;
  verified: boolean;
  is_demo: boolean;
  status: ArchiveEditionRecord['status'];
}

export interface CommunityMessageRow {
  id: string;
  author_name: string;
  house_id: HouseId | null;
  message: string;
  status: CommunityMessage['status'];
  created_at: string;
  moderated_by: string | null;
  moderated_at: string | null;
}

export interface AuditLogRow {
  id: string;
  timestamp: string;
  actor_role: StaffRole;
  actor_name: string;
  action: string;
  entity_type: AuditLogEntry['entityType'];
  entity_id: string;
  summary: string;
  reason: string | null;
  previous_value: unknown;
  new_value: unknown;
}

export interface StaffRoleCredentialRow {
  role: StaffRole;
  salt: string;
  hash: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string;
  role: StaffRole;
  display_name: string;
  assigned_event_ids: string[];
  active: boolean;
  updated_at: string;
}

export function toEditionSettingsRow(
  settings: EditionSettings,
  scoringConfig: ScoringSchemeConfig,
  changelog: ChangelogRelease[],
): EditionSettingsRow {
  return {
    id: SETTINGS_SINGLETON_ID,
    event_title: settings.eventTitle,
    display_title: settings.displayTitle,
    edition_year: settings.editionYear,
    college_name: settings.collegeName,
    event_theme: settings.eventTheme,
    event_motto: settings.eventMotto,
    standings_finalised: settings.standingsFinalised,
    show_demo_banner: settings.showDemoBanner,
    version: settings.version,
    last_updated: settings.lastUpdated,
    data_freshness_at: settings.dataFreshnessAt,
    time_zone: settings.timeZone,
    developer_website_deadline: settings.developerWebsiteDeadline,
    website_demonstration_date: settings.websiteDemonstrationDate,
    closing_ceremony_date: settings.closingCeremonyDate,
    closing_ceremony_venue_id: settings.closingCeremonyVenueId,
    event_start_at: settings.eventStartAt ?? null,
    event_end_at: settings.eventEndAt ?? null,
    scoring_config: scoringConfig,
    changelog,
  };
}

export function fromEditionSettingsRow(row: EditionSettingsRow): {
  settings: EditionSettings;
  scoringConfig: ScoringSchemeConfig;
  changelog: ChangelogRelease[];
} {
  return {
    settings: {
      eventTitle: row.event_title,
      displayTitle: row.display_title,
      editionYear: row.edition_year,
      collegeName: row.college_name,
      eventTheme: row.event_theme,
      eventMotto: row.event_motto,
      standingsFinalised: row.standings_finalised,
      showDemoBanner: row.show_demo_banner,
      version: row.version,
      lastUpdated: row.last_updated,
      dataFreshnessAt: row.data_freshness_at,
      timeZone: row.time_zone,
      developerWebsiteDeadline: row.developer_website_deadline,
      websiteDemonstrationDate: row.website_demonstration_date,
      closingCeremonyDate: row.closing_ceremony_date,
      closingCeremonyVenueId: row.closing_ceremony_venue_id,
      ...(row.event_start_at ? { eventStartAt: row.event_start_at } : {}),
      ...(row.event_end_at ? { eventEndAt: row.event_end_at } : {}),
    },
    scoringConfig: row.scoring_config,
    changelog: Array.isArray(row.changelog) ? row.changelog : [],
  };
}

export function toHouseRow(house: House, sortOrder: number): HouseRow {
  return {
    id: house.id,
    code: house.code,
    group_label: house.group,
    name: house.name,
    colour_name: house.colourName,
    brand_hex: house.brandHex,
    accent_text_hex: house.accentTextHex,
    surface_tint_hex: house.surfaceTintHex,
    logo_asset: house.logoAsset,
    motto: house.motto ?? null,
    sort_order: sortOrder,
  };
}

export function fromHouseRow(row: HouseRow): House {
  return {
    id: row.id,
    code: row.code,
    group: row.group_label,
    name: row.name,
    colourName: row.colour_name,
    brandHex: row.brand_hex,
    accentTextHex: row.accent_text_hex,
    surfaceTintHex: row.surface_tint_hex,
    logoAsset: row.logo_asset,
    motto: row.motto,
  };
}

export function toVenueRow(venue: Venue, sortOrder: number): VenueRow {
  return {
    id: venue.id,
    name: venue.name,
    also_known_as: venue.alsoKnownAs,
    city: venue.city,
    district: venue.district,
    state: venue.state,
    country: venue.country,
    address_for_directions: venue.addressForDirections,
    venue_status: venue.venueStatus,
    source_note: venue.sourceNote,
    facilities: venue.facilities,
    accessibility_notes: venue.accessibilityNotes,
    sort_order: sortOrder,
  };
}

export function fromVenueRow(row: VenueRow): Venue {
  return {
    id: row.id,
    name: row.name,
    alsoKnownAs: Array.isArray(row.also_known_as) ? row.also_known_as : [],
    city: row.city,
    district: row.district,
    state: row.state,
    country: row.country,
    addressForDirections: row.address_for_directions,
    venueStatus: row.venue_status,
    sourceNote: row.source_note,
    facilities: Array.isArray(row.facilities) ? row.facilities : [],
    accessibilityNotes: row.accessibility_notes,
  };
}

export function toScheduleDayRow(day: ScheduleDay, sortOrder: number): ScheduleDayRow {
  return {
    id: day.id,
    date: day.date,
    label: day.label,
    events: day.events,
    venue_id: day.venueId,
    venue_status: day.venueStatus,
    start_time: day.startTime,
    end_time: day.endTime,
    sort_order: sortOrder,
  };
}

export function fromScheduleDayRow(row: ScheduleDayRow): ScheduleDay {
  return {
    id: row.id,
    date: row.date,
    label: row.label,
    events: Array.isArray(row.events) ? row.events : [],
    venueId: row.venue_id,
    venueStatus: row.venue_status,
    startTime: row.start_time,
    endTime: row.end_time,
  };
}

export function toSportEventRow(event: SportEvent, sortOrder: number): SportEventRow {
  return {
    event_id: event.event_id,
    event_name: event.event_name,
    display_name: event.displayName ?? null,
    gender_group: event.gender_group,
    category: event.category,
    subcategory: event.subcategory,
    competition_format: event.competitionFormat,
    scoring_category: event.scoring_category,
    scored: event.scored,
    status: event.status,
    date: event.date,
    venue_id: event.venueId,
    start_time: event.startTime,
    min_participants: event.minParticipants,
    max_participants: event.maxParticipants,
    team_roster_min: event.teamRosterMin ?? null,
    team_roster_max: event.teamRosterMax ?? null,
    max_substitutes_per_gender: event.maxSubstitutesPerGender ?? null,
    source_note: event.sourceNote,
    limit_scope: event.limitScope ?? null,
    format_clarification_needed: event.formatClarificationNeeded ?? null,
    distance_metres: event.distanceMetres ?? null,
    publication_status: event.publicationStatus,
    updated_at: event.updatedAt ?? null,
    sort_order: sortOrder,
  };
}

export function fromSportEventRow(row: SportEventRow): SportEvent {
  return {
    event_id: row.event_id,
    event_name: row.event_name,
    ...(row.display_name !== null ? { displayName: row.display_name } : {}),
    gender_group: row.gender_group,
    category: row.category,
    subcategory: row.subcategory,
    competitionFormat: row.competition_format,
    scoring_category: row.scoring_category,
    scored: row.scored,
    status: row.status,
    date: row.date,
    venueId: row.venue_id,
    startTime: row.start_time,
    minParticipants: row.min_participants,
    maxParticipants: row.max_participants,
    ...(row.team_roster_min !== null
      ? { teamRosterMin: row.team_roster_min }
      : {}),
    ...(row.team_roster_max !== null
      ? { teamRosterMax: row.team_roster_max }
      : {}),
    ...(row.max_substitutes_per_gender !== null
      ? { maxSubstitutesPerGender: row.max_substitutes_per_gender }
      : {}),
    sourceNote: row.source_note,
    ...(row.limit_scope !== null ? { limitScope: row.limit_scope } : {}),
    ...(row.format_clarification_needed !== null
      ? { formatClarificationNeeded: row.format_clarification_needed }
      : {}),
    ...(row.distance_metres !== null
      ? { distanceMetres: row.distance_metres }
      : {}),
    publicationStatus: row.publication_status,
    ...(row.updated_at ? { updatedAt: row.updated_at } : {}),
  };
}

export function toBracketFixtureRow(fixture: BracketFixture): BracketFixtureRow {
  return {
    match_id: fixture.match_id,
    sport: fixture.sport,
    event_id: fixture.event_id,
    round: fixture.round,
    display_order: fixture.display_order,
    home_source: fixture.home_source,
    away_source: fixture.away_source,
    scheduled_date: fixture.scheduled_date,
    scheduled_time: fixture.scheduled_time,
    venue: fixture.venue,
    status: fixture.status,
    winner_house_id: fixture.winner_house_id,
    home_score: fixture.home_score,
    away_score: fixture.away_score,
    approved: fixture.approved,
    notes: fixture.notes ?? null,
    updated_at: fixture.updatedAt ?? null,
  };
}

export function fromBracketFixtureRow(row: BracketFixtureRow): BracketFixture {
  return {
    match_id: row.match_id,
    sport: row.sport,
    event_id: row.event_id,
    round: row.round,
    display_order: row.display_order,
    home_source: row.home_source,
    away_source: row.away_source,
    scheduled_date: row.scheduled_date,
    scheduled_time: row.scheduled_time,
    venue: row.venue,
    status: row.status,
    winner_house_id: row.winner_house_id,
    home_score: row.home_score,
    away_score: row.away_score,
    approved: row.approved,
    ...(row.notes !== null ? { notes: row.notes } : {}),
    ...(row.updated_at ? { updatedAt: row.updated_at } : {}),
  };
}

export function toAthleteEntryRow(entry: AthleteEntry): AthleteEntryRow {
  return {
    id: entry.id,
    display_name: entry.displayName,
    house_id: entry.houseId,
    gender_category: entry.genderCategory,
    event_ids: entry.eventIds,
    squad_role: entry.squadRole ?? null,
    eligibility_flag: entry.eligibilityFlag ?? null,
    photo_consent: entry.photoConsent ?? false,
    photo_url: entry.photoUrl ?? null,
    is_demo: entry.isDemo,
    approved: entry.approved,
  };
}

export function fromAthleteEntryRow(row: AthleteEntryRow): AthleteEntry {
  return {
    id: row.id,
    displayName: row.display_name,
    houseId: row.house_id,
    genderCategory: row.gender_category,
    eventIds: Array.isArray(row.event_ids) ? row.event_ids : [],
    ...(row.squad_role !== null ? { squadRole: row.squad_role } : {}),
    eligibilityFlag: row.eligibility_flag,
    photoConsent: row.photo_consent ?? false,
    photoUrl: row.photo_url ?? null,
    isDemo: row.is_demo,
    approved: row.approved,
  };
}

export function toEventResultRow(result: EventResult): EventResultRow {
  return {
    result_id: result.result_id,
    event_id: result.event_id,
    house_id: result.house_id,
    participant_id: result.participant_id ?? null,
    competitor_or_team: result.competitor_or_team,
    position: result.position,
    performance: result.performance,
    result_type: result.result_type,
    result_status: result.result_status,
    workflow_status: result.workflow_status,
    approved: result.approved,
    scoring_eligible: result.scoring_eligible,
    medal_award: result.medal_award,
    revision: result.revision,
    approved_at: result.approved_at,
    approved_by: result.approved_by ?? null,
    notes: result.notes ?? null,
    rejection_reason: result.rejection_reason ?? null,
    is_demo: result.isDemo,
    review_history: result.reviewHistory,
  };
}

export function fromEventResultRow(row: EventResultRow): EventResult {
  return {
    result_id: row.result_id,
    event_id: row.event_id,
    house_id: row.house_id,
    ...(row.participant_id !== null
      ? { participant_id: row.participant_id }
      : {}),
    competitor_or_team: row.competitor_or_team,
    position: row.position,
    performance: row.performance,
    result_type: row.result_type,
    result_status: row.result_status,
    workflow_status: normalizeWorkflowStatus(row.workflow_status),
    approved: row.approved,
    scoring_eligible: row.scoring_eligible,
    medal_award: row.medal_award,
    revision: row.revision,
    approved_at: row.approved_at,
    ...(row.approved_by !== null ? { approved_by: row.approved_by } : {}),
    ...(row.notes !== null ? { notes: row.notes } : {}),
    ...(row.rejection_reason !== null
      ? { rejection_reason: row.rejection_reason }
      : {}),
    isDemo: row.is_demo,
    reviewHistory: Array.isArray(row.review_history) ? row.review_history : [],
  };
}

export function toAnnouncementRow(announcement: Announcement): AnnouncementRow {
  return {
    id: announcement.id,
    headline: announcement.headline,
    body: announcement.body,
    category: announcement.category,
    status: announcement.status,
    is_demo: announcement.isDemo,
    published_at: announcement.publishedAt,
    revision: announcement.revision,
    author_role: announcement.authorRole,
  };
}

export function fromAnnouncementRow(row: AnnouncementRow): Announcement {
  return {
    id: row.id,
    headline: row.headline,
    body: row.body,
    category: row.category,
    status: row.status,
    isDemo: row.is_demo,
    publishedAt: row.published_at,
    revision: row.revision,
    authorRole: row.author_role,
  };
}

export function toMediaStoryRow(
  media: MediaStory,
  storagePath: string | null = null,
): MediaStoryRow {
  return {
    id: media.id,
    title: media.title,
    caption: media.caption,
    collection: media.collection,
    edition_year: media.editionYear,
    edition_label: media.editionLabel,
    category: media.category,
    house_id: media.houseId ?? null,
    image_url: media.imageUrl,
    storage_path: storagePath,
    credit: media.credit ?? null,
    consent_verified: media.consentVerified,
    status: media.status,
    is_demo: media.isDemo,
    published_at: media.publishedAt,
    uploaded_by_role: media.uploadedByRole ?? null,
    uploaded_at: media.uploadedAt ?? null,
  };
}

export function fromMediaStoryRow(row: MediaStoryRow): MediaStory {
  return {
    id: row.id,
    title: row.title,
    caption: row.caption,
    collection: row.collection,
    editionYear: row.edition_year,
    editionLabel: row.edition_label,
    category: row.category,
    houseId: row.house_id,
    imageUrl: row.image_url,
    ...(row.credit !== null ? { credit: row.credit } : {}),
    consentVerified: row.consent_verified,
    status: row.status,
    isDemo: row.is_demo,
    publishedAt: row.published_at,
    ...(row.uploaded_by_role ? { uploadedByRole: row.uploaded_by_role } : {}),
    ...(row.uploaded_at ? { uploadedAt: row.uploaded_at } : {}),
  };
}

export function toArchiveEditionRow(record: ArchiveEditionRecord): ArchiveEditionRow {
  return {
    id: record.id,
    edition_name: record.editionName,
    year: record.year,
    champion_house: record.championHouse,
    runner_up_house: record.runnerUpHouse ?? null,
    highlights: record.highlights,
    verified: record.verified,
    is_demo: record.isDemo,
    status: record.status,
  };
}

export function fromArchiveEditionRow(row: ArchiveEditionRow): ArchiveEditionRecord {
  return {
    id: row.id,
    editionName: row.edition_name,
    year: row.year,
    championHouse: row.champion_house,
    runnerUpHouse: row.runner_up_house,
    highlights: row.highlights,
    verified: row.verified,
    isDemo: row.is_demo,
    status: row.status,
  };
}

export function toCommunityMessageRow(msg: CommunityMessage): CommunityMessageRow {
  return {
    id: msg.id,
    author_name: msg.authorName,
    house_id: msg.houseId,
    message: msg.message,
    status: msg.status,
    created_at: msg.createdAt,
    moderated_by: msg.moderatedBy ?? null,
    moderated_at: msg.moderatedAt ?? null,
  };
}

export function fromCommunityMessageRow(row: CommunityMessageRow): CommunityMessage {
  return {
    id: row.id,
    authorName: row.author_name,
    houseId: row.house_id,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
    ...(row.moderated_by !== null ? { moderatedBy: row.moderated_by } : {}),
    ...(row.moderated_at !== null ? { moderatedAt: row.moderated_at } : {}),
  };
}

export function toAuditLogRow(entry: AuditLogEntry): AuditLogRow {
  return {
    id: entry.id,
    timestamp: entry.timestamp,
    actor_role: entry.actorRole,
    actor_name: entry.actorName,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    summary: entry.summary,
    reason: entry.reason ?? null,
    previous_value: entry.previousValue ?? null,
    new_value: entry.newValue ?? null,
  };
}

export function fromAuditLogRow(row: AuditLogRow): AuditLogEntry {
  return {
    id: row.id,
    timestamp: row.timestamp,
    actorRole: row.actor_role,
    actorName: row.actor_name,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    summary: row.summary,
    ...(row.reason !== null ? { reason: row.reason } : {}),
    ...(row.previous_value !== null ? { previousValue: row.previous_value } : {}),
    ...(row.new_value !== null ? { newValue: row.new_value } : {}),
  };
}

export function toStaffCredentialRows(
  credentials: RoleCredentialMap,
): StaffRoleCredentialRow[] {
  const rows: StaffRoleCredentialRow[] = [];
  for (const role of ['admin', 'organiser', 'judge'] as StaffRole[]) {
    const item = credentials[role];
    if (item) {
      rows.push({
        role,
        salt: item.salt,
        hash: item.hash,
        updated_at: item.updatedAt,
      });
    }
  }
  return rows;
}

export function fromStaffCredentialRows(
  rows: StaffRoleCredentialRow[],
): RoleCredentialMap {
  const result: RoleCredentialMap = {};
  for (const row of rows) {
    if (row.role === 'admin' || row.role === 'organiser' || row.role === 'judge') {
      const cred: StoredCredentialHash = {
        salt: row.salt,
        hash: row.hash,
        updatedAt: row.updated_at,
      };
      result[row.role] = cred;
    }
  }
  return result;
}

export function toProfileRow(profile: StaffProfile): ProfileRow {
  return {
    id: profile.id,
    role: profile.role,
    display_name: profile.displayName,
    assigned_event_ids: profile.assignedEventIds,
    active: profile.active,
    updated_at: profile.updatedAt,
  };
}

export function fromProfileRow(row: ProfileRow): StaffProfile {
  return {
    id: row.id,
    role: row.role,
    displayName: row.display_name,
    assignedEventIds: Array.isArray(row.assigned_event_ids)
      ? row.assigned_event_ids
      : [],
    active: Boolean(row.active),
    updatedAt: row.updated_at,
  };
}
