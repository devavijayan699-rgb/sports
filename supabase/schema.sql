-- =============================================================================
-- Invictus 2.0 — Sports Day 2026
-- Normalized Relational PostgreSQL Schema, Profiles, RLS, RPCs & Storage Setup
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- 1. Singleton Edition Settings, Scoring Config & Changelog
CREATE TABLE IF NOT EXISTS public.edition_settings (
  id TEXT PRIMARY KEY,
  event_title TEXT NOT NULL,
  display_title TEXT NOT NULL,
  edition_year INTEGER NOT NULL,
  college_name TEXT,
  event_theme TEXT,
  event_motto TEXT,
  standings_finalised BOOLEAN NOT NULL DEFAULT FALSE,
  show_demo_banner BOOLEAN NOT NULL DEFAULT TRUE,
  version TEXT NOT NULL,
  last_updated TEXT NOT NULL,
  data_freshness_at TEXT NOT NULL,
  time_zone TEXT NOT NULL,
  developer_website_deadline TEXT NOT NULL,
  website_demonstration_date TEXT NOT NULL,
  closing_ceremony_date TEXT NOT NULL,
  closing_ceremony_venue_id TEXT NOT NULL,
  event_start_at TEXT,
  event_end_at TEXT,
  scoring_config JSONB NOT NULL,
  changelog JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 2. Official Competing Houses
CREATE TABLE IF NOT EXISTS public.houses (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  group_label TEXT NOT NULL,
  name TEXT NOT NULL,
  colour_name TEXT NOT NULL,
  brand_hex TEXT NOT NULL,
  accent_text_hex TEXT NOT NULL,
  surface_tint_hex TEXT NOT NULL,
  logo_asset TEXT NOT NULL,
  motto TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 3. Official Venues
CREATE TABLE IF NOT EXISTS public.venues (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  also_known_as JSONB NOT NULL DEFAULT '[]'::jsonb,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  country TEXT NOT NULL,
  address_for_directions TEXT NOT NULL,
  venue_status TEXT NOT NULL,
  source_note TEXT NOT NULL,
  facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  accessibility_notes TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 4. Three-Day Schedule Overview
CREATE TABLE IF NOT EXISTS public.schedule_days (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  label TEXT NOT NULL,
  events JSONB NOT NULL DEFAULT '[]'::jsonb,
  venue_id TEXT REFERENCES public.venues(id) ON DELETE SET NULL,
  venue_status TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 5. Confirmed Sport Events (25 disciplines)
CREATE TABLE IF NOT EXISTS public.sport_events (
  event_id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  display_name TEXT,
  gender_group TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL,
  competition_format TEXT NOT NULL,
  scoring_category TEXT NOT NULL,
  scored BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'scheduled',
  date TEXT NOT NULL,
  venue_id TEXT REFERENCES public.venues(id) ON DELETE SET NULL,
  start_time TEXT,
  min_participants INTEGER,
  max_participants INTEGER,
  team_roster_min INTEGER,
  team_roster_max INTEGER,
  max_substitutes_per_gender INTEGER,
  source_note TEXT,
  limit_scope TEXT,
  format_clarification_needed TEXT,
  distance_metres INTEGER,
  publication_status TEXT NOT NULL DEFAULT 'confirmed',
  updated_at TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE public.sport_events ADD COLUMN IF NOT EXISTS updated_at TEXT;

-- 6. Knockout Bracket Fixtures (Football & Cricket)
CREATE TABLE IF NOT EXISTS public.bracket_fixtures (
  match_id TEXT PRIMARY KEY,
  sport TEXT NOT NULL CHECK (sport IN ('football', 'cricket')),
  event_id TEXT NOT NULL REFERENCES public.sport_events(event_id) ON DELETE CASCADE,
  round TEXT NOT NULL CHECK (round IN ('semifinal', 'third_place', 'final')),
  display_order INTEGER NOT NULL,
  home_source TEXT NOT NULL,
  away_source TEXT NOT NULL,
  scheduled_date TEXT,
  scheduled_time TEXT,
  venue TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed')),
  winner_house_id TEXT REFERENCES public.houses(id) ON DELETE SET NULL,
  home_score TEXT,
  away_score TEXT,
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  updated_at TEXT
);

ALTER TABLE public.bracket_fixtures ADD COLUMN IF NOT EXISTS updated_at TEXT;

-- 7. Athlete & Squad Entries
CREATE TABLE IF NOT EXISTS public.athlete_entries (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  house_id TEXT NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
  gender_category TEXT NOT NULL,
  event_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  squad_role TEXT,
  eligibility_flag TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Event Results & Approval Review History
-- Enforces lifecycle: draft -> submitted -> approved -> published, plus returned & unpublished
CREATE TABLE IF NOT EXISTS public.event_results (
  result_id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.sport_events(event_id) ON DELETE CASCADE,
  house_id TEXT NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
  participant_id TEXT,
  competitor_or_team TEXT NOT NULL,
  position INTEGER,
  performance TEXT NOT NULL,
  result_type TEXT NOT NULL,
  result_status TEXT NOT NULL,
  workflow_status TEXT NOT NULL CHECK (
    workflow_status IN ('draft', 'submitted', 'approved', 'published', 'returned', 'unpublished')
  ),
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  scoring_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  medal_award TEXT NOT NULL DEFAULT 'none',
  revision INTEGER NOT NULL DEFAULT 1,
  approved_at TEXT,
  approved_by TEXT,
  notes TEXT,
  rejection_reason TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  review_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Official Announcements & News
CREATE TABLE IF NOT EXISTS public.announcements (
  id TEXT PRIMARY KEY,
  headline TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  author_role TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Media Stories & Archive Photos (backed by Supabase Storage)
CREATE TABLE IF NOT EXISTS public.media_stories (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  caption TEXT NOT NULL,
  collection TEXT NOT NULL CHECK (collection IN ('current', 'archive')),
  edition_year INTEGER NOT NULL,
  edition_label TEXT NOT NULL,
  category TEXT NOT NULL,
  house_id TEXT REFERENCES public.houses(id) ON DELETE SET NULL,
  image_url TEXT,
  storage_path TEXT,
  credit TEXT,
  consent_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TEXT,
  uploaded_by_role TEXT,
  uploaded_at TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Historical Archive Editions Ledger
CREATE TABLE IF NOT EXISTS public.archive_editions (
  id TEXT PRIMARY KEY,
  edition_name TEXT NOT NULL,
  year INTEGER NOT NULL,
  champion_house TEXT NOT NULL,
  runner_up_house TEXT,
  highlights TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Moderated Public Community Messages
CREATE TABLE IF NOT EXISTS public.community_messages (
  id TEXT PRIMARY KEY,
  author_name TEXT NOT NULL,
  house_id TEXT REFERENCES public.houses(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL,
  moderated_by TEXT,
  moderated_at TEXT
);

-- 13. Staff Activity Audit Log
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  reason TEXT,
  previous_value JSONB,
  new_value JSONB
);

-- 14. Staff Role Profiles (Three Real Roles + Judge Event Assignments)
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL UNIQUE CHECK (role IN ('admin', 'organiser', 'judge')),
  display_name TEXT NOT NULL,
  assigned_event_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TEXT NOT NULL
);

-- 15. Salted scrypt Passcode Hashes for Staff Roles
CREATE TABLE IF NOT EXISTS public.staff_role_credentials (
  role TEXT PRIMARY KEY CHECK (role IN ('admin', 'organiser', 'judge')),
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- =============================================================================
-- Database-Enforced Result Lifecycle Transition Function (RPC)
-- Enforces:
--   draft -> submitted (judge on assigned event, organiser, admin)
--   returned -> submitted (judge on assigned event, organiser, admin)
--   submitted -> approved (ADMIN ONLY; judge & organiser rejected by DB)
--   approved -> published (ADMIN ONLY; non-demo only)
--   submitted | approved -> returned (ADMIN or ORGANISER; reason required)
--   published -> unpublished (ADMIN ONLY; reason required)
--   unpublished -> published (ADMIN ONLY; non-demo only)
--   unpublished -> returned (ADMIN ONLY; reason required)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.transition_result(
  p_result_id TEXT,
  p_actor_role TEXT,
  p_actor_name TEXT,
  p_target_status TEXT,
  p_reason TEXT DEFAULT ''
)
RETURNS public.event_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.event_results;
  v_profile public.profiles;
  v_prev_status TEXT;
  v_now TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_clean_reason TEXT := COALESCE(TRIM(p_reason), '');
  v_action TEXT;
  v_history_entry JSONB;
BEGIN
  IF p_actor_role NOT IN ('admin', 'organiser', 'judge') THEN
    RAISE EXCEPTION 'Not allowed: invalid actor role.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE role = p_actor_role AND active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not allowed: active profile not found for role %.', p_actor_role USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.event_results
  WHERE result_id = p_result_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Result record % not found.', p_result_id USING ERRCODE = 'P0002';
  END IF;

  v_prev_status := v_row.workflow_status;

  -- Enforce judge assigned-event scope at the database layer
  IF p_actor_role = 'judge' THEN
    IF NOT (v_profile.assigned_event_ids ? v_row.event_id) THEN
      RAISE EXCEPTION 'Not allowed: judge is not assigned to event %.', v_row.event_id USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_target_status = 'submitted' THEN
    IF v_prev_status NOT IN ('draft', 'returned') THEN
      RAISE EXCEPTION 'Only draft or returned results can be submitted.' USING ERRCODE = '22023';
    END IF;
    v_action := CASE WHEN v_prev_status = 'returned' THEN 'resubmitted' ELSE 'submitted' END;
    v_row.workflow_status := 'submitted';
    v_row.approved := FALSE;
    v_row.rejection_reason := NULL;

  ELSIF p_target_status = 'approved' THEN
    IF p_actor_role <> 'admin' THEN
      RAISE EXCEPTION 'Not allowed: only an Administrator may approve results.' USING ERRCODE = '42501';
    END IF;
    IF v_prev_status <> 'submitted' THEN
      RAISE EXCEPTION 'Only submitted results can be approved.' USING ERRCODE = '22023';
    END IF;
    v_action := 'approved';
    v_row.workflow_status := 'approved';
    v_row.approved := FALSE;
    v_row.approved_by := p_actor_name;
    v_row.rejection_reason := NULL;

  ELSIF p_target_status = 'published' THEN
    IF p_actor_role <> 'admin' THEN
      RAISE EXCEPTION 'Not allowed: only an Administrator may publish results.' USING ERRCODE = '42501';
    END IF;
    IF v_row.is_demo THEN
      RAISE EXCEPTION 'Demonstration sample results cannot be published as official results.' USING ERRCODE = '22023';
    END IF;
    IF v_prev_status NOT IN ('approved', 'unpublished') THEN
      RAISE EXCEPTION 'Result must be approved before publication.' USING ERRCODE = '22023';
    END IF;
    v_action := 'published';
    v_row.workflow_status := 'published';
    v_row.approved := TRUE;
    v_row.approved_at := v_now;
    v_row.approved_by := p_actor_name;
    v_row.rejection_reason := NULL;

  ELSIF p_target_status = 'returned' THEN
    IF p_actor_role = 'judge' THEN
      RAISE EXCEPTION 'Not allowed: judges cannot return results.' USING ERRCODE = '42501';
    END IF;
    IF p_actor_role = 'organiser' AND v_prev_status <> 'submitted' THEN
      RAISE EXCEPTION 'Not allowed: organisers may only return submitted results.' USING ERRCODE = '42501';
    END IF;
    IF v_prev_status NOT IN ('submitted', 'approved', 'unpublished') THEN
      RAISE EXCEPTION 'Only submitted, approved, or unpublished results can be returned.' USING ERRCODE = '22023';
    END IF;
    IF LENGTH(v_clean_reason) < 3 THEN
      RAISE EXCEPTION 'A return reason (at least 3 characters) is required.' USING ERRCODE = '22023';
    END IF;
    v_action := 'returned';
    v_row.workflow_status := 'returned';
    v_row.approved := FALSE;
    v_row.approved_at := NULL;
    v_row.rejection_reason := v_clean_reason;

  ELSIF p_target_status = 'unpublished' THEN
    IF p_actor_role <> 'admin' THEN
      RAISE EXCEPTION 'Not allowed: only an Administrator may unpublish a result.' USING ERRCODE = '42501';
    END IF;
    IF v_prev_status <> 'published' THEN
      RAISE EXCEPTION 'Only published results can be unpublished.' USING ERRCODE = '22023';
    END IF;
    IF LENGTH(v_clean_reason) < 3 THEN
      RAISE EXCEPTION 'An unpublish reason (at least 3 characters) is required.' USING ERRCODE = '22023';
    END IF;
    v_action := 'unpublished';
    v_row.workflow_status := 'unpublished';
    v_row.approved := FALSE;
    v_row.approved_at := NULL;
    v_row.rejection_reason := v_clean_reason;

  ELSE
    RAISE EXCEPTION 'Unsupported workflow transition: %.', p_target_status USING ERRCODE = '22023';
  END IF;

  v_history_entry := jsonb_build_object(
    'revision', v_row.revision,
    'action', v_action,
    'byRole', p_actor_role,
    'byName', p_actor_name,
    'at', v_now
  );
  IF LENGTH(v_clean_reason) > 0 THEN
    v_history_entry := v_history_entry || jsonb_build_object('reason', v_clean_reason);
  END IF;

  v_row.review_history := COALESCE(v_row.review_history, '[]'::jsonb) || jsonb_build_array(v_history_entry);

  UPDATE public.event_results
  SET
    workflow_status = v_row.workflow_status,
    approved = v_row.approved,
    approved_at = v_row.approved_at,
    approved_by = v_row.approved_by,
    rejection_reason = v_row.rejection_reason,
    review_history = v_row.review_history
  WHERE result_id = p_result_id;

  UPDATE public.edition_settings
  SET data_freshness_at = v_now
  WHERE id = 'invictus-2.0';

  RETURN v_row;
END;
$$;

-- Revoke direct anonymous execution of transition_result so unauthenticated callers
-- cannot invoke it directly with a spoofed p_actor_role via the public anon key.
REVOKE ALL ON FUNCTION public.transition_result(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_result(TEXT, TEXT, TEXT, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.transition_result(TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- =============================================================================
-- Performance Indexes
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_sport_events_date ON public.sport_events(date);
CREATE INDEX IF NOT EXISTS idx_bracket_fixtures_sport_order ON public.bracket_fixtures(sport, display_order);
CREATE INDEX IF NOT EXISTS idx_athlete_entries_house ON public.athlete_entries(house_id);
CREATE INDEX IF NOT EXISTS idx_event_results_event ON public.event_results(event_id);
CREATE INDEX IF NOT EXISTS idx_event_results_workflow ON public.event_results(workflow_status, approved);
CREATE INDEX IF NOT EXISTS idx_media_stories_status ON public.media_stories(status, consent_verified);
CREATE INDEX IF NOT EXISTS idx_community_messages_status ON public.community_messages(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs(timestamp DESC);

-- =============================================================================
-- Row Level Security (RLS)
-- Public anon key can ONLY read published/approved public championship data.
-- All private tables (profiles, staff_role_credentials, audit_logs) and all
-- unpublished/draft/returned/pending records are completely blocked from anon.
-- All writes are strictly blocked from anon and routed through verified server RBAC.
-- =============================================================================
ALTER TABLE public.edition_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.houses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sport_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bracket_fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.archive_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_role_credentials ENABLE ROW LEVEL SECURITY;

-- Public read-only RLS policies (idempotent creation)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'edition_settings' AND policyname = 'Public read edition_settings') THEN
    CREATE POLICY "Public read edition_settings" ON public.edition_settings FOR SELECT TO anon USING (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'houses' AND policyname = 'Public read houses') THEN
    CREATE POLICY "Public read houses" ON public.houses FOR SELECT TO anon USING (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'venues' AND policyname = 'Public read venues') THEN
    CREATE POLICY "Public read venues" ON public.venues FOR SELECT TO anon USING (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'schedule_days' AND policyname = 'Public read schedule_days') THEN
    CREATE POLICY "Public read schedule_days" ON public.schedule_days FOR SELECT TO anon USING (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sport_events' AND policyname = 'Public read sport_events') THEN
    CREATE POLICY "Public read sport_events" ON public.sport_events FOR SELECT TO anon USING (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'bracket_fixtures' AND policyname = 'Public read bracket_fixtures') THEN
    CREATE POLICY "Public read bracket_fixtures" ON public.bracket_fixtures FOR SELECT TO anon USING (TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'athlete_entries' AND policyname = 'Public read approved athlete_entries') THEN
    CREATE POLICY "Public read approved athlete_entries" ON public.athlete_entries FOR SELECT TO anon USING (approved = TRUE OR is_demo = TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'event_results' AND policyname = 'Public read published event_results only') THEN
    CREATE POLICY "Public read published event_results only" ON public.event_results FOR SELECT TO anon USING (workflow_status = 'published' AND approved = TRUE AND is_demo = FALSE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'announcements' AND policyname = 'Public read published announcements only') THEN
    CREATE POLICY "Public read published announcements only" ON public.announcements FOR SELECT TO anon USING (status = 'published');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'media_stories' AND policyname = 'Public read consented published media only') THEN
    CREATE POLICY "Public read consented published media only" ON public.media_stories FOR SELECT TO anon USING (status = 'published' AND consent_verified = TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'archive_editions' AND policyname = 'Public read published archive_editions only') THEN
    CREATE POLICY "Public read published archive_editions only" ON public.archive_editions FOR SELECT TO anon USING (status = 'published');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'community_messages' AND policyname = 'Public read approved community_messages only') THEN
    CREATE POLICY "Public read approved community_messages only" ON public.community_messages FOR SELECT TO anon USING (status = 'approved');
  END IF;
END
$$;

-- =============================================================================
-- Supabase Storage Bucket for Staff-Uploaded Event & Archive Photos
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'invictus-media',
  'invictus-media',
  TRUE,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read access for invictus-media'
  ) THEN
    CREATE POLICY "Public read access for invictus-media"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'invictus-media');
  END IF;
END
$$;

-- =============================================================================
-- Public Read-Only Views (Checklist 4.1 & 5.6)
-- - public_athletes: exposes only approved or DEMO public athlete fields (zero PII)
-- - view_standings: derives published medal counts strictly from published non-demo results
-- =============================================================================
CREATE OR REPLACE VIEW public.public_athletes
WITH (security_invoker = true) AS
SELECT
  id,
  display_name,
  house_id,
  gender_category,
  event_ids,
  squad_role,
  is_demo,
  approved
FROM public.athlete_entries
WHERE approved = TRUE OR is_demo = TRUE;

CREATE OR REPLACE VIEW public.view_standings
WITH (security_invoker = true) AS
SELECT
  h.id AS house_id,
  h.code AS house_code,
  h.name AS house_name,
  h.colour_name,
  COALESCE(SUM(CASE WHEN r.medal_award = 'gold' THEN 1 ELSE 0 END), 0)::INTEGER AS gold,
  COALESCE(SUM(CASE WHEN r.medal_award = 'silver' THEN 1 ELSE 0 END), 0)::INTEGER AS silver,
  COALESCE(SUM(CASE WHEN r.medal_award = 'bronze' THEN 1 ELSE 0 END), 0)::INTEGER AS bronze,
  COALESCE(SUM(CASE WHEN r.medal_award IN ('gold', 'silver', 'bronze') THEN 1 ELSE 0 END), 0)::INTEGER AS total_medals,
  COUNT(r.result_id)::INTEGER AS published_results_count
FROM public.houses h
LEFT JOIN public.event_results r
  ON r.house_id = h.id
  AND r.workflow_status = 'published'
  AND r.approved = TRUE
  AND r.is_demo = FALSE
GROUP BY h.id, h.code, h.name, h.colour_name, h.sort_order
ORDER BY gold DESC, silver DESC, bronze DESC, h.sort_order ASC;

GRANT SELECT ON public.public_athletes TO anon, authenticated;
GRANT SELECT ON public.view_standings TO anon, authenticated;

