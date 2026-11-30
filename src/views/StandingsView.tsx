import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  FileEdit,
  Printer,
  Search,
} from 'lucide-react';
import { formatVerifiedUpdate } from '../domain/liveCoverage';
import { TBA_LABEL } from '../domain/officialValues';
import {
  computeFilteredStandings,
  formatPoints,
  type StandingsScopeFilter,
} from '../domain/scoringEngine';
import type { PublicBootstrapPayload } from '../domain/types';
import { HouseCrest } from '../components/HouseCrest';

export type StandingsTab = 'points' | 'medals' | 'results' | 'records' | 'rules';

interface StandingsViewProps {
  data: PublicBootstrapPayload;
  initialSubTab?: StandingsTab;
}

type ScopePreset =
  | 'overall'
  | 'day-1'
  | 'day-2'
  | 'day-3'
  | 'athletics'
  | 'team';

const SCOPE_PRESETS: Array<{
  id: ScopePreset;
  label: string;
  filter: StandingsScopeFilter;
}> = [
  { id: 'overall', label: 'Overall Edition', filter: {} },
  { id: 'day-1', label: 'Day 1 (2 Dec)', filter: { date: '2026-12-02' } },
  { id: 'day-2', label: 'Day 2 (3 Dec)', filter: { date: '2026-12-03' } },
  { id: 'day-3', label: 'Day 3 (9 Dec)', filter: { date: '2026-12-09' } },
  { id: 'athletics', label: 'Athletics Only', filter: { category: 'Athletics' } },
  { id: 'team', label: 'Team Sports Only', filter: { category: 'Team Sports' } },
];

export function StandingsView({
  data,
  initialSubTab = 'points',
}: StandingsViewProps) {
  const [subTab, setSubTab] = useState<StandingsTab>(initialSubTab);
  const [scopePreset, setScopePreset] = useState<ScopePreset>('overall');
  const [showDemoSamples, setShowDemoSamples] = useState(false);

  // Published Results filters
  const [resSportFilter, setResSportFilter] = useState<string>('All');
  const [resEventFilter, setResEventFilter] = useState<string>('All');
  const [resDateFilter, setResDateFilter] = useState<string>('All');
  const [resHouseFilter, setResHouseFilter] = useState<string>('All');
  const [resAthleteQuery, setResAthleteQuery] = useState<string>('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const scoringStatus = data.scoringConfig.status;
  const lastUpdatedLabel = formatVerifiedUpdate(data.settings.dataFreshnessAt);

  const activeScope = SCOPE_PRESETS.find((s) => s.id === scopePreset) ?? SCOPE_PRESETS[0];

  const scopedStandings = useMemo(() => {
    if (scopePreset === 'overall') {
      return data.standings;
    }
    return computeFilteredStandings(
      data.houses,
      data.events,
      data.publishedResults,
      data.scoringConfig,
      activeScope.filter,
    );
  }, [
    scopePreset,
    activeScope.filter,
    data.standings,
    data.houses,
    data.events,
    data.publishedResults,
    data.scoringConfig,
  ]);

  const filteredPublishedResults = useMemo(() => {
    const q = resAthleteQuery.trim().toLowerCase();
    return data.publishedResults.filter((res) => {
      const ev = data.events.find((e) => e.event_id === res.event_id);
      if (
        resSportFilter !== 'All' &&
        ev?.category !== resSportFilter &&
        ev?.subcategory !== resSportFilter
      ) {
        return false;
      }
      if (resEventFilter !== 'All' && res.event_id !== resEventFilter) {
        return false;
      }
      if (resDateFilter !== 'All' && ev?.date !== resDateFilter) {
        return false;
      }
      if (resHouseFilter !== 'All' && res.house_id !== resHouseFilter) {
        return false;
      }
      if (q) {
        const hay = `${res.competitor_or_team} ${ev?.event_name ?? ''} ${res.performance}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data.publishedResults,
    data.events,
    resSportFilter,
    resEventFilter,
    resDateFilter,
    resHouseFilter,
    resAthleteQuery,
  ]);

  const subcategories = useMemo(
    () => Array.from(new Set(data.events.map((e) => e.subcategory))).sort(),
    [data.events],
  );

  const getEventName = (eventId: string) => {
    const ev = data.events.find((e) => e.event_id === eventId);
    return ev ? `${ev.displayName ?? ev.event_name} (${ev.gender_group})` : eventId;
  };

  const getHouseName = (houseId: string) =>
    data.houses.find((h) => h.id === houseId)?.name ?? houseId;

  const maxPoints = Math.max(
    1,
    ...scopedStandings.championshipTable.map((h) => h.totalPoints),
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 pb-20">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-2">
        <div>
          <p className="text-xs font-medium lowercase text-[#553C9A]">
            Confirmed Scoring Scheme v2.0 ·{' '}
            {data.settings.standingsFinalised
              ? 'Official Finalised Championship Standings'
              : 'Provisional Standings — Subject to Final Sports Committee Sign-Off'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14101F] mt-1">
            Standings, Medals, Results &amp; Records
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 no-print max-w-full">
          <div
            role="tablist"
            aria-label="Standings sections"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F0FA] max-w-full"
          >
            {(
              [
                { id: 'points', label: 'Championship Points' },
                { id: 'medals', label: 'Separate Medal Table' },
                {
                  id: 'results',
                  label: `Official Results (${data.publishedResults.length})`,
                },
                { id: 'records', label: 'Verified Records' },
                { id: 'rules', label: 'Scoring Guide v2.0' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={subTab === tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[40px] px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[#553C9A] text-[#FFFFFF]'
                    : 'text-[#4A4458] hover:text-[#14101F] hover:bg-[#FFFFFF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-[#553C9A]" />
            Print Sheet
          </button>
        </div>
      </div>

      {/* Scoring Scheme Status Notice */}
      {scoringStatus === 'TBA' && (
        <div className="p-4 sm:p-5 bg-[#F4F0FA] text-sm text-[#14101F]">
          <strong className="text-[#553C9A]">Points: {TBA_LABEL}</strong> — No official points scheme
          is active yet. The Separate Medal Table continues to count Gold,
          Silver, and Bronze medals strictly from published results.
        </div>
      )}
      {scoringStatus === 'DEMO' && (
        <div className="p-4 sm:p-5 bg-[#F4F0FA] text-sm text-[#14101F]">
          <span className="inline-block px-2 py-0.5 mr-2 bg-[#FCB632] text-[#14101F] font-mono text-xs font-bold uppercase">
            DEMO
          </span>
          <strong>DEMO Scoring Scheme Active:</strong> Championship points shown
          below use a test/demonstration scoring scheme and are not official
          points until confirmed by the Sports Committee.
        </div>
      )}

      {/* Provisional Status Notice */}
      {!data.settings.standingsFinalised && (
        <div className="p-4 sm:p-5 bg-[#F4F0FA] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
          <p className="text-[#4A4458]">
            <strong className="text-[#14101F]">Provisional Indicator:</strong> Standings reflect only{' '}
            <strong className="text-[#14101F]">approved and published</strong> official results. Draft,
            submitted, approved-not-published, returned, unpublished, and DEMO
            scores contribute <strong className="text-[#14101F]">0 points and 0 medals</strong>.
          </p>
          <span className="font-mono text-xs text-[#553C9A] whitespace-nowrap">
            Last verified update {lastUpdatedLabel}
          </span>
        </div>
      )}

      {/* Scope Filter Strip for Points & Medals (Overall / By Day / By Sport) */}
      {(subTab === 'points' || subTab === 'medals') && (
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-1.5">
            {SCOPE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setScopePreset(preset.id)}
                className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  scopePreset === preset.id
                    ? 'bg-[#553C9A] text-[#FFFFFF]'
                    : 'bg-[#F4F0FA] text-[#4A4458] hover:bg-[#E4DEF0] hover:text-[#14101F]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#4A4458]">
            Tie rule: equal totals share joint ranks (=1, =2) and are never broken alphabetically.
          </p>
        </div>
      )}

      {/* SUBTAB 1: OVERALL HOUSE CHAMPIONSHIP POINTS TABLE */}
      {subTab === 'points' && (
        <div className="space-y-10">
          <section className="bg-[#FFFFFF] overflow-x-auto space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
                  House Championship Points — {activeScope.label}
                  {scoringStatus === 'DEMO' ? ' (DEMO)' : ''}
                </h2>
                <p className="text-xs text-[#4A4458] mt-1">
                  {scoringStatus === 'TBA'
                    ? `Points: ${TBA_LABEL}. Medal counts are tracked separately in the Medal Table.`
                    : 'Determined strictly by published championship points. Medals are displayed separately.'}
                </p>
              </div>
              <p className="text-xs font-mono text-[#553C9A]">
                Last verified update: {lastUpdatedLabel}
              </p>
            </div>

            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-semibold">Rank</th>
                  <th className="py-3 px-4 font-semibold">House</th>
                  <th className="py-3 px-4 font-semibold text-right">Individual</th>
                  <th className="py-3 px-4 font-semibold text-right">Badminton</th>
                  <th className="py-3 px-4 font-semibold text-right">Relays</th>
                  <th className="py-3 px-4 font-semibold text-right">Team Sports</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Points</th>
                </tr>
              </thead>
              <tbody>
                {scopedStandings.championshipTable.map((row) => {
                  const house = data.houses.find((h) => h.id === row.houseId)!;
                  const isClearLeader =
                    row.rank === 1 && !row.isJointRank && row.totalPoints > 0;
                  const barPct =
                    row.totalPoints > 0
                      ? Math.max(4, Math.round((row.totalPoints / maxPoints) * 100))
                      : 0;
                  return (
                    <tr
                      key={row.houseId}
                      className={isClearLeader ? 'bg-[#F4F0FA]' : 'even:bg-[#F4F0FA]/45'}
                    >
                      <td className="py-4 px-4 font-mono tabular-nums font-semibold text-[#14101F]">
                        <span className="inline-flex items-center gap-1.5">
                          {row.isJointRank ? `=${row.rank}` : row.rank}
                          {isClearLeader && (
                            <Crown
                              className="w-3.5 h-3.5 text-[#553C9A]"
                              aria-label="Current Leader"
                            />
                          )}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <HouseCrest house={house} size="sm" />
                          <div className="min-w-[140px]">
                            <p className="font-semibold text-[#14101F]">
                              {row.houseName}
                              {isClearLeader && (
                                <span className="ml-2 inline-block px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] text-[10px] font-mono font-bold uppercase">
                                  Leader
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#4A4458]">
                              {row.group} · {row.colourName}
                            </p>
                            <div className="mt-1.5 h-1.5 w-32 bg-[#F4F0FA] overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${barPct}%`,
                                  backgroundColor:
                                    house.id === 'group-b'
                                      ? '#78716C'
                                      : house.brandHex,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#4A4458]">
                        {scoringStatus === 'TBA'
                          ? 'TBA'
                          : formatPoints(row.breakdown.individual)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#4A4458]">
                        {scoringStatus === 'TBA'
                          ? 'TBA'
                          : formatPoints(row.breakdown.badminton)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#4A4458]">
                        {scoringStatus === 'TBA'
                          ? 'TBA'
                          : formatPoints(row.breakdown.relay)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#4A4458]">
                        {scoringStatus === 'TBA'
                          ? 'TBA'
                          : formatPoints(row.breakdown.team)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-lg font-bold text-[#14101F]">
                        {scoringStatus === 'TBA'
                          ? TBA_LABEL
                          : formatPoints(row.totalPoints)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Event-by-Event Transparent Score Breakdown */}
          <section className="bg-[#FFFFFF] overflow-x-auto space-y-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
                Event-by-Event Score Breakdown ({activeScope.label})
              </h2>
              <p className="text-xs text-[#4A4458] mt-1">
                Every house total above is the exact sum of these approved event contributions.
              </p>
            </div>

            {scopedStandings.eventBreakdowns.length === 0 ? (
              <div className="p-8 bg-[#F4F0FA] text-center text-sm text-[#4A4458]">
                No approved scoring events have been published in this view yet.
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Event</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold text-right">PATRIOT</th>
                    <th className="py-3 px-4 font-semibold text-right">EMIZANO</th>
                    <th className="py-3 px-4 font-semibold text-right">ROZARIO</th>
                    <th className="py-3 px-4 font-semibold text-right">CATALONIA</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedStandings.eventBreakdowns.map((ev) => (
                    <tr key={ev.eventId} className="even:bg-[#F4F0FA]/45">
                      <td className="py-3.5 px-4 font-medium text-[#14101F]">
                        {ev.eventName}{' '}
                        <span className="text-xs text-[#4A4458]">
                          ({ev.genderGroup})
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs capitalize text-[#4A4458]">
                        {ev.scoringCategory}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#14101F]">
                        {formatPoints(ev.pointsByHouse['group-a'])}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#14101F]">
                        {formatPoints(ev.pointsByHouse['group-b'])}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#14101F]">
                        {formatPoints(ev.pointsByHouse['group-c'])}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#14101F]">
                        {formatPoints(ev.pointsByHouse['group-d'])}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}

      {/* SUBTAB 2: SEPARATE MEDAL TABLE */}
      {subTab === 'medals' && (
        <section className="bg-[#FFFFFF] overflow-x-auto space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#14101F]">
                Separate House Medal Table — {activeScope.label}
              </h2>
              <p className="text-xs text-[#4A4458] mt-1">
                Counts Gold, Silver, and Bronze from published official results
                only. Points are separate. Tied houses share a joint rank (=1)
                and are never broken alphabetically.
              </p>
            </div>
            <p className="text-xs font-mono text-[#553C9A]">
              Last verified update: {lastUpdatedLabel}
            </p>
          </div>

          <table className="w-full text-sm text-left">
            <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-semibold">Rank</th>
                <th className="py-3 px-4 font-semibold">House</th>
                <th className="py-3 px-4 font-semibold text-right">Gold</th>
                <th className="py-3 px-4 font-semibold text-right">Silver</th>
                <th className="py-3 px-4 font-semibold text-right">Bronze</th>
                <th className="py-3 px-4 font-semibold text-right">Total Medals</th>
                <th className="py-3 px-4 font-semibold text-right">Points (Separate)</th>
              </tr>
            </thead>
            <tbody>
              {scopedStandings.medalTable.map((row) => {
                const house = data.houses.find((h) => h.id === row.houseId)!;
                const isClearLeader =
                  row.rank === 1 && !row.isJointRank && row.totalMedals > 0;
                return (
                  <tr
                    key={row.houseId}
                    className={isClearLeader ? 'bg-[#F4F0FA]' : 'even:bg-[#F4F0FA]/45'}
                  >
                    <td className="py-4 px-4 font-mono tabular-nums font-semibold text-[#14101F]">
                      <span className="inline-flex items-center gap-1.5">
                        {row.isJointRank ? `=${row.rank}` : row.rank}
                        {isClearLeader && (
                          <Crown
                            className="w-3.5 h-3.5 text-[#553C9A]"
                            aria-label="Medal Table Leader"
                          />
                        )}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <HouseCrest house={house} size="sm" />
                        <div>
                          <p className="font-semibold text-[#14101F]">
                            {row.houseName}
                            {isClearLeader && (
                              <span className="ml-2 inline-block px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] text-[10px] font-mono font-bold uppercase">
                                Leader
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[#4A4458]">
                            {row.group} · {row.colourName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums font-bold text-[#553C9A]">
                      {row.gold}
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums font-semibold text-[#4A4458]">
                      {row.silver}
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums font-semibold text-[#4A4458]">
                      {row.bronze}
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums font-bold text-[#14101F]">
                      {row.totalMedals}
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[#4A4458]">
                      {scoringStatus === 'TBA'
                        ? `Points: ${TBA_LABEL}`
                        : `${formatPoints(row.totalPoints)} pts${scoringStatus === 'DEMO' ? ' (DEMO)' : ''}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* SUBTAB 3: PUBLISHED OFFICIAL RESULTS (with full filters, icon+text status & correction notes) */}
      {subTab === 'results' && (
        <div className="space-y-6">
          <div className="bg-[#F4F0FA] p-4 sm:p-5 space-y-3 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#4A4458] absolute left-3 top-1/2 -translate-y-1/2" />
                <label htmlFor="results-athlete-search" className="sr-only">
                  Search published results by athlete or competitor
                </label>
                <input
                  id="results-athlete-search"
                  type="search"
                  value={resAthleteQuery}
                  onChange={(e) => setResAthleteQuery(e.target.value)}
                  placeholder="Search by athlete, team, or mark..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs bg-[#FFFFFF] text-[#14101F] placeholder:text-[#4A4458]/70 focus:outline-2 focus:outline-[#553C9A]"
                />
              </div>

              <select
                aria-label="Filter results by sport"
                value={resSportFilter}
                onChange={(e) => setResSportFilter(e.target.value)}
                className="min-h-[40px] px-3 py-2 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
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

              <select
                aria-label="Filter results by event"
                value={resEventFilter}
                onChange={(e) => setResEventFilter(e.target.value)}
                className="min-h-[40px] px-3 py-2 text-xs bg-[#FFFFFF] text-[#14101F] max-w-[210px] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Events</option>
                {data.events.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    {ev.displayName ?? ev.event_name} ({ev.gender_group})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter results by date"
                value={resDateFilter}
                onChange={(e) => setResDateFilter(e.target.value)}
                className="min-h-[40px] px-3 py-2 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Dates</option>
                <option value="2026-12-02">2 Dec 2026</option>
                <option value="2026-12-03">3 Dec 2026</option>
                <option value="2026-12-09">9 Dec 2026</option>
              </select>

              <select
                aria-label="Filter results by house"
                value={resHouseFilter}
                onChange={(e) => setResHouseFilter(e.target.value)}
                className="min-h-[40px] px-3 py-2 text-xs bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
              >
                <option value="All">All Houses</option>
                {data.houses.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowDemoSamples((prev) => !prev)}
                className="min-h-[40px] px-3 py-2 text-xs font-semibold bg-[#FFFFFF] text-[#553C9A] hover:bg-[#E4DEF0] cursor-pointer"
              >
                {showDemoSamples
                  ? 'Hide DEMO Samples'
                  : `Inspect DEMO Samples (${data.demoResults.length})`}
              </button>
            </div>
          </div>

          <section className="bg-[#FFFFFF] overflow-x-auto">
            {filteredPublishedResults.length === 0 ? (
              <div className="p-10 bg-[#F4F0FA] text-center space-y-2">
                <p className="text-base font-semibold text-[#14101F]">
                  {data.publishedResults.length === 0
                    ? 'No official results published yet'
                    : 'No published results match your filters'}
                </p>
                <p className="text-sm text-[#4A4458] max-w-lg mx-auto">
                  Results follow the mandatory approval lifecycle: Draft →
                  Submitted → Approved → Published. Draft, submitted, approved,
                  returned, and unpublished results remain hidden until verified.
                </p>
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Event</th>
                    <th className="py-3 px-4 font-semibold">Competitor / Team</th>
                    <th className="py-3 px-4 font-semibold">House</th>
                    <th className="py-3 px-4 font-semibold text-right">Pos / Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Mark / Score</th>
                    <th className="py-3 px-4 font-semibold text-right">Medal</th>
                    <th className="py-3 px-4 font-semibold text-right">Verification &amp; Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPublishedResults.map((res) => {
                    const latestCorrection = [...(res.reviewHistory ?? [])]
                      .reverse()
                      .find((h) => h.action === 'corrected' && h.reason);
                    return (
                      <tr key={res.result_id} className="even:bg-[#F4F0FA]/45">
                        <td className="py-3.5 px-4 font-medium text-[#14101F]">
                          {getEventName(res.event_id)}
                        </td>
                        <td className="py-3.5 px-4 text-[#14101F]">
                          {res.competitor_or_team}
                        </td>
                        <td className="py-3.5 px-4 text-[#4A4458]">
                          {getHouseName(res.house_id)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#14101F]">
                          {res.result_status === 'FINISHED'
                            ? res.position
                            : res.result_status}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#14101F]">
                          {res.performance}
                        </td>
                        <td className="py-3.5 px-4 text-right capitalize text-[#4A4458]">
                          {res.medal_award === 'none' ? '—' : res.medal_award}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs">
                          {res.revision > 1 ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[#553C9A] font-semibold">
                              <FileEdit className="w-3.5 h-3.5" />
                              Corrected Rev {res.revision}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-emerald-900 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Official
                            </span>
                          )}
                          {latestCorrection?.reason && (
                            <p className="text-[11px] text-[#4A4458] mt-0.5">
                              Note: {latestCorrection.reason}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>

          {showDemoSamples && (
            <section className="bg-[#F4F0FA] p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-xs font-medium text-[#553C9A]">
                  <span className="inline-block px-1.5 py-0.5 mr-2 bg-[#FCB632] text-[#14101F] font-mono font-bold">
                    DEMO
                  </span>
                  <span className="lowercase">Demonstration Data — Not Official · 0 Championship Points</span>
                </p>
                <h3 className="font-display text-2xl font-extrabold text-[#14101F] mt-1">
                  Developer Kit Sample Result Records ({data.demoResults.length})
                </h3>
              </div>

              <div className="bg-[#FFFFFF] overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#E4DEF0]/60 text-[#4A4458] text-xs uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Result ID</th>
                      <th className="py-2.5 px-4 font-semibold">Event</th>
                      <th className="py-2.5 px-4 font-semibold">Competitor</th>
                      <th className="py-2.5 px-4 font-semibold">House</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Performance</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Workflow State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.demoResults.map((res) => (
                      <tr key={res.result_id} className="even:bg-[#F4F0FA]/50">
                        <td className="py-3 px-4 font-mono text-xs text-[#4A4458]">{res.result_id}</td>
                        <td className="py-3 px-4 text-[#14101F]">{getEventName(res.event_id)}</td>
                        <td className="py-3 px-4 text-[#14101F]">{res.competitor_or_team}</td>
                        <td className="py-3 px-4 text-[#4A4458]">{getHouseName(res.house_id)}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14101F]">
                          {res.performance}
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-[#553C9A] font-mono font-semibold capitalize">
                          DEMO · {res.workflow_status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* SUBTAB 4: VERIFIED RECORDS (never invented) */}
      {subTab === 'records' && (
        <section className="bg-[#F4F0FA] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <Award className="w-6 h-6 text-[#553C9A]" />
            <div>
              <p className="text-xs font-medium lowercase text-[#553C9A]">
                Verified Championship &amp; Meet Records
              </p>
              <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                Official Sports Day Records Ledger
              </h2>
            </div>
          </div>

          <div className="p-6 bg-[#FFFFFF] space-y-2 text-sm">
            <p className="font-semibold text-[#14101F]">
              No verified meet records published yet ({TBA_LABEL})
            </p>
            <p className="text-[#4A4458] leading-relaxed max-w-2xl">
              Per Invictus 2.0 integrity rules, historical or all-time records are
              never fabricated. Verified records will appear here once supplied
              by the Sports Committee or confirmed from approved 2026 published
              performances.
            </p>
          </div>
        </section>
      )}

      {/* SUBTAB 5: OFFICIAL CONFIRMED SCORING GUIDE v2.0 */}
      {subTab === 'rules' && (
        <div className="space-y-6">
          <section className="bg-[#F4F0FA] p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs font-medium lowercase text-[#553C9A]">
                Developer Reference Specification · Version 2.0 · 28 November 2026
              </p>
              <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-1">
                Confirmed House Championship Points &amp; Medal Rules
              </h2>
            </div>

            <div className="overflow-x-auto bg-[#FFFFFF]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#553C9A] text-[#FFFFFF] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Final Position</th>
                    <th className="py-3 px-4 font-semibold text-right">
                      Individual Athletics / All Badminton Formats
                    </th>
                    <th className="py-3 px-4 font-semibold text-right">
                      Relay Events (4×100 m, 4×400 m)
                    </th>
                    <th className="py-3 px-4 font-semibold text-right">
                      Other Team Sports (Football, Cricket, Kho-Kho)
                    </th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums text-[#14101F]">
                  {(['1', '2', '3', '4'] as const).map((pos) => (
                    <tr key={pos} className="even:bg-[#F4F0FA]/60">
                      <td className="py-3 px-4 font-sans font-semibold text-[#14101F]">
                        {pos === '1'
                          ? '1st Place'
                          : pos === '2'
                            ? '2nd Place'
                            : pos === '3'
                              ? '3rd Place'
                              : '4th Place or below'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {data.scoringConfig.scoring.individual[pos]}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {data.scoringConfig.scoring.relay[pos]}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {data.scoringConfig.scoring.team[pos]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-[#4A4458] leading-relaxed pt-2">
              <div className="space-y-2.5">
                <h3 className="font-semibold text-[#14101F]">
                  Key Eligibility &amp; Tie-Splitting Rules
                </h3>
                <ul className="space-y-2 list-disc pl-5">
                  <li>
                    <strong className="text-[#14101F]">Same-house cumulative individual finishes:</strong>{' '}
                    Every eligible and officially placed athlete earns points. Two
                    athletes from the same house taking 1st and 2nd earn{' '}
                    <span className="font-mono font-semibold text-[#553C9A]">10 + 6 = 16</span> points.
                  </li>
                  <li>
                    <strong className="text-[#14101F]">Badminton exception:</strong> All badminton formats
                    (boys’/girls’ singles, doubles, and team format) use{' '}
                    <span className="font-mono font-semibold text-[#553C9A]">10 / 6 / 4 / 0</span>, never{' '}
                    <span className="font-mono">20 / 12 / 8 / 0</span>.
                  </li>
                  <li>
                    <strong className="text-[#14101F]">Shared placings / Ties:</strong> Split points for all
                    occupied positions equally without premature rounding (e.g.
                    two tied for 1st individual = <span className="font-mono font-semibold text-[#553C9A]">8</span>{' '}
                    each; two tied for 2nd relay = <span className="font-mono font-semibold text-[#553C9A]">7.5</span> each).
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-semibold text-[#14101F]">
                  Approval, Medals &amp; Corrections Governance
                </h3>
                <ul className="space-y-2 list-disc pl-5">
                  <li>
                    <strong className="text-[#14101F]">Zero participation or bonus points:</strong> DNS, DNF,
                    DQ, withdrawn, unranked, canceled, and pending results earn{' '}
                    <span className="font-mono font-semibold text-[#553C9A]">0</span> points.
                  </li>
                  <li>
                    <strong className="text-[#14101F]">Separate Medal Table:</strong> Team and relay podiums
                    count as ONE house medal per event.
                  </li>
                  <li>
                    <strong className="text-[#14101F]">Mandatory Approval Pipeline:</strong> Draft → Submitted
                    → Approved → Published (plus Returned and Unpublished with
                    mandatory reason). Corrections increment revision numbers
                    with attributable audit trails.
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
