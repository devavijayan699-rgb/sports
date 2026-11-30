import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Radio,
} from 'lucide-react';
import { resolveBracketFixtures } from '../domain/bracketEngine';
import {
  computeCalendarDaysUntil,
  computeCountdownState,
  padCountdownUnit,
  resolveEventTimeWindow,
} from '../domain/countdownUtils';
import {
  computeLatestDataChangeAt,
  formatVerifiedUpdate,
  isLiveBannerActive,
} from '../domain/liveCoverage';
import { formatOfficialTime, TBA_LABEL } from '../domain/officialValues';
import { formatPoints } from '../domain/scoringEngine';
import type { House, PublicBootstrapPayload, SportEvent } from '../domain/types';
import { HouseCrest } from '../components/HouseCrest';
import type { NavTab } from '../components/LayoutHeader';
import {
  EDITORIAL_SHOWCASE_IMAGES,
  EditorialBreakoutArtwork,
  HeroBreakoutIllustration,
  OVERVIEW_PILLAR_CARDS,
  OverviewPillarIllustrationCard,
  RibbonWaveBackdrop,
  SPORT_BREAKOUT_CARDS,
  SportBreakoutCard,
  type SportBreakoutSpec,
} from '../components/SportBreakoutIllustrations';
import { ArcRingMotif, HeroTrackGeometry, SPORT_LINE_ICONS } from '../components/SportLineIcons';

const SEEDED_RESOURCE_KIT_NOTICE_IDS = new Set([
  'ANN-OFFICIAL-01',
  'ANN-OFFICIAL-02',
  'ANN-OFFICIAL-03',
]);

function formatCardDate(dateValue: string | null | undefined): string {
  if (!dateValue) return TBA_LABEL;
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue.trim());
  const parsed = isoDateMatch
    ? new Date(
        Date.UTC(
          Number(isoDateMatch[1]),
          Number(isoDateMatch[2]) - 1,
          Number(isoDateMatch[3]),
          6,
          0,
          0,
        ),
      )
    : new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return TBA_LABEL;
  return parsed.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatHeroStatusTimestamp(
  isoTimestamp: string | null | undefined,
  timeZone: string = 'Asia/Kolkata',
): string {
  if (!isoTimestamp) return TBA_LABEL;
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return TBA_LABEL;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(parsed);
    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? '';
    const day = getPart('day');
    const month = getPart('month');
    const year = getPart('year');
    const hour = getPart('hour');
    const minute = getPart('minute');
    const dayPeriod = getPart('dayPeriod').toUpperCase();
    return `${day} ${month} ${year}, ${hour}:${minute} ${dayPeriod} IST`;
  } catch {
    return TBA_LABEL;
  }
}

interface HomeViewProps {
  data: PublicBootstrapPayload;
  onNavigate: (tab: NavTab, path?: string) => void;
  onSelectEvent: (event: SportEvent) => void;
  onSelectHouse: (house: House) => void;
}

export function HomeView({
  data,
  onNavigate,
  onSelectEvent,
  onSelectHouse,
}: HomeViewProps) {
  const timeZone = data.settings.timeZone || 'Asia/Kolkata';
  const eventWindow = resolveEventTimeWindow(data.settings, data.schedule);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const intervalMs = eventWindow.hasOfficialStartTime ? 1000 : 60_000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    eventWindow.startAtMs,
    eventWindow.endAtMs,
    eventWindow.hasOfficialStartTime,
  ]);

  const countdown = computeCountdownState(
    nowMs,
    eventWindow.startAtMs,
    eventWindow.endAtMs,
  );
  const calendarDaysRemaining = computeCalendarDaysUntil(
    nowMs,
    eventWindow.startDateIso,
    timeZone,
  );

  const liveEvents = data.events.filter((e) => e.status === 'live');
  const liveFixtures = data.fixtures.filter((f) => f.status === 'live');
  const activeLiveCount = liveEvents.length + liveFixtures.length;
  const hasFreshLiveCoverage =
    activeLiveCount > 0 && isLiveBannerActive(data.settings.dataFreshnessAt, nowMs);

  const scoringStatus = data.scoringConfig.status;
  const nonTeamPointsTba =
    data.scoringConfig.scoring.individual['1'] === 0 &&
    data.scoringConfig.scoring.relay['1'] === 0 &&
    data.scoringConfig.scoring.badminton['1'] === 0;

  const latestDataChangeAt = computeLatestDataChangeAt(data);
  const freshnessFormatted = latestDataChangeAt
    ? `${formatVerifiedUpdate(latestDataChangeAt, 'Asia/Kolkata')} IST`
    : TBA_LABEL;
  const heroFreshnessFormatted = formatHeroStatusTimestamp(
    latestDataChangeAt,
    'Asia/Kolkata',
  );

  const footballSemis = resolveBracketFixtures(
    data.fixtures.filter((f) => f.sport === 'football'),
    data.houses,
  ).slice(0, 2);

  const cricketSemis = resolveBracketFixtures(
    data.fixtures.filter((f) => f.sport === 'cricket'),
    data.houses,
  ).slice(0, 2);

  const latestNoticesAndNews = data.announcements
    .filter((a) => !a.isDemo && a.status === 'published')
    .slice(0, 4);

  const recentWinners = data.publishedResults
    .filter((r) => !r.isDemo && r.position === 1 && r.result_status === 'FINISHED')
    .slice(0, 4);

  const consentedHighlights = data.mediaStories
    .filter(
      (m) =>
        m.consentVerified &&
        m.status === 'published' &&
        !m.isDemo &&
        Boolean(m.imageUrl),
    )
    .slice(0, 2);

  const kalpettaVenue = data.venues.find((v) =>
    v.id.includes('kalpetta'),
  );

  const featuredScheduleEvents = data.events.filter((e) =>
    ['sport-boys-17', 'sport-boys-18', 'ath-boys-01', 'ath-girls-walk-25'].includes(
      e.event_id,
    ),
  );

  const getEventTitle = (eventId: string) => {
    const ev = data.events.find((e) => e.event_id === eventId);
    return ev ? `${ev.displayName ?? ev.event_name} (${ev.gender_group})` : eventId;
  };

  const getHouseName = (houseId: string) =>
    data.houses.find((h) => h.id === houseId)?.name ?? houseId;

  const handleSelectBreakoutDiscipline = (spec: SportBreakoutSpec) => {
    const matched = data.events.find((e) => e.event_id === spec.targetEventId);
    if (matched) {
      onSelectEvent(matched);
    } else {
      onNavigate('events', '/events');
    }
  };

  const formattedStartDate = new Date(eventWindow.startAtMs).toLocaleDateString(
    'en-IN',
    {
      timeZone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    },
  );

  const formattedEndDate = new Date(eventWindow.endAtMs).toLocaleDateString(
    'en-IN',
    {
      timeZone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    },
  );

  const scoringRuleNote =
    scoringStatus === 'TBA'
      ? `Official points: ${TBA_LABEL}. Medals are counted separately.`
      : scoringStatus === 'DEMO'
        ? 'DEMO scoring configuration is active for preview only. Medals are tracked separately from points.'
        : nonTeamPointsTba
          ? `Official points currently cover Football and Cricket only (20 / 12 / 8 / 0). Athletics, relays, and badminton: ${TBA_LABEL}.`
          : 'Official points use Scoring Scheme v2.0 (Team 20/12/8/0 · Relay 15/9/6/0 · Individual & Badminton 10/6/4/0). Only approved and published results count; medals are tracked separately.';

  const anyPointsAwarded = data.standings.championshipTable.some(
    (row) => row.totalPoints > 0,
  );

  return (
    <div className="bg-[#FFFFFF] text-[#14101F]">
      {/* 1. HERO ON --PURPLE-900 WITH TEAL ARC & AMBER RING MOTIF */}
      <section
        aria-label="Championship hero"
        className="on-dark relative overflow-hidden hero-brand-tint text-[#FFFFFF] min-h-[calc(100svh-4rem)] flex items-center"
      >
        <HeroTrackGeometry />

        <div className="relative w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-6 space-y-4 sm:space-y-5">
              <div className="flex flex-wrap items-center gap-2.5 text-sm font-medium text-[#FFFFFF]">
                <ArcRingMotif dark />
                <span>Updated {heroFreshnessFormatted}</span>
              </div>

              <h1 className="font-display font-extrabold tracking-[-0.03em] leading-[0.98] text-[#FFFFFF] text-[clamp(3rem,8vw,7rem)]">
                {data.settings.eventTitle}
              </h1>

              <p className="text-lg sm:text-xl font-semibold text-[#FFFFFF] tracking-tight">
                Sports Day 2026 · Four houses · Three days
              </p>

              <p className="text-[17px] sm:text-[18px] text-[#FFFFFF] max-w-[64ch] leading-[1.6]">
                2–3 Dec 2026 Team Sports (Venues: {TBA_LABEL}) · 9 Dec 2026 Athletics Finale &amp; Closing Ceremony at{' '}
                {kalpettaVenue?.name ?? 'M. K. Jinachandran Memorial District Stadium, Kalpetta'}.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('schedule', '/schedule')}
                  className="min-h-[44px] inline-flex items-center gap-2.5 px-6 py-3 bg-[#FCB632] text-[#14101F] text-sm font-bold hover:bg-[#FFD06B] focus-visible:outline-[3px] focus-visible:outline-[#FCB632] focus-visible:outline-offset-2 transition-colors duration-150 cursor-pointer"
                >
                  <span>See the schedule</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('standings', '/results')}
                  className="min-h-[44px] inline-flex items-center px-6 py-3 border-2 border-[#FFFFFF] bg-transparent text-[#FFFFFF] text-sm font-semibold hover:bg-[#FFFFFF] hover:text-[#553C9A] focus-visible:outline-[3px] focus-visible:outline-[#FCB632] focus-visible:outline-offset-2 transition-colors duration-150 cursor-pointer"
                >
                  Today&apos;s results
                </button>
              </div>

              <div
                data-testid="homepage-countdown-card"
                className="w-full max-w-[540px] rounded-2xl bg-[#14101F]/30 px-5 py-3.5 sm:px-6 sm:py-4"
              >
                {countdown.phase === 'UPCOMING' && !eventWindow.hasOfficialStartTime && (
                  <div
                    data-testid="countdown-days-only"
                    className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2"
                  >
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-display font-extrabold tabular-nums text-4xl sm:text-5xl leading-none tracking-tight text-[#FFFFFF]">
                        {calendarDaysRemaining}
                      </span>
                      <span className="text-base font-semibold text-[#FCB632]">
                        {calendarDaysRemaining === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#FCB632]">
                        Opening day countdown
                      </p>
                      <p className="text-xs sm:text-sm text-[#FFFFFF]">
                        Opens {formattedStartDate} · Start time: {TBA_LABEL}
                      </p>
                    </div>
                  </div>
                )}

                {countdown.phase === 'UPCOMING' && eventWindow.hasOfficialStartTime && (
                  <div
                    data-testid="countdown-full-clock"
                    aria-live="off"
                    className="flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#FCB632]">
                        Opening day countdown
                      </p>
                      <p className="text-xs text-[#FFFFFF]">
                        Starts {formattedStartDate} · {data.schedule[0]?.startTime}
                      </p>
                    </div>
                    <div className="grid grid-cols-4 gap-3">
                      {(
                        [
                          { label: 'Days', value: padCountdownUnit(countdown.days) },
                          { label: 'Hrs', value: padCountdownUnit(countdown.hours) },
                          { label: 'Min', value: padCountdownUnit(countdown.minutes) },
                          { label: 'Sec', value: padCountdownUnit(countdown.seconds) },
                        ] as const
                      ).map((unit) => (
                        <div key={unit.label}>
                          <p className="font-display font-extrabold tabular-nums text-2xl sm:text-3xl text-[#FFFFFF] leading-none">
                            {unit.value}
                          </p>
                          <p className="text-[11px] text-[#F4F0FA] mt-0.5">
                            {unit.label}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {countdown.phase === 'LIVE' && (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <Radio className="w-4 h-4 text-[#FCB632]" aria-hidden="true" />
                      <span className="font-display text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] leading-none">
                        LIVE
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#FCB632]">
                        {hasFreshLiveCoverage
                          ? `LIVE · ${activeLiveCount} active`
                          : 'Championship Underway'}
                      </p>
                      <p className="text-xs text-[#FFFFFF]">
                        Runs through {formattedEndDate} (IST) · Verified {heroFreshnessFormatted}
                      </p>
                    </div>
                  </div>
                )}

                {countdown.phase === 'COMPLETED' && (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#FCB632]" aria-hidden="true" />
                      <span className="font-display text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] leading-none">
                        Finished
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#FCB632]">
                        2026 Edition Status
                      </p>
                      <p className="text-xs text-[#FFFFFF]">
                        Concluded {formattedEndDate} · Verified archive ready
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Hero Breakout Centerpiece Illustration */}
            <div className="lg:col-span-6 flex items-center justify-center lg:justify-end">
              <HeroBreakoutIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* 2. FOUR EDITORIAL BREAKOUT ILLUSTRATION PILLARS ON WHITE */}
      <section
        aria-label="Championship overview statements"
        className="relative overflow-hidden bg-[#FFFFFF]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-7 items-start">
            {OVERVIEW_PILLAR_CARDS.map((pillar) => (
              <OverviewPillarIllustrationCard
                key={pillar.id}
                spec={pillar}
                onSelect={(selected) => onNavigate(selected.tab, selected.path)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Thin Sport Disciplines Strip on --purple-050 */}
      <section
        aria-label="Confirmed sport disciplines strip"
        className="sport-band-container overflow-hidden bg-[#F4F0FA] py-5"
      >
        <div className="sport-band-track">
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              aria-hidden={dupIndex === 1}
              tabIndex={dupIndex === 1 ? -1 : undefined}
              className="flex items-center gap-10 sm:gap-14 pr-10 sm:pr-14 text-[#553C9A]"
            >
              {SPORT_LINE_ICONS.map((item) => (
                <div
                  key={`${dupIndex}-${item.id}`}
                  className="inline-flex items-center gap-3 shrink-0"
                >
                  {item.renderIcon()}
                  <span className="text-xs font-semibold tracking-wide text-[#4A4458] whitespace-nowrap">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 3. STANDINGS SNAPSHOT ON WHITE — ASYMMETRIC EDITORIAL PODIUM & LEDGER */}
      <section
        aria-labelledby="standings-snapshot-heading"
        className="bg-[#FFFFFF]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-28 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E3DAF3] pb-6">
            <div className="space-y-2.5 max-w-[68ch]">
              <h2
                id="standings-snapshot-heading"
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14101F]"
              >
                House standings snapshot.
              </h2>
              <p className="text-base sm:text-[17px] text-[#4A4458] leading-relaxed">
                {scoringRuleNote}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('standings', '/standings')}
                className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
              >
                Full points breakdown
              </button>
              <button
                type="button"
                onClick={() => onNavigate('standings', '/medals')}
                className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#4A4458] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
              >
                Medal table
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* LEFT 5 COLUMNS: ILLUSTRATED CHAMPIONSHIP PODIUM & SCORING SCHEME V2.0 CARD */}
            <aside className="lg:col-span-5 h-full bg-[#F4F0FA] border border-[#E3DAF3] p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="max-w-[260px] mx-auto">
                  <EditorialBreakoutArtwork
                    src={EDITORIAL_SHOWCASE_IMAGES.podiumCup}
                    alt="Invictus 2.0 championship trophy cup and podium breakout illustration"
                    surfaceHex="#553C9A"
                    accentHex="#FCB632"
                  />
                </div>

                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-extrabold tracking-tight text-[#14101F]">
                      Scoring Scheme v2.0.
                    </h3>
                    <span className="font-mono text-xs font-semibold text-[#553C9A]">
                      1st / 2nd / 3rd / 4th
                    </span>
                  </div>

                  <dl className="divide-y divide-[#E3DAF3] border-t border-b border-[#E3DAF3] text-sm">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="font-semibold text-[#14101F]">
                        Team Sports
                      </dt>
                      <dd className="font-mono tabular-nums font-bold text-[#553C9A]">
                        20 / 12 / 8 / 0 pts
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="font-semibold text-[#14101F]">
                        Track Relays
                      </dt>
                      <dd className="font-mono tabular-nums font-bold text-[#553C9A]">
                        15 / 9 / 6 / 0 pts
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="font-semibold text-[#14101F]">
                        Individual &amp; Badminton
                      </dt>
                      <dd className="font-mono tabular-nums font-bold text-[#553C9A]">
                        10 / 6 / 4 / 0 pts
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4458] pt-1">
                <span className="inline-flex items-center gap-2 font-semibold text-[#553C9A]">
                  <ArcRingMotif />
                  <span>
                    {data.settings.standingsFinalised
                      ? 'Official Final Standings'
                      : 'Provisional Standings'}
                  </span>
                </span>
                <span className="font-mono tabular-nums">
                  Updated {freshnessFormatted}
                </span>
              </div>
            </aside>

            {/* RIGHT 7 COLUMNS: FRAMED ARCHITECTURAL HOUSE STANDINGS TABLE */}
            <div className="lg:col-span-7 h-full border border-[#E3DAF3] bg-[#FFFFFF] flex flex-col justify-between">
              <div className="overflow-x-auto flex-1 flex flex-col">
                <table className="w-full flex-1 text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F0FA] border-b border-[#E3DAF3] text-xs font-semibold uppercase tracking-wider text-[#4A4458]">
                      <th scope="col" className="py-4 px-4 sm:px-6 w-24">
                        Rank
                      </th>
                      <th scope="col" className="py-4 px-4 sm:px-6">
                        House
                      </th>
                      <th scope="col" className="py-4 px-4 sm:px-6 text-right">
                        Points
                      </th>
                      <th scope="col" className="py-4 px-4 sm:px-6 text-right">
                        Gold
                      </th>
                      <th scope="col" className="py-4 px-4 sm:px-6 text-right">
                        Silver
                      </th>
                      <th scope="col" className="py-4 px-4 sm:px-6 text-right">
                        Bronze
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3DAF3] text-sm">
                    {data.standings.championshipTable.map((row) => {
                      const house = data.houses.find((h) => h.id === row.houseId)!;
                      const isLeader =
                        anyPointsAwarded && row.rank === 1 && row.totalPoints > 0;
                      return (
                        <tr
                          key={row.houseId}
                          className={`transition-colors duration-150 ${
                            isLeader
                              ? 'bg-[#F4F0FA]'
                              : 'hover:bg-[#F4F0FA]/65'
                          }`}
                        >
                          <td className="py-5 px-4 sm:px-6 font-mono tabular-nums text-base font-bold text-[#14101F]">
                            <div className="flex items-center gap-2">
                              <span>
                                {row.isJointRank ? `=${row.rank}` : row.rank}
                              </span>
                              {isLeader && (
                                <span className="px-2 py-0.5 text-[11px] font-sans font-bold uppercase tracking-wider bg-[#FCB632] text-[#14101F]">
                                  Leader
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-5 px-4 sm:px-6">
                            <button
                              type="button"
                              onClick={() => onSelectHouse(house)}
                              className="min-h-[44px] inline-flex items-center gap-3.5 text-left group cursor-pointer"
                            >
                              <HouseCrest house={house} size="md" />
                              <span>
                                <span className="block font-display text-base sm:text-lg font-extrabold text-[#14101F] group-hover:text-[#553C9A] group-hover:underline underline-offset-4">
                                  {row.houseName}
                                </span>
                                <span className="block text-xs text-[#4A4458]">
                                  {row.group} · {row.colourName}
                                </span>
                              </span>
                            </button>
                          </td>
                          <td className="py-5 px-4 sm:px-6 text-right font-mono tabular-nums text-base font-bold text-[#14101F]">
                            {scoringStatus === 'TBA'
                              ? TBA_LABEL
                              : scoringStatus === 'DEMO'
                                ? `${formatPoints(row.totalPoints)} (DEMO)`
                                : formatPoints(row.totalPoints)}
                          </td>
                          <td className="py-5 px-4 sm:px-6 text-right font-mono tabular-nums text-[#4A4458]">
                            {row.gold}
                          </td>
                          <td className="py-5 px-4 sm:px-6 text-right font-mono tabular-nums text-[#4A4458]">
                            {row.silver}
                          </td>
                          <td className="py-5 px-4 sm:px-6 text-right font-mono tabular-nums text-[#4A4458]">
                            {row.bronze}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {data.publishedResults.length === 0 && (
                <div className="bg-[#F4F0FA]/60 border-t border-[#E3DAF3] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4458]">
                  <span className="font-medium text-[#14101F]">
                    No results have been published yet.
                  </span>
                  <span>
                    All 4 houses open tied at =1 ahead of Day 1 kickoff (2 Dec 2026).
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. THREE ILLUSTRATED CHAMPIONSHIP SCALE CARDS ON --PURPLE-050 */}
      <section
        aria-label="Official championship statistics"
        className="bg-[#F4F0FA]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 items-stretch">
            {[
              {
                figure: '4 houses',
                note: 'PATRIOT, EMIZANO, ROZARIO, and CATALONIA competing across Groups A to D.',
                imageUrl: EDITORIAL_SHOWCASE_IMAGES.houses4,
                imageAlt: 'Four house contingents editorial breakout illustration',
                surfaceHex: '#3FBC9C' as const,
                accentHex: '#553C9A' as const,
                ctaLabel: 'Explore 4 houses',
                navTab: 'events' as NavTab,
                navPath: '/teams',
                showCrests: true,
              },
              {
                figure: '25 events',
                note: '17 Boys’ and Girls’ Athletics disciplines alongside 8 Team Sports and Badminton events.',
                imageUrl: EDITORIAL_SHOWCASE_IMAGES.events25,
                imageAlt: '25 championship events multi-sport editorial breakout illustration',
                surfaceHex: '#553C9A' as const,
                accentHex: '#FCB632' as const,
                ctaLabel: 'Browse all 25 events',
                navTab: 'events' as NavTab,
                navPath: '/events',
                showCrests: false,
              },
              {
                figure: '3 days',
                note: '2–3 December Team Sports (venues TBA) and 9 December Athletics Finale at Kalpetta Stadium.',
                imageUrl: EDITORIAL_SHOWCASE_IMAGES.days3,
                imageAlt: '3 championship days editorial breakout illustration',
                surfaceHex: '#814EAD' as const,
                accentHex: '#3FBC9C' as const,
                ctaLabel: 'See 3-day schedule',
                navTab: 'schedule' as NavTab,
                navPath: '/schedule',
                showCrests: false,
              },
            ].map((stat) => (
              <article
                key={stat.figure}
                onClick={() => onNavigate(stat.navTab, stat.navPath)}
                className="group h-full bg-[#FFFFFF] border border-[#E3DAF3] p-6 sm:p-8 flex flex-col justify-between transition-colors duration-150 hover:bg-[#FAF8FD] cursor-pointer"
              >
                <div className="space-y-5">
                  <div className="max-w-[290px] mx-auto">
                    <EditorialBreakoutArtwork
                      src={stat.imageUrl}
                      alt={stat.imageAlt}
                      surfaceHex={stat.surfaceHex}
                      accentHex={stat.accentHex}
                    />
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-display font-extrabold tabular-nums text-4xl sm:text-5xl tracking-tight text-[#553C9A] group-hover:text-[#14101F] transition-colors whitespace-nowrap">
                        {stat.figure}
                      </p>
                      {stat.showCrests && (
                        <div className="flex items-center -space-x-2 shrink-0">
                          {data.houses.map((house) => (
                            <div
                              key={house.id}
                              className="ring-2 ring-[#FFFFFF] bg-[#FFFFFF]"
                            >
                              <HouseCrest house={house} size="sm" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <p className="text-[15px] text-[#4A4458] leading-relaxed">
                      {stat.note}
                    </p>
                  </div>
                </div>

                <div className="pt-5 mt-6 border-t border-[#E3DAF3] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(stat.navTab, stat.navPath);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 text-sm font-bold text-[#553C9A] underline underline-offset-4 group-hover:text-[#14101F] cursor-pointer"
                  >
                    <span>{stat.ctaLabel}</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4B. 6-CARD BREAKOUT DISCIPLINE SHOWCASE ON --PURPLE-050 WITH RIBBON WAVE */}
      <section
        aria-labelledby="breakout-disciplines-heading"
        data-testid="breakout-discipline-showcase"
        className="relative overflow-hidden bg-[#F4F0FA]"
      >
        <RibbonWaveBackdrop />

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:pb-24 lg:pb-28 space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-[68ch]">
              <h2
                id="breakout-disciplines-heading"
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14101F]"
              >
                Championship disciplines in motion.
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('events', '/events')}
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
            >
              Browse all 25 events &amp; rules
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-14 pt-4">
            {SPORT_BREAKOUT_CARDS.map((spec) => (
              <SportBreakoutCard
                key={spec.id}
                spec={spec}
                onSelect={handleSelectBreakoutDiscipline}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. ASYMMETRIC EDITORIAL BROADSHEET: LATEST NOTICES & NEWS ON WHITE */}
      <section
        aria-labelledby="notices-news-heading"
        className="bg-[#FFFFFF]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-28 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="notices-news-heading"
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14101F]"
              >
                Latest notices &amp; news.
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('updates', '/updates')}
              className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
            >
              <span>All notices &amp; revisions</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>

          {latestNoticesAndNews.length === 0 ? (
            <div className="border-t border-b border-[#E3DAF3] py-8 text-sm text-[#4A4458]">
              No official notices or news stories have been published yet. Verified updates will appear here once published by an administrator.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 border-t border-b border-[#E3DAF3]">
              {/* Left 6 Cols: Lead Illustrated Broadsheet Story */}
              {(() => {
                const leadItem = latestNoticesAndNews[0];
                const isNews = leadItem.category === 'news';
                const isSeededKitNotice = SEEDED_RESOURCE_KIT_NOTICE_IDS.has(
                  leadItem.id,
                );
                const categoryTag = isNews
                  ? 'News'
                  : isSeededKitNotice
                    ? 'From the official resource kit'
                    : 'Official notice';
                const formattedDate = leadItem.publishedAt
                  ? formatCardDate(leadItem.publishedAt)
                  : TBA_LABEL;

                return (
                  <article
                    onClick={() => onNavigate('updates', '/updates')}
                    className="group lg:col-span-6 py-8 sm:py-10 lg:pr-10 lg:border-r lg:border-[#E3DAF3] flex flex-col justify-between gap-6 cursor-pointer"
                  >
                    <div className="space-y-6">
                      <div className="bg-[#F4F0FA] border border-[#E3DAF3] p-6 sm:p-8">
                        <EditorialBreakoutArtwork
                          src={EDITORIAL_SHOWCASE_IMAGES.gazette}
                          alt="Championship official announcer editorial breakout illustration"
                          surfaceHex="#814EAD"
                          accentHex="#FCB632"
                          className="aspect-[16/10] max-h-[260px]"
                        />
                      </div>

                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4A4458]">
                          <span className="font-semibold text-[#553C9A]">
                            {categoryTag}
                          </span>
                          <span aria-hidden="true">·</span>
                          <time
                            dateTime={leadItem.publishedAt ?? undefined}
                            className="font-mono tabular-nums"
                          >
                            {formattedDate}
                          </time>
                        </div>

                        <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14101F] group-hover:text-[#553C9A] transition-colors leading-tight">
                          {leadItem.headline}
                        </h3>

                        <p className="text-[15px] sm:text-base text-[#4A4458] leading-relaxed">
                          {leadItem.body}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate('updates', '/updates');
                      }}
                      className="self-start min-h-[44px] inline-flex items-center gap-2 text-sm font-bold text-[#553C9A] underline underline-offset-4 group-hover:text-[#14101F] cursor-pointer"
                    >
                      <span>Read update</span>
                      <span
                        aria-hidden="true"
                        className="inline-block transition-transform duration-150 group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </button>
                  </article>
                );
              })()}

              {/* Right 6 Cols: 3 Hairline Press Dispatch Rows */}
              <div className="lg:col-span-6 lg:pl-10 divide-y divide-[#E3DAF3] border-t lg:border-t-0 border-[#E3DAF3] flex flex-col justify-between">
                {latestNoticesAndNews.slice(1, 4).map((item) => {
                  const isNews = item.category === 'news';
                  const isSeededKitNotice = SEEDED_RESOURCE_KIT_NOTICE_IDS.has(
                    item.id,
                  );
                  const categoryTag = isNews
                    ? 'News'
                    : isSeededKitNotice
                      ? 'From the official resource kit'
                      : 'Official notice';
                  const formattedDate = item.publishedAt
                    ? formatCardDate(item.publishedAt)
                    : TBA_LABEL;

                  return (
                    <article
                      key={item.id}
                      onClick={() => onNavigate('updates', '/updates')}
                      className="group py-7 sm:py-8 flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4A4458]">
                          <span className="font-semibold text-[#553C9A]">
                            {categoryTag}
                          </span>
                          <span aria-hidden="true">·</span>
                          <time
                            dateTime={item.publishedAt ?? undefined}
                            className="font-mono tabular-nums"
                          >
                            {formattedDate}
                          </time>
                        </div>

                        <h3 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#14101F] group-hover:text-[#553C9A] transition-colors leading-snug">
                          {item.headline}
                        </h3>

                        <p className="text-[15px] text-[#4A4458] leading-relaxed line-clamp-2">
                          {item.body}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate('updates', '/updates');
                        }}
                        className="self-start min-h-[40px] inline-flex items-center gap-2 text-sm font-bold text-[#553C9A] underline underline-offset-4 group-hover:text-[#14101F] cursor-pointer"
                      >
                        <span>Read update</span>
                        <span
                          aria-hidden="true"
                          className="inline-block transition-transform duration-150 group-hover:translate-x-1"
                        >
                          →
                        </span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. FOUR HOUSES UNALTERED CRESTS ROW ON --PURPLE-050 */}
      <section
        aria-labelledby="four-houses-heading"
        className="bg-[#F4F0FA]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <h2
                id="four-houses-heading"
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14101F]"
              >
                Four houses.
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('events', '/teams')}
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
            >
              All teams &amp; house profiles
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {data.houses.map((house) => {
              const standing = data.standings.championshipTable.find(
                (s) => s.houseId === house.id,
              )!;
              return (
                <button
                  key={house.id}
                  type="button"
                  onClick={() => onSelectHouse(house)}
                  className="text-left bg-[#FFFFFF] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:bg-[#FFFFFF]/80 transition-colors duration-150 cursor-pointer group"
                >
                  <div className="flex items-start gap-4">
                    <HouseCrest house={house} size="xl" />
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-[#4A4458]">
                        {house.group} · {house.colourName}
                      </p>
                      <h3 className="font-display text-2xl font-extrabold text-[#14101F] group-hover:text-[#553C9A] group-hover:underline underline-offset-4">
                        {house.name}
                      </h3>
                    </div>
                  </div>

                  <div className="pt-2 flex items-baseline justify-between text-xs">
                    <span className="text-[#4A4458]">Approved points</span>
                    <span className="font-mono tabular-nums font-semibold text-[#14101F] text-sm">
                      {scoringStatus === 'TBA'
                        ? TBA_LABEL
                        : formatPoints(standing.totalPoints)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. EDITORIAL VS MATCHUP ARENA, FEATURED SPOTLIGHT & ILLUSTRATED FINALE SHOWCASE */}
      <section
        aria-label="Fixtures, winners, ceremonies, and visitor details"
        className="bg-[#FFFFFF]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-28 space-y-20">
          {/* 7A. EDITORIAL VS MATCHUP CARDS + ILLUSTRATED FEATURED EVENTS (EQUAL-HEIGHT COLUMNS) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left 7 Columns: Confirmed Knockout Semifinals VS Arena */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b border-[#E3DAF3]">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#14101F]">
                    Confirmed knockout semifinals.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('events', '/brackets')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
                >
                  <span>Full brackets</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>

              <div className="flex-1 flex flex-col justify-between gap-6">
                {(
                  [
                    {
                      sportKey: 'football',
                      title: 'Football Semifinals',
                      dateLine: '2 Dec 2026',
                      artUrl: EDITORIAL_SHOWCASE_IMAGES.football,
                      matches: footballSemis,
                    },
                    {
                      sportKey: 'cricket',
                      title: 'Cricket Semifinals',
                      dateLine: '2 Dec 2026',
                      artUrl: EDITORIAL_SHOWCASE_IMAGES.cricket,
                      matches: cricketSemis,
                    },
                  ] as const
                ).map((group) => (
                  <div
                    key={group.sportKey}
                    className="flex-1 flex flex-col justify-between border border-[#E3DAF3] bg-[#F4F0FA]"
                  >
                    {/* Sport Arena Header with Editorial Art Miniature */}
                    <div className="px-5 py-3.5 sm:px-6 flex items-center justify-between gap-4 border-b border-[#E3DAF3] bg-[#EAE2F6]/40">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 shrink-0 flex items-center justify-center overflow-hidden">
                          <img
                            src={group.artUrl}
                            alt={`${group.title} editorial sport illustration`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="w-full h-full object-contain mix-blend-multiply [filter:url(#editorial-paper-blend)]"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#14101F]">
                            {group.title}
                          </h3>
                          <p className="text-xs text-[#4A4458] font-mono tabular-nums">
                            {group.dateLine} · Venue: {TBA_LABEL}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#553C9A] font-semibold shrink-0">
                        20 / 12 / 8 / 0 pts
                      </span>
                    </div>

                    {/* Full-Width Balanced VS Matchup Rows with Official House Crests */}
                    <div className="flex-1 flex flex-col divide-y divide-[#E3DAF3]">
                      {group.matches.map((match) => {
                        const homeHouse = data.houses.find(
                          (h) => h.id === match.homeHouseId,
                        );
                        const awayHouse = data.houses.find(
                          (h) => h.id === match.awayHouseId,
                        );
                        const statusLabel =
                          match.status === 'live'
                            ? 'In progress'
                            : match.status === 'completed'
                              ? match.approved
                                ? 'Approved final'
                                : 'Pending verification'
                              : 'Scheduled';

                        return (
                          <button
                            key={match.match_id}
                            type="button"
                            onClick={() => onNavigate('events', '/brackets')}
                            className="group flex-1 w-full text-left px-5 py-4 sm:px-6 hover:bg-[#EDE5F8] transition-colors duration-150 grid grid-cols-1 sm:grid-cols-[minmax(150px,1fr)_44px_minmax(150px,1fr)_auto] items-center gap-3 sm:gap-4 cursor-pointer"
                          >
                            {/* Home House */}
                            <div className="flex items-center gap-3 min-w-0">
                              {homeHouse && (
                                <HouseCrest house={homeHouse} size="sm" />
                              )}
                              <div className="min-w-0">
                                <p className="font-display text-base font-extrabold text-[#14101F] group-hover:text-[#553C9A] transition-colors whitespace-nowrap">
                                  {match.homeDisplayName}
                                </p>
                                {homeHouse && (
                                  <p className="text-xs text-[#4A4458] whitespace-nowrap">
                                    {homeHouse.group} · {homeHouse.colourName}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Center VS / Score Lockup */}
                            <div className="shrink-0 text-left sm:text-center font-mono tabular-nums">
                              {match.home_score || match.away_score ? (
                                <span className="text-sm font-extrabold text-[#553C9A]">
                                  {match.home_score ?? '0'} –{' '}
                                  {match.away_score ?? '0'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center justify-center px-2 py-0.5 text-[11px] font-extrabold tracking-widest text-[#553C9A] bg-[#FFFFFF] border border-[#E3DAF3]">
                                  VS
                                </span>
                              )}
                            </div>

                            {/* Away House */}
                            <div className="flex items-center gap-3 min-w-0">
                              {awayHouse && (
                                <HouseCrest house={awayHouse} size="sm" />
                              )}
                              <div className="min-w-0">
                                <p className="font-display text-base font-extrabold text-[#14101F] group-hover:text-[#553C9A] transition-colors whitespace-nowrap">
                                  {match.awayDisplayName}
                                </p>
                                {awayHouse && (
                                  <p className="text-xs text-[#4A4458] whitespace-nowrap">
                                    {awayHouse.group} · {awayHouse.colourName}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Match Status & Official Time */}
                            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 text-xs font-mono tabular-nums text-[#4A4458] shrink-0">
                              <span className="font-semibold text-[#553C9A]">
                                {statusLabel}
                              </span>
                              <span>
                                Start: {formatOfficialTime(match.scheduled_time)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 5 Columns: Illustrated Featured Events Spotlight (Stretched to Match Semifinals) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b border-[#E3DAF3]">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#14101F]">
                    Featured events.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('events', '/events')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
                >
                  <span>All 25 events</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>

              <div className="flex-1 flex flex-col justify-between border border-[#E3DAF3] bg-[#F4F0FA]">
                <div className="flex-1 flex flex-col divide-y divide-[#E3DAF3]">
                  {featuredScheduleEvents.map((ev) => {
                    const venue = ev.venueId
                      ? data.venues.find((v) => v.id === ev.venueId)
                      : null;
                    const eventThumb =
                      ev.event_id === 'sport-boys-17'
                        ? EDITORIAL_SHOWCASE_IMAGES.football
                        : ev.event_id === 'sport-boys-18'
                          ? EDITORIAL_SHOWCASE_IMAGES.cricket
                          : ev.event_id === 'ath-girls-walk-25'
                            ? EDITORIAL_SHOWCASE_IMAGES.field
                            : EDITORIAL_SHOWCASE_IMAGES.sprints;

                    return (
                      <button
                        key={ev.event_id}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="group flex-1 w-full text-left px-5 py-4 sm:px-6 hover:bg-[#EDE5F8] transition-colors duration-150 flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="w-16 h-16 shrink-0 flex items-center justify-center overflow-hidden">
                            <img
                              src={eventThumb}
                              alt={`${ev.displayName ?? ev.event_name} editorial illustration`}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              className="w-full h-full object-contain mix-blend-multiply [filter:url(#editorial-paper-blend)] transition-transform duration-150 group-hover:scale-105"
                            />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <p className="font-display text-lg font-extrabold text-[#14101F] group-hover:text-[#553C9A] transition-colors truncate">
                              {ev.displayName ?? ev.event_name}
                            </p>
                            <p className="text-xs text-[#4A4458] truncate">
                              {ev.gender_group} · {ev.category} ·{' '}
                              {ev.competitionFormat}
                            </p>
                          </div>
                        </div>

                        <div className="text-right text-xs text-[#4A4458] font-mono tabular-nums shrink-0 space-y-1">
                          <p className="font-semibold text-[#553C9A]">
                            {formatCardDate(ev.date)}
                          </p>
                          <p>{venue ? venue.city : TBA_LABEL}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="px-5 py-3.5 sm:px-6 border-t border-[#E3DAF3] bg-[#EAE2F6]/40 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A4458]">
                  <span className="font-mono tabular-nums">
                    17 Athletics · 8 Team Sports &amp; Badminton
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('events', '/events')}
                    className="font-bold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
                  >
                    Browse full 25-event directory →
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 7B. COMPACT LIVE RESULTS & MEDIA LEDGER (ADAPTIVE PRE-EVENT / LIVE) */}
          <div className="border-t border-b border-[#E3DAF3] py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              {/* Recent Published Winners Ledger */}
              <div className="lg:col-span-6 lg:pr-8 lg:border-r lg:border-[#E3DAF3] space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#14101F]">
                    Recent published winners.
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('standings', '/results')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer shrink-0"
                  >
                    <span>All results</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>

                {recentWinners.length === 0 ? (
                  <p className="text-sm text-[#4A4458] leading-relaxed">
                    No official winners have been published yet. Verified 1st-place finishes appear here automatically once approved and published by an Administrator.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E3DAF3] border-t border-[#E3DAF3]">
                    {recentWinners.map((res) => (
                      <li
                        key={res.result_id}
                        className="py-3.5 flex items-center justify-between gap-4 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#14101F]">
                            {res.competitor_or_team} ·{' '}
                            {getHouseName(res.house_id)}
                          </p>
                          <p className="text-xs text-[#4A4458]">
                            {getEventTitle(res.event_id)}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-[#553C9A]">
                          {res.performance}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Consented Highlights Ledger */}
              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#14101F]">
                    Consented highlights.
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('updates', '/media')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer shrink-0"
                  >
                    <span>Media gallery</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>

                {consentedHighlights.length === 0 ? (
                  <p className="text-sm text-[#4A4458] leading-relaxed">
                    Approved, photo-consented highlights appear here once published with verified photo consent.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E3DAF3] border-t border-[#E3DAF3]">
                    {consentedHighlights.map((m) => (
                      <div key={m.id} className="py-3.5 space-y-1">
                        <p className="text-xs font-mono text-[#553C9A]">
                          {m.editionLabel} · {m.category}
                          {m.isDemo ? ' · DEMO' : ''}
                        </p>
                        <p className="text-sm sm:text-base font-semibold text-[#14101F]">
                          {m.title}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4A4458] line-clamp-2 leading-relaxed">
                          {m.caption}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 7C. THREE ILLUSTRATED BREAKOUT SHOWCASE CARDS: CLOSING CEREMONY, KALPETTA STADIUM & PLANNER (EQUAL-HEIGHT) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 items-stretch">
            {/* Card 1: Closing Ceremony — 9 Dec 2026 */}
            <article
              onClick={() => onNavigate('updates', '/ceremonies')}
              className="group h-full bg-[#F4F0FA] border border-[#E3DAF3] p-6 sm:p-8 flex flex-col justify-between gap-6 hover:bg-[#EDE5F8] transition-colors duration-150 cursor-pointer"
            >
              <div className="space-y-5">
                <EditorialBreakoutArtwork
                  src={EDITORIAL_SHOWCASE_IMAGES.ceremony}
                  alt="Closing ceremony — 9 Dec 2026 editorial breakout illustration"
                  surfaceHex="#553C9A"
                  accentHex="#FCB632"
                />
                <div className="space-y-2.5">
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#14101F] group-hover:text-[#553C9A] transition-colors">
                    Closing ceremony — 9 Dec 2026.
                  </h3>
                  <p className="text-[15px] text-[#4A4458] leading-relaxed">
                    Hosted at M. K. Jinachandran Memorial District Stadium, Kalpetta after Athletics finals. Opening programme &amp; exact times: {TBA_LABEL}.
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3DAF3]/80">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate('updates', '/ceremonies');
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 text-sm font-bold text-[#553C9A] underline underline-offset-4 group-hover:text-[#14101F] cursor-pointer"
                >
                  <span>Ceremonies &amp; The Games</span>
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-150 group-hover:translate-x-1"
                  >
                    →
                  </span>
                </button>
              </div>
            </article>

            {/* Card 2: Kalpetta Stadium & Access */}
            <article
              onClick={() => onNavigate('schedule', '/venues')}
              className="group h-full bg-[#F4F0FA] border border-[#E3DAF3] p-6 sm:p-8 flex flex-col justify-between gap-6 hover:bg-[#EDE5F8] transition-colors duration-150 cursor-pointer"
            >
              <div className="space-y-5">
                <EditorialBreakoutArtwork
                  src={EDITORIAL_SHOWCASE_IMAGES.stadium}
                  alt="Kalpetta stadium & access editorial breakout illustration"
                  surfaceHex="#3FBC9C"
                  accentHex="#553C9A"
                />
                <div className="space-y-2.5">
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#14101F] group-hover:text-[#553C9A] transition-colors">
                    Kalpetta stadium &amp; access.
                  </h3>
                  <p className="text-[15px] text-[#4A4458] leading-relaxed">
                    Directions to Kalpetta District Stadium plus verified facility and medical desk status (unconfirmed items remain {TBA_LABEL}).
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3DAF3]/80">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate('schedule', '/venues');
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 text-sm font-bold text-[#553C9A] underline underline-offset-4 group-hover:text-[#14101F] cursor-pointer"
                >
                  <span>Venues &amp; visitor guide</span>
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-150 group-hover:translate-x-1"
                  >
                    →
                  </span>
                </button>
              </div>
            </article>

            {/* Card 3: Plan & Support */}
            <article className="group h-full bg-[#F4F0FA] border border-[#E3DAF3] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <EditorialBreakoutArtwork
                  src={EDITORIAL_SHOWCASE_IMAGES.planner}
                  alt="Plan & support editorial breakout illustration"
                  surfaceHex="#814EAD"
                  accentHex="#3FBC9C"
                />
                <div className="space-y-2.5">
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#14101F]">
                    Plan &amp; support.
                  </h3>
                  <p className="text-[15px] text-[#4A4458] leading-relaxed">
                    Build your personal championship timetable with .ics calendar export, report data corrections, or browse FAQs.
                  </p>
                  <div className="divide-y divide-[#E3DAF3] border-t border-[#E3DAF3] text-sm pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('updates', '/community')}
                      className="w-full min-h-[40px] py-2 flex items-center justify-between font-bold text-[#553C9A] hover:text-[#14101F] transition-colors cursor-pointer"
                    >
                      <span className="underline underline-offset-4">
                        Community &amp; report incorrect info
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('updates', '/help')}
                      className="w-full min-h-[40px] py-2 flex items-center justify-between font-bold text-[#553C9A] hover:text-[#14101F] transition-colors cursor-pointer"
                    >
                      <span className="underline underline-offset-4">
                        FAQs &amp; Help
                      </span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E3DAF3]/80">
                <button
                  type="button"
                  onClick={() => onNavigate('schedule', '/planner')}
                  className="min-h-[44px] inline-flex items-center gap-2 text-sm font-bold text-[#553C9A] underline underline-offset-4 hover:text-[#14101F] cursor-pointer"
                >
                  <span>My Personal Plan (.ics export)</span>
                  <span
                    aria-hidden="true"
                    className="inline-block transition-transform duration-150 hover:translate-x-1"
                  >
                    →
                  </span>
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 8. CLOSING CALL TO ACTION ON --PURPLE-050 */}
      <section
        aria-label="Closing call to action"
        className="bg-[#F4F0FA]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-24 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14101F]">
              Follow every fixture across all three championship days.
            </h2>
            <p className="text-base text-[#4A4458]">
              Browse Day 1 Football and Cricket, Day 2 Kho-Kho and Badminton, and the 9 December Athletics finale in Kalpetta.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('schedule', '/schedule')}
            className="self-start md:self-auto shrink-0 min-h-[44px] inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#553C9A] text-[#FFFFFF] text-sm font-bold hover:bg-[#814EAD] transition-colors duration-150 cursor-pointer"
          >
            <span>See today&apos;s schedule</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
