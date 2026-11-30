import { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Search, Users } from 'lucide-react';
import {
  deriveTournamentFinalPlacements,
  resolveBracketFixtures,
} from '../domain/bracketEngine';
import { isLiveBannerActive } from '../domain/liveCoverage';
import { formatOfficialTime, TBA_LABEL } from '../domain/officialValues';
import { formatPoints } from '../domain/scoringEngine';
import type {
  AthleteEntry,
  EventStatus,
  House,
  HouseId,
  PublicBootstrapPayload,
  SportEvent,
} from '../domain/types';
import { HouseCrest } from '../components/HouseCrest';

export type EventsSubTab = 'directory' | 'brackets' | 'teams' | 'athletes';

interface EventsFixturesViewProps {
  data: PublicBootstrapPayload;
  initialSubTab?: EventsSubTab;
  followedEventIds: string[];
  followedHouseIds: HouseId[];
  onToggleFollow: (eventId: string) => void;
  onToggleFollowHouse: (houseId: HouseId) => void;
  onSelectEvent: (event: SportEvent) => void;
  onSelectHouse: (house: House) => void;
  onSelectAthlete: (entry: AthleteEntry) => void;
}

function readInitialUrlParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const genderRaw = params.get('gender');
    const categoryRaw = params.get('category');
    const dateRaw = params.get('date');
    const statusRaw = params.get('status');

    return {
      q: params.get('q') ?? '',
      gender:
        genderRaw === 'Boys' || genderRaw === 'Girls'
          ? (genderRaw as 'Boys' | 'Girls')
          : ('All' as const),
      category:
        categoryRaw === 'Athletics' || categoryRaw === 'Team Sports'
          ? (categoryRaw as 'Athletics' | 'Team Sports')
          : ('All' as const),
      sport: params.get('sport') ?? 'All',
      date:
        dateRaw === '2026-12-02' ||
        dateRaw === '2026-12-03' ||
        dateRaw === '2026-12-09'
          ? (dateRaw as '2026-12-02' | '2026-12-03' | '2026-12-09')
          : ('All' as const),
      venue: params.get('venue') ?? 'All',
      team: params.get('team') ?? 'All',
      status:
        statusRaw === 'scheduled' ||
        statusRaw === 'live' ||
        statusRaw === 'completed' ||
        statusRaw === 'canceled'
          ? (statusRaw as EventStatus)
          : ('All' as const),
    };
  } catch {
    return {
      q: '',
      gender: 'All' as const,
      category: 'All' as const,
      sport: 'All',
      date: 'All' as const,
      venue: 'All',
      team: 'All',
      status: 'All' as const,
    };
  }
}

export function EventsFixturesView({
  data,
  initialSubTab = 'directory',
  followedEventIds,
  followedHouseIds,
  onToggleFollow,
  onToggleFollowHouse,
  onSelectEvent,
  onSelectHouse,
  onSelectAthlete,
}: EventsFixturesViewProps) {
  const initialParams = useMemo(() => readInitialUrlParams(), []);

  const [subTab, setSubTab] = useState<EventsSubTab>(initialSubTab);
  const [search, setSearch] = useState(initialParams.q);
  const [genderFilter, setGenderFilter] = useState<'All' | 'Boys' | 'Girls'>(
    initialParams.gender,
  );
  const [categoryFilter, setCategoryFilter] = useState<
    'All' | 'Athletics' | 'Team Sports'
  >(initialParams.category);
  const [sportFilter, setSportFilter] = useState<string>(initialParams.sport);
  const [dateFilter, setDateFilter] = useState<
    'All' | '2026-12-02' | '2026-12-03' | '2026-12-09'
  >(initialParams.date);
  const [venueFilter, setVenueFilter] = useState<string>(initialParams.venue);
  const [teamFilter, setTeamFilter] = useState<string>(initialParams.team);
  const [statusFilter, setStatusFilter] = useState<'All' | EventStatus>(
    initialParams.status,
  );

  const [athleteHouseFilter, setAthleteHouseFilter] = useState<string>('All');
  const [athleteSportFilter, setAthleteSportFilter] = useState<string>('All');
  const [athleteEventFilter, setAthleteEventFilter] = useState<string>('All');
  const [athleteSearch, setAthleteSearch] = useState('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Persist active directory search & filters in URL query string
  useEffect(() => {
    if (subTab !== 'directory') return;
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (genderFilter !== 'All') params.set('gender', genderFilter);
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (sportFilter !== 'All') params.set('sport', sportFilter);
      if (dateFilter !== 'All') params.set('date', dateFilter);
      if (venueFilter !== 'All') params.set('venue', venueFilter);
      if (teamFilter !== 'All') params.set('team', teamFilter);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      const qs = params.toString();
      const target = qs
        ? `${window.location.pathname}?${qs}`
        : window.location.pathname;
      if (`${window.location.pathname}${window.location.search}` !== target) {
        window.history.replaceState(null, '', target);
      }
    } catch {
      // Ignore history API restrictions
    }
  }, [
    subTab,
    search,
    genderFilter,
    categoryFilter,
    sportFilter,
    dateFilter,
    venueFilter,
    teamFilter,
    statusFilter,
  ]);

  const subcategories = useMemo(
    () => Array.from(new Set(data.events.map((e) => e.subcategory))).sort(),
    [data.events],
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.events.filter((ev) => {
      if (genderFilter !== 'All' && ev.gender_group !== genderFilter) return false;
      if (categoryFilter !== 'All' && ev.category !== categoryFilter) return false;
      if (sportFilter !== 'All' && ev.subcategory !== sportFilter) return false;
      if (dateFilter !== 'All' && ev.date !== dateFilter) return false;
      if (venueFilter === 'TBA' && ev.venueId !== null) return false;
      if (
        venueFilter !== 'All' &&
        venueFilter !== 'TBA' &&
        ev.venueId !== venueFilter
      ) {
        return false;
      }
      if (statusFilter !== 'All' && ev.status !== statusFilter) return false;
      if (teamFilter !== 'All') {
        const hasHouseEntry = data.entries.some(
          (entry) =>
            entry.houseId === teamFilter && entry.eventIds.includes(ev.event_id),
        );
        const hasHouseFixture = data.fixtures.some(
          (f) =>
            f.event_id === ev.event_id &&
            (f.home_source === teamFilter || f.away_source === teamFilter),
        );
        const hasHouseResult = data.publishedResults.some(
          (r) => r.event_id === ev.event_id && r.house_id === teamFilter,
        );
        if (
          !hasHouseEntry &&
          !hasHouseFixture &&
          !hasHouseResult &&
          ev.category !== 'Team Sports'
        ) {
          return false;
        }
      }
      if (q) {
        const hay =
          `${ev.event_name} ${ev.displayName ?? ''} ${ev.subcategory} ${ev.category} ${ev.gender_group} ${ev.event_id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data.events,
    data.entries,
    data.fixtures,
    data.publishedResults,
    genderFilter,
    categoryFilter,
    sportFilter,
    dateFilter,
    venueFilter,
    teamFilter,
    statusFilter,
    search,
  ]);

  const footballBracket = useMemo(
    () =>
      resolveBracketFixtures(
        data.fixtures.filter((f) => f.sport === 'football'),
        data.houses,
      ),
    [data.fixtures, data.houses],
  );
  const cricketBracket = useMemo(
    () =>
      resolveBracketFixtures(
        data.fixtures.filter((f) => f.sport === 'cricket'),
        data.houses,
      ),
    [data.fixtures, data.houses],
  );

  const footballPlacements = useMemo(
    () =>
      deriveTournamentFinalPlacements(
        data.fixtures.filter((f) => f.sport === 'football'),
        data.houses,
      ),
    [data.fixtures, data.houses],
  );
  const cricketPlacements = useMemo(
    () =>
      deriveTournamentFinalPlacements(
        data.fixtures.filter((f) => f.sport === 'cricket'),
        data.houses,
      ),
    [data.fixtures, data.houses],
  );

  const filteredEntries = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    return data.entries.filter((entry) => {
      if (athleteHouseFilter !== 'All' && entry.houseId !== athleteHouseFilter) {
        return false;
      }
      if (
        athleteEventFilter !== 'All' &&
        !entry.eventIds.includes(athleteEventFilter)
      ) {
        return false;
      }
      if (athleteSportFilter !== 'All') {
        const matchesSport = entry.eventIds.some((evId) => {
          const ev = data.events.find((item) => item.event_id === evId);
          return (
            ev?.category === athleteSportFilter ||
            ev?.subcategory === athleteSportFilter
          );
        });
        if (!matchesSport) return false;
      }
      if (q) {
        const houseName =
          data.houses.find((h) => h.id === entry.houseId)?.name ?? '';
        const hay =
          `${entry.displayName} ${houseName} ${entry.id} ${entry.squadRole ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data.entries,
    data.events,
    data.houses,
    athleteHouseFilter,
    athleteSportFilter,
    athleteEventFilter,
    athleteSearch,
  ]);

  const getVenueLabel = (venueId: string | null) => {
    if (!venueId) return TBA_LABEL;
    const v = data.venues.find((item) => item.id === venueId);
    return v ? `${v.name}, ${v.city}` : venueId;
  };

  const formatParticipantsLabel = (ev: SportEvent): string => {
    if (ev.minParticipants && ev.maxParticipants) {
      return `Squad ${ev.minParticipants}–${ev.maxParticipants}`;
    }
    if (ev.minParticipants && !ev.maxParticipants) {
      return `Min: ${ev.minParticipants}`;
    }
    if (ev.teamRosterMin && ev.teamRosterMax) {
      return `Squad ${ev.teamRosterMin}–${ev.teamRosterMax} (+${ev.maxSubstitutesPerGender ?? 1} sub)`;
    }
    return ev.competitionFormat;
  };

  const liveFresh = isLiveBannerActive(data.settings.dataFreshnessAt);

  const renderBracketCard = (
    title: string,
    matches: ReturnType<typeof resolveBracketFixtures>,
    placements: ReturnType<typeof deriveTournamentFinalPlacements>,
  ) => {
    const semis = matches.filter((m) => m.round === 'semifinal');
    const third = matches.find((m) => m.round === 'third_place');
    const finalMatch = matches.find((m) => m.round === 'final');

    return (
      <section className="bg-[#F4F0FA] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 pb-2">
          <div>
            <p className="text-xs font-medium lowercase text-[#553C9A]">
              Single Elimination with Third-Place Playoff · 2 December 2026
            </p>
            <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-0.5">
              {title}
            </h2>
          </div>
          <p className="text-xs font-mono text-[#4A4458]">
            Team Points: Champion 20 · Runner-up 12 · 3rd 8 · 4th 0
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="text-xs font-medium lowercase text-[#4A4458]">
              Semifinals (0 championship points awarded for semis)
            </h3>
            {semis.map((m) => (
              <div
                key={m.match_id}
                className="p-4 bg-[#FFFFFF] space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs text-[#4A4458] font-mono">
                  <span>
                    {m.match_id} · {formatOfficialTime(m.scheduled_time)}
                  </span>
                  <span className="font-semibold text-[#553C9A]">
                    {m.status === 'live'
                      ? liveFresh
                        ? 'LIVE (Provisional)'
                        : 'In progress (Provisional)'
                      : m.status === 'completed'
                        ? m.approved
                          ? 'Approved Final'
                          : 'Completed (Pending Approval)'
                        : 'Scheduled'}
                  </span>
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center justify-between py-2 px-3 bg-[#F4F0FA]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {m.homeHouseId && (
                        <HouseCrest
                          house={data.houses.find((h) => h.id === m.homeHouseId)!}
                          size="sm"
                        />
                      )}
                      <span
                        className={`font-semibold truncate ${
                          m.winner_house_id === m.homeHouseId
                            ? 'text-[#553C9A]'
                            : 'text-[#14101F]'
                        }`}
                      >
                        {m.homeDisplayName}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#14101F]">
                      {m.home_score ?? '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 px-3 bg-[#F4F0FA]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {m.awayHouseId && (
                        <HouseCrest
                          house={data.houses.find((h) => h.id === m.awayHouseId)!}
                          size="sm"
                        />
                      )}
                      <span
                        className={`font-semibold truncate ${
                          m.winner_house_id === m.awayHouseId
                            ? 'text-[#553C9A]'
                            : 'text-[#14101F]'
                        }`}
                      >
                        {m.awayDisplayName}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#14101F]">
                      {m.away_score ?? '—'}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#4A4458]">
                  Venue: {m.venue ?? TBA_LABEL}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-medium lowercase text-[#4A4458]">
              Final &amp; Third-Place Playoff
            </h3>
            {[finalMatch, third].filter(Boolean).map((m) => {
              if (!m) return null;
              return (
                <div
                  key={m.match_id}
                  className="p-4 bg-[#FFFFFF] space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs text-[#4A4458] font-mono">
                    <span>
                      {m.match_id} ·{' '}
                      {m.round === 'final'
                        ? 'Championship Final (1st / 2nd)'
                        : 'Third-Place Playoff (3rd / 4th)'}
                    </span>
                    <span className="font-semibold text-[#553C9A]">
                      {m.status === 'live'
                        ? liveFresh
                          ? 'LIVE (Provisional)'
                          : 'In progress'
                        : m.status === 'completed'
                          ? m.approved
                            ? 'Approved'
                            : 'Pending Approval'
                          : 'Scheduled'}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex items-center justify-between py-2 px-3 bg-[#F4F0FA]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {m.homeHouseId && (
                          <HouseCrest
                            house={data.houses.find((h) => h.id === m.homeHouseId)!}
                            size="sm"
                          />
                        )}
                        <span className="font-semibold text-[#14101F] truncate">
                          {m.homeDisplayName}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-[#14101F]">
                        {m.home_score ?? '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2 px-3 bg-[#F4F0FA]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {m.awayHouseId && (
                          <HouseCrest
                            house={data.houses.find((h) => h.id === m.awayHouseId)!}
                            size="sm"
                          />
                        )}
                        <span className="font-semibold text-[#14101F] truncate">
                          {m.awayDisplayName}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-[#14101F]">
                        {m.away_score ?? '—'}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[#4A4458]">
                    Venue: {m.venue ?? TBA_LABEL} · Kick-off:{' '}
                    {formatOfficialTime(m.scheduled_time)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2 text-sm">
          {placements.complete ? (
            <div className="flex flex-wrap items-center gap-6">
              <span className="font-semibold text-[#14101F]">
                Approved Final Placements:
              </span>
              {placements.placements.map((p) => (
                <span key={p.position} className="font-mono text-[#4A4458]">
                  {p.position}. {p.houseName}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#4A4458]">
              Final tournament placements (20 / 12 / 8 / 0 points) are recorded
              once both the Final and Third-Place Playoff are played and
              officially approved.
            </p>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10 pb-24">
      {/* Page Header & Segmented Sub-Navigation */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2">
        <div>
          <p className="text-xs font-medium lowercase text-[#553C9A]">
            Invictus 2.0 Official Competition Catalogue · 25 Events · 4 Houses
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14101F] mt-1.5">
            Events, Teams &amp; Athletes
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Events sections"
          className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F0FA] self-start md:self-auto max-w-full"
        >
          {(
            [
              { id: 'directory', label: `Events (${data.events.length})` },
              { id: 'brackets', label: 'Knockout Brackets' },
              { id: 'teams', label: `Houses & Teams (${data.houses.length})` },
              { id: 'athletes', label: `Athletes (${data.entries.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subTab === tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#553C9A] text-[#FFFFFF]'
                  : 'text-[#4A4458] hover:text-[#14101F] hover:bg-[#FFFFFF]/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: 25 OFFICIAL EVENTS DIRECTORY (URL-synced filters) */}
      {subTab === 'directory' && (
        <div className="space-y-6">
          <div className="bg-[#F4F0FA] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#553C9A] absolute left-3 top-1/2 -translate-y-1/2" />
                <label htmlFor="event-search" className="sr-only">
                  Search official events
                </label>
                <input
                  id="event-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search 25 events (e.g. Relay, Badminton, Penalty Shootout)..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-[#FFFFFF]">
                  {(['All', 'Boys', 'Girls'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGenderFilter(g)}
                      className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        genderFilter === g
                          ? 'bg-[#553C9A] text-[#FFFFFF]'
                          : 'text-[#4A4458] hover:text-[#14101F]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-[#FFFFFF]">
                  {(['All', 'Athletics', 'Team Sports'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-[#553C9A] text-[#FFFFFF]'
                          : 'text-[#4A4458] hover:text-[#14101F]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <label htmlFor="sport-filter" className="sr-only">
                Filter by sport or discipline
              </label>
              <select
                id="sport-filter"
                value={sportFilter}
                onChange={(e) => setSportFilter(e.target.value)}
                className="min-h-[38px] px-3 py-2 text-xs font-medium bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Sports / Disciplines</option>
                {subcategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>

              <label htmlFor="date-filter" className="sr-only">
                Filter by date
              </label>
              <select
                id="date-filter"
                value={dateFilter}
                onChange={(e) =>
                  setDateFilter(
                    e.target.value as
                      | 'All'
                      | '2026-12-02'
                      | '2026-12-03'
                      | '2026-12-09',
                  )
                }
                className="min-h-[38px] px-3 py-2 text-xs font-medium bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Dates</option>
                <option value="2026-12-02">2 Dec — Team Sports Day 1</option>
                <option value="2026-12-03">3 Dec — Team Sports Day 2</option>
                <option value="2026-12-09">9 Dec — Athletics Finale</option>
              </select>

              <label htmlFor="venue-filter" className="sr-only">
                Filter by venue
              </label>
              <select
                id="venue-filter"
                value={venueFilter}
                onChange={(e) => setVenueFilter(e.target.value)}
                className="min-h-[38px] px-3 py-2 text-xs font-medium bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Venues</option>
                {data.venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
                <option value="TBA">Venue: {TBA_LABEL}</option>
              </select>

              <label htmlFor="team-filter" className="sr-only">
                Filter by house team
              </label>
              <select
                id="team-filter"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                className="min-h-[38px] px-3 py-2 text-xs font-medium bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Houses / Teams</option>
                {data.houses.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.group})
                  </option>
                ))}
              </select>

              <label htmlFor="status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'All' | EventStatus)
                }
                className="min-h-[38px] px-3 py-2 text-xs font-medium bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="live">Live</option>
                <option value="completed">Completed</option>
                <option value="canceled">Canceled / Postponed</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-[#4A4458] font-mono tabular-nums">
            Showing {filteredEvents.length} of {data.events.length} confirmed events
            (filters synced in URL)
          </p>

          {filteredEvents.length === 0 ? (
            <div className="bg-[#F4F0FA] p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#14101F]">
                No events match your current search or filter selection
              </p>
              <p className="text-sm text-[#4A4458]">
                Try clearing one or more filters to browse all 25 Invictus 2.0 events.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setGenderFilter('All');
                  setCategoryFilter('All');
                  setSportFilter('All');
                  setDateFilter('All');
                  setVenueFilter('All');
                  setTeamFilter('All');
                  setStatusFilter('All');
                }}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold bg-[#FFFFFF] text-[#553C9A] hover:bg-[#E4DEF0] cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="bg-[#FFFFFF] overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Event &amp; Format</th>
                    <th className="py-3 px-4 font-semibold">Division</th>
                    <th className="py-3 px-4 font-semibold">Date, Time &amp; Venue</th>
                    <th className="py-3 px-4 font-semibold">Participants &amp; Scale</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvents.map((ev) => {
                    const scale = data.scoringConfig.scoring[ev.scoring_category];
                    const isFollowed = followedEventIds.includes(ev.event_id);
                    const resultCount = data.publishedResults.filter(
                      (r) => r.event_id === ev.event_id,
                    ).length;

                    return (
                      <tr
                        key={ev.event_id}
                        className="even:bg-[#F4F0FA]/45 hover:bg-[#F4F0FA] transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectEvent(ev)}
                            className="text-left group cursor-pointer"
                          >
                            <p className="font-semibold text-[#14101F] group-hover:text-[#553C9A] group-hover:underline">
                              {ev.displayName ?? ev.event_name}
                            </p>
                            <p className="text-xs text-[#4A4458] mt-0.5">
                              {ev.category} · {ev.subcategory} · Coordinator: {TBA_LABEL}
                            </p>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-[#4A4458] whitespace-nowrap">
                          {ev.gender_group}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-mono tabular-nums text-xs text-[#14101F]">
                            {ev.date} · {formatOfficialTime(ev.startTime)}
                          </p>
                          <p className="text-xs text-[#4A4458] mt-0.5">
                            {getVenueLabel(ev.venueId)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#4A4458] whitespace-nowrap">
                          <p className="font-medium text-[#14101F]">
                            {formatParticipantsLabel(ev)}
                          </p>
                          <span className="block font-mono text-[11px] text-[#4A4458]">
                            {data.scoringConfig.status === 'TBA'
                              ? `Points: ${TBA_LABEL}`
                              : `Pts: ${scale['1']}/${scale['2']}/${scale['3']}/0${
                                  data.scoringConfig.status === 'DEMO'
                                    ? ' (DEMO)'
                                    : ''
                                }`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              ev.status === 'live'
                                ? 'text-red-800'
                                : ev.status === 'completed'
                                  ? 'text-emerald-900'
                                  : ev.status === 'canceled'
                                    ? 'text-[#553C9A]'
                                    : 'text-[#4A4458]'
                            }`}
                          >
                            {ev.status === 'live'
                              ? liveFresh
                                ? 'LIVE'
                                : 'In progress'
                              : ev.status === 'canceled'
                                ? 'Postponed / Canceled'
                                : ev.status[0].toUpperCase() + ev.status.slice(1)}
                          </span>
                          {resultCount > 0 && (
                            <span className="block text-[#553C9A] font-mono">
                              {resultCount} published
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleFollow(ev.event_id)}
                              aria-label={
                                isFollowed
                                  ? `Remove ${ev.event_name} (${ev.gender_group}) from My Planner`
                                  : `Save ${ev.event_name} (${ev.gender_group}) to My Planner`
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                                isFollowed
                                  ? 'bg-[#553C9A] text-[#FFFFFF]'
                                  : 'bg-[#F4F0FA] text-[#4A4458] hover:bg-[#E4DEF0] hover:text-[#14101F]'
                              }`}
                            >
                              {isFollowed ? (
                                <>
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                  Saved
                                </>
                              ) : (
                                <>
                                  <Bookmark className="w-3.5 h-3.5" />
                                  Follow
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectEvent(ev)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#553C9A] hover:underline cursor-pointer"
                            >
                              Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: CONFIRMED FOOTBALL & CRICKET BRACKETS */}
      {subTab === 'brackets' && (
        <div className="space-y-8">
          {renderBracketCard(
            'Boys’ Football Knockout Bracket',
            footballBracket,
            footballPlacements,
          )}
          {renderBracketCard(
            'Boys’ Cricket Knockout Bracket',
            cricketBracket,
            cricketPlacements,
          )}
        </div>
      )}

      {/* SUBTAB 3: HOUSES & TEAMS DIRECTORY */}
      {subTab === 'teams' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.houses.map((house) => {
              const standing = data.standings.championshipTable.find(
                (s) => s.houseId === house.id,
              );
              const approvedCount = data.entries.filter(
                (e) => e.houseId === house.id && e.approved && !e.isDemo,
              ).length;
              const demoCount = data.entries.filter(
                (e) => e.houseId === house.id && e.isDemo,
              ).length;
              const isFollowed = followedHouseIds.includes(house.id);

              return (
                <article
                  key={house.id}
                  className="bg-[#F4F0FA] p-6 sm:p-8 flex flex-col justify-between gap-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <HouseCrest house={house} size="lg" />
                      <div>
                        <p className="text-xs font-mono text-[#4A4458]">
                          {house.group} · Official Colour: {house.colourName} (approx. {house.brandHex})
                        </p>
                        <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-0.5">
                          {house.name}
                        </h2>
                        <p className="text-xs text-[#4A4458] mt-1">
                          Captain / Coordinator: {TBA_LABEL}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#553C9A]">
                      {standing
                        ? standing.isJointRank
                          ? `=${standing.rank}`
                          : `#${standing.rank}`
                        : '—'}
                    </span>
                  </div>

                  <p className="text-sm text-[#4A4458] leading-relaxed">
                    Official competing contingent in Invictus 2.0 — Sports Day
                    2026 across all 25 confirmed Athletics and Team Sports
                    disciplines.
                  </p>

                  <div className="grid grid-cols-3 gap-3 p-4 bg-[#FFFFFF] text-xs">
                    <div>
                      <p className="text-[#4A4458]">Points</p>
                      <p className="font-mono text-base font-bold text-[#14101F] mt-0.5">
                        {data.scoringConfig.status === 'TBA'
                          ? TBA_LABEL
                          : formatPoints(standing?.totalPoints ?? 0)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#4A4458]">Medals (G/S/B)</p>
                      <p className="font-mono text-base font-bold text-[#14101F] mt-0.5">
                        {standing
                          ? `${standing.gold}/${standing.silver}/${standing.bronze}`
                          : '0/0/0'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#4A4458]">Entries</p>
                      <p className="font-mono text-base font-bold text-[#14101F] mt-0.5">
                        {approvedCount}
                        {demoCount > 0 && (
                          <span className="text-[11px] font-semibold text-[#553C9A] ml-1">
                            (+{demoCount} DEMO)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleFollowHouse(house.id)}
                      aria-label={
                        isFollowed
                          ? `Stop following ${house.name} in Planner`
                          : `Follow ${house.name} in Planner`
                      }
                      className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        isFollowed
                          ? 'bg-[#553C9A] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] text-[#4A4458] hover:bg-[#E4DEF0] hover:text-[#14101F]'
                      }`}
                    >
                      {isFollowed ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          Following in Planner
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          Follow House
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectHouse(house)}
                      aria-label={`Open ${house.name} full house profile`}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Open Full House Profile
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 4: ATHLETE PROFILES & REGISTERED ENTRIES */}
      {subTab === 'athletes' && (
        <div className="space-y-6">
          <div className="p-4 sm:p-5 bg-[#F4F0FA] text-sm text-[#4A4458]">
            <strong className="text-[#14101F]">Data Transparency &amp; Photo Consent Notice:</strong>{' '}
            Official participant rosters are published here only after organiser
            verification. Sample athletes labelled <strong className="text-[#14101F]">DEMO · Sample</strong>{' '}
            are supplied from the official developer demo kit for testing and
            never contribute to official standings. Athlete portraits are shown
            only with verified consent; no private phone numbers or addresses
            are stored or displayed.
          </div>

          <div className="bg-[#F4F0FA] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#14101F]">
              Follow Houses in My Planner (no login needed):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {data.houses.map((h) => {
                const followed = followedHouseIds.includes(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onToggleFollowHouse(h.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      followed
                        ? 'bg-[#553C9A] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] text-[#4A4458] hover:bg-[#E4DEF0] hover:text-[#14101F]'
                    }`}
                  >
                    {followed ? (
                      <BookmarkCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5" />
                    )}
                    {h.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[#F4F0FA] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#553C9A] absolute left-3 top-1/2 -translate-y-1/2" />
                <label htmlFor="athlete-search" className="sr-only">
                  Search athletes by name
                </label>
                <input
                  id="athlete-search"
                  type="search"
                  value={athleteSearch}
                  onChange={(e) => setAthleteSearch(e.target.value)}
                  placeholder="Search athletes by name..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-[#FFFFFF] overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setAthleteHouseFilter('All')}
                  className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    athleteHouseFilter === 'All'
                      ? 'bg-[#553C9A] text-[#FFFFFF]'
                      : 'text-[#4A4458] hover:text-[#14101F]'
                  }`}
                >
                  All Houses
                </button>
                {data.houses.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setAthleteHouseFilter(h.id)}
                    className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      athleteHouseFilter === h.id
                        ? 'bg-[#553C9A] text-[#FFFFFF]'
                        : 'text-[#4A4458] hover:text-[#14101F]'
                    }`}
                  >
                    {h.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <label htmlFor="athlete-sport-filter" className="sr-only">
                Filter athletes by sport
              </label>
              <select
                id="athlete-sport-filter"
                value={athleteSportFilter}
                onChange={(e) => setAthleteSportFilter(e.target.value)}
                className="min-h-[38px] px-3 py-2 text-xs font-medium bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Sports</option>
                <option value="Athletics">Athletics</option>
                <option value="Team Sports">Team Sports</option>
                {subcategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>

              <label htmlFor="athlete-event-filter" className="sr-only">
                Filter athletes by event
              </label>
              <select
                id="athlete-event-filter"
                value={athleteEventFilter}
                onChange={(e) => setAthleteEventFilter(e.target.value)}
                className="min-h-[38px] px-3 py-2 text-xs font-medium bg-[#FFFFFF] text-[#14101F] max-w-xs focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Events</option>
                {data.events.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    {ev.displayName ?? ev.event_name} ({ev.gender_group})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="bg-[#F4F0FA] p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#14101F]">
                No athletes match your current search or filter criteria
              </p>
              <p className="text-sm text-[#4A4458]">
                Try adjusting the house, sport, event, or name filter to view registered entries.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAthleteSearch('');
                  setAthleteHouseFilter('All');
                  setAthleteSportFilter('All');
                  setAthleteEventFilter('All');
                }}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold bg-[#FFFFFF] text-[#553C9A] hover:bg-[#E4DEF0] cursor-pointer"
              >
                Reset Athlete Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredEntries.map((entry) => {
                const house = data.houses.find((h) => h.id === entry.houseId)!;
                const enteredEvents = entry.eventIds
                  .map((id) => data.events.find((e) => e.event_id === id))
                  .filter(Boolean) as SportEvent[];
                const athleteResults = data.publishedResults.filter(
                  (r) =>
                    r.participant_id === entry.id ||
                    r.competitor_or_team.toLowerCase() ===
                      entry.displayName.toLowerCase(),
                );

                return (
                  <article
                    key={entry.id}
                    className="bg-[#F4F0FA] p-6 space-y-4 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => onSelectAthlete(entry)}
                        className="flex items-center gap-3.5 text-left group cursor-pointer"
                      >
                        <HouseCrest house={house} size="md" />
                        <div>
                          <p className="text-xs text-[#4A4458]">
                            {house.name} ({house.group}) · {entry.genderCategory} ·{' '}
                            <span className="font-mono">{entry.id}</span>
                          </p>
                          <h3 className="text-lg font-bold text-[#14101F] group-hover:text-[#553C9A] group-hover:underline mt-0.5">
                            {entry.displayName}
                          </h3>
                          {entry.squadRole && (
                            <p className="text-xs text-[#4A4458]">{entry.squadRole}</p>
                          )}
                        </div>
                      </button>
                      <span
                        className={`text-xs font-mono shrink-0 ${
                          entry.isDemo
                            ? 'px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-bold'
                            : 'text-[#4A4458]'
                        }`}
                      >
                        {entry.isDemo ? 'DEMO · Sample' : 'Approved Entry'}
                      </span>
                    </div>

                    <div className="p-4 bg-[#FFFFFF] space-y-2 text-xs">
                      <p className="font-semibold text-[#14101F]">Entered Events</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[#4A4458]">
                        {enteredEvents.map((ev) => (
                          <button
                            key={ev.event_id}
                            type="button"
                            onClick={() => onSelectEvent(ev)}
                            className="text-[#553C9A] hover:underline cursor-pointer"
                          >
                            {ev.displayName ?? ev.event_name} ({ev.gender_group})
                          </button>
                        ))}
                      </div>

                      {athleteResults.length > 0 && (
                        <div className="pt-2">
                          <p className="font-semibold text-[#14101F]">
                            Approved Performances
                          </p>
                          {athleteResults.map((res) => (
                            <p
                              key={res.result_id}
                              className="font-mono text-[#4A4458] mt-0.5"
                            >
                              Pos {res.position ?? res.result_status} · {res.performance} ·{' '}
                              {res.medal_award !== 'none'
                                ? `${res.medal_award.toUpperCase()} medal`
                                : 'No medal'}
                            </p>
                          ))}
                        </div>
                      )}

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => onSelectAthlete(entry)}
                          className="text-xs font-semibold text-[#553C9A] hover:underline cursor-pointer"
                        >
                          Open Athlete Profile →
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
