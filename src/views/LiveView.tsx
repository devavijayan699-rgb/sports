import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Maximize2,
  Megaphone,
  Minimize2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  formatVerifiedUpdate,
  getLiveCoverageSummary,
  isLiveBannerActive,
} from '../domain/liveCoverage';
import { formatOfficialTime, TBA_LABEL } from '../domain/officialValues';
import { formatPoints } from '../domain/scoringEngine';
import type { PublicBootstrapPayload, SportEvent } from '../domain/types';
import { HouseCrest } from '../components/HouseCrest';

interface LiveViewProps {
  data: PublicBootstrapPayload;
  onRefresh: () => Promise<void>;
  onSelectEvent: (event: SportEvent) => void;
}

const AUTO_REFRESH_SECONDS = 15;

export function LiveView({ data, onRefresh, onSelectEvent }: LiveViewProps) {
  const [bigScreen, setBigScreen] = useState(false);
  const [rotatePaused, setRotatePaused] = useState(false);
  const [bigScreenSlide, setBigScreenSlide] = useState<0 | 1>(0);
  const [refreshing, setRefreshing] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(AUTO_REFRESH_SECONDS);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [syncError, setSyncError] = useState(false);

  const timeZone = data.settings.timeZone || 'Asia/Kolkata';
  const liveSummary = getLiveCoverageSummary(data);
  const isFresh = isLiveBannerActive(data.settings.dataFreshnessAt, nowMs);
  const showLiveNow = liveSummary.isAnyLive && isFresh && isOnline && !syncError;
  const verifiedTimestamp = formatVerifiedUpdate(
    data.settings.dataFreshnessAt,
    timeZone,
  );

  const urgentNotices = data.announcements.filter(
    (a) =>
      !a.isDemo &&
      a.status === 'published' &&
      (a.category === 'schedule' || a.category === 'official'),
  );

  // Track real browser connectivity
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setSyncError(false);
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auto-refresh loop (15s) + freshness ticker
  useEffect(() => {
    const tick = window.setInterval(() => {
      setNowMs(Date.now());
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void onRefresh()
            .then(() => setSyncError(false))
            .catch(() => setSyncError(true));
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [onRefresh]);

  // Big-screen rotating right panel (12s) unless paused
  useEffect(() => {
    if (!bigScreen || rotatePaused) return;
    const rotator = window.setInterval(() => {
      setBigScreenSlide((prev) => (prev === 0 ? 1 : 0));
    }, 12_000);
    return () => window.clearInterval(rotator);
  }, [bigScreen, rotatePaused]);

  // Escape key exits big-screen scoreboard mode
  useEffect(() => {
    if (!bigScreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBigScreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bigScreen]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
      setSyncError(false);
      setSecondsLeft(AUTO_REFRESH_SECONDS);
      setNowMs(Date.now());
    } catch {
      setSyncError(true);
    } finally {
      setRefreshing(false);
    }
  };

  const getVenueName = (venueId: string | null) => {
    if (!venueId) return TBA_LABEL;
    const v = data.venues.find((x) => x.id === venueId);
    return v ? `${v.name}, ${v.city}` : TBA_LABEL;
  };

  const getHouse = (houseId: string) =>
    data.houses.find((h) => h.id === houseId);

  const getEventTitle = (eventId: string) => {
    const ev = data.events.find((e) => e.event_id === eventId);
    return ev ? `${ev.displayName ?? ev.event_name} (${ev.gender_group})` : eventId;
  };

  const latestPublishedResults = data.publishedResults.slice(0, 6);

  // ---------------------------------------------------------------------------
  // BIG-SCREEN STADIUM SCOREBOARD MODE (1920x1080 with rotating panels)
  // ---------------------------------------------------------------------------
  if (bigScreen) {
    return (
      <div
        data-testid="live-big-screen"
        className="on-dark fixed inset-0 z-50 bg-[#14101F] text-[#FFFFFF] flex flex-col justify-between p-6 lg:p-10 overflow-hidden"
      >
        <div className="flex items-center justify-between gap-6 pb-2">
          <div>
            <p className="text-sm lg:text-base lowercase text-[#F4F0FA] font-medium">
              {data.settings.displayTitle} · Stadium Scoreboard
            </p>
            <h1 className="font-display text-4xl lg:text-6xl font-extrabold tracking-tight text-[#FFFFFF] mt-1">
              {showLiveNow ? 'LIVE CHAMPIONSHIP BOARD' : 'OFFICIAL VERIFIED BOARD'}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div
              data-testid="big-screen-status"
              className={`px-4 py-2.5 font-mono text-sm lg:text-base font-bold flex items-center gap-2.5 ${
                showLiveNow
                  ? 'bg-[#FCB632] text-[#14101F]'
                  : 'bg-[#553C9A] text-[#FFFFFF]'
              }`}
            >
              {showLiveNow ? (
                <>
                  <Radio className="w-4 h-4" aria-hidden="true" />
                  LIVE · Updated {verifiedTimestamp}
                </>
              ) : (
                <>
                  <Clock className="w-5 h-5" />
                  Last verified update {verifiedTimestamp}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setRotatePaused((prev) => !prev)}
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 bg-[#24193D] text-[#FFFFFF] hover:bg-[#553C9A] text-sm font-semibold cursor-pointer"
            >
              {rotatePaused ? (
                <>
                  <Play className="w-4 h-4" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4" />
                  Pause
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setBigScreen(false)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-[#24193D] text-[#FFFFFF] hover:bg-[#553C9A] text-sm font-semibold cursor-pointer"
            >
              <Minimize2 className="w-5 h-5" />
              Exit (Esc)
            </button>
          </div>
        </div>

        {/* Center: 4 Houses Big Scoreboard + Rotating Side Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 my-6 flex-1 min-h-0">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-2xl lg:text-4xl font-extrabold text-[#FFFFFF]">
                House Standings &amp; Medals
              </h2>
              <span className="font-mono text-sm lg:text-base text-[#F4F0FA]">
                {data.scoringConfig.status === 'TBA'
                  ? `Points: ${TBA_LABEL}`
                  : data.scoringConfig.status === 'DEMO'
                    ? 'DEMO Scoring Scheme'
                    : 'Confirmed Scoring v2.0'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5">
              {data.standings.championshipTable.map((row) => {
                const house = getHouse(row.houseId);
                return (
                  <div
                    key={row.houseId}
                    className="bg-[#24193D] px-5 py-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <span className="font-mono tabular-nums text-2xl lg:text-4xl font-bold text-[#F4F0FA] w-12 shrink-0">
                        {row.isJointRank ? `=${row.rank}` : `#${row.rank}`}
                      </span>
                      {house && <HouseCrest house={house} size="md" />}
                      <div className="min-w-0">
                        <p className="font-display text-2xl lg:text-4xl font-extrabold text-[#FFFFFF] tracking-wide truncate">
                          {row.houseName}
                        </p>
                        <p className="text-xs lg:text-sm text-[#F4F0FA]/80">
                          {row.group} · {row.colourName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-6 shrink-0 font-mono tabular-nums">
                      <div className="text-center">
                        <p className="text-xs uppercase text-[#F4F0FA]/75">G / S / B</p>
                        <p className="text-xl lg:text-3xl font-bold text-[#FFFFFF]">
                          {row.gold} / {row.silver} / {row.bronze}
                        </p>
                      </div>
                      <div className="text-right min-w-[96px]">
                        <p className="text-xs uppercase text-[#F4F0FA]/75">Points</p>
                        <p className="text-3xl lg:text-5xl font-bold text-[#FCB632]">
                          {data.scoringConfig.status === 'TBA'
                            ? 'TBA'
                            : formatPoints(row.totalPoints)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 5 cols: Auto-Rotating Panel (Slide 0: Active/Results, Slide 1: Up Next & Urgent Notices) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 min-h-0">
            <div className="bg-[#24193D] p-5 space-y-3 flex-1 overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl lg:text-3xl font-extrabold text-[#FFFFFF]">
                  {bigScreenSlide === 0
                    ? liveSummary.isAnyLive
                      ? 'In Progress Now (Provisional)'
                      : 'Latest Published Winners'
                    : 'Up Next & Official Notices'}
                </h2>
                <span className="text-xs font-mono text-[#F4F0FA]/80">
                  Panel {bigScreenSlide + 1}/2
                </span>
              </div>

              {bigScreenSlide === 0 ? (
                liveSummary.isAnyLive ? (
                  <div className="space-y-3">
                    {liveSummary.liveFixtures.map((fx) => (
                      <div
                        key={fx.match_id}
                        className="p-4 bg-[#14101F]"
                      >
                        <p className="text-xs lowercase text-[#FCB632] font-medium">
                          Provisional Score · {fx.sport} · {fx.match_id}
                        </p>
                        <p className="font-display text-2xl lg:text-3xl font-extrabold text-[#FFFFFF] mt-1">
                          {fx.homeDisplayName} {fx.home_score ?? '0'} –{' '}
                          {fx.away_score ?? '0'} {fx.awayDisplayName}
                        </p>
                      </div>
                    ))}
                    {liveSummary.liveEvents.map((ev) => (
                      <div
                        key={ev.event_id}
                        className="p-4 bg-[#14101F]"
                      >
                        <p className="text-xs lowercase text-[#FCB632] font-medium">
                          {ev.gender_group} · {ev.category}
                        </p>
                        <p className="font-display text-2xl lg:text-3xl font-extrabold text-[#FFFFFF] mt-1">
                          {ev.displayName ?? ev.event_name}
                        </p>
                        <p className="text-sm text-[#F4F0FA]/85 mt-1">
                          {formatOfficialTime(ev.startTime)} · {getVenueName(ev.venueId)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : latestPublishedResults.length > 0 ? (
                  <div className="space-y-2.5">
                    {latestPublishedResults.slice(0, 4).map((res) => (
                      <div
                        key={res.result_id}
                        className="p-3.5 bg-[#14101F] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#F4F0FA]/80 truncate">
                            {getEventTitle(res.event_id)}
                          </p>
                          <p className="text-lg lg:text-xl font-bold text-[#FFFFFF] truncate">
                            #{res.position ?? res.result_status} {res.competitor_or_team}
                          </p>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <p className="text-lg lg:text-2xl font-bold text-[#FCB632]">
                            {res.performance}
                          </p>
                          <p className="text-xs text-[#F4F0FA]/80">
                            {getHouse(res.house_id)?.name ?? res.house_id}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-lg text-[#F4F0FA] py-6">
                    No official results published yet. Verified marks appear here
                    automatically once approved and published.
                  </p>
                )
              ) : (
                <div className="space-y-3">
                  {urgentNotices.slice(0, 2).map((notice) => (
                    <div
                      key={notice.id}
                      className="p-3.5 bg-[#553C9A] space-y-1"
                    >
                      <p className="text-xs lowercase text-[#FCB632] font-semibold">
                        Urgent Notice
                      </p>
                      <p className="text-base font-bold text-[#FFFFFF]">
                        {notice.headline}
                      </p>
                    </div>
                  ))}
                  {liveSummary.upcomingEvents.slice(0, 4).map((ev) => (
                    <div
                      key={ev.event_id}
                      className="p-3 bg-[#14101F] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-base font-bold text-[#FFFFFF] truncate">
                          {ev.displayName ?? ev.event_name} ({ev.gender_group})
                        </p>
                        <p className="text-xs text-[#F4F0FA]/80">
                          {ev.date} · {formatOfficialTime(ev.startTime)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Status Ticker */}
        <div className="bg-[#24193D] px-5 py-3 flex items-center justify-between text-sm lg:text-base text-[#F4F0FA] font-mono">
          <span>
            {isOnline && !syncError ? 'Connected' : 'Offline — Cached Snapshot'} ·
            Official Dates: 02 Dec · 03 Dec · 09 Dec 2026
          </span>
          <span>Auto-refresh in {secondsLeft}s · Published results only</span>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // STANDARD LIVE COVERAGE PAGE
  // ---------------------------------------------------------------------------
  return (
    <div className="bg-[#FFFFFF] text-[#14101F]">
      {/* Full-bleed --purple-900 Live Header Strip */}
      <section className="on-dark bg-[#553C9A] text-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium lowercase text-[#F4F0FA]">
              Live Match &amp; Track Desk · Auto-refresh every {AUTO_REFRESH_SECONDS}s
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#FFFFFF]">
              Live Coverage &amp; Scoreboard
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {showLiveNow ? (
                <span
                  data-testid="live-status-badge"
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FCB632] text-[#14101F] text-xs font-bold tracking-wider uppercase"
                >
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  LIVE · Updated {verifiedTimestamp}
                </span>
              ) : (
                <span
                  data-testid="live-status-badge"
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#24193D] text-[#FFFFFF] text-xs font-semibold font-mono"
                >
                  <Clock className="w-3.5 h-3.5 text-[#FCB632]" aria-hidden="true" />
                  Last verified update {verifiedTimestamp}
                </span>
              )}

              <span
                data-testid="live-connection-state"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#F4F0FA]"
              >
                {isOnline && !syncError ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-[#3FBC9C]" aria-hidden="true" />
                    Connected
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-[#FCB632]" aria-hidden="true" />
                    Offline / Reconnecting
                  </>
                )}
              </span>

              <span className="text-xs font-mono text-[#F4F0FA]/85 tabular-nums">
                Next refresh in {secondsLeft}s
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              disabled={refreshing}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 bg-[#24193D] text-xs font-semibold text-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#553C9A] disabled:opacity-50 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh Now'}
            </button>

            <button
              type="button"
              onClick={() => setBigScreen(true)}
              data-testid="big-screen-toggle"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 bg-[#FCB632] text-[#14101F] text-xs font-bold hover:bg-[#FFD06B] cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Big-Screen Mode (1920×1080)
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">

      {/* Urgent Notices & Schedule Changes Banner */}
      {urgentNotices.length > 0 && (
        <section className="space-y-2.5">
          {urgentNotices.map((notice) => (
            <div
              key={notice.id}
              className="p-4 bg-[#F4F0FA] flex items-start gap-3 text-sm text-[#14101F]"
            >
              <Megaphone className="w-4 h-4 text-[#553C9A] mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">
                  {notice.category === 'schedule' ? 'Schedule Notice' : 'Urgent Notice'}:{' '}
                  {notice.headline}
                </p>
                <p className="text-xs text-[#4A4458] mt-0.5">{notice.body}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Active In-Progress Events & Fixtures */}
      <section className="space-y-5">
        <div className="flex items-center gap-2.5">
          <Radio className="w-5 h-5 text-[#553C9A]" aria-hidden="true" />
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#14101F]">
            In Progress Now ({liveSummary.totalLiveCount})
          </h2>
        </div>

        {liveSummary.isAnyLive ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {liveSummary.liveFixtures.map((fx) => (
              <article
                key={fx.match_id}
                className="p-6 bg-[#F4F0FA] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#4A4458]">
                  <span className="font-mono uppercase font-semibold">
                    {fx.sport} · {fx.match_id}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#FCB632] text-[#14101F] font-semibold uppercase">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    Provisional (In Progress)
                  </span>
                </div>
                <p className="font-display text-2xl font-extrabold text-[#14101F]">
                  {fx.homeDisplayName}{' '}
                  <span className="font-mono tabular-nums text-[#553C9A]">
                    {fx.home_score ?? '0'} – {fx.away_score ?? '0'}
                  </span>{' '}
                  {fx.awayDisplayName}
                </p>
                <p className="text-xs text-[#4A4458]">
                  Time: {formatOfficialTime(fx.scheduled_time)} · Venue:{' '}
                  {fx.venue ?? TBA_LABEL}
                </p>
              </article>
            ))}

            {liveSummary.liveEvents.map((ev) => (
              <article
                key={ev.event_id}
                className="p-6 bg-[#F4F0FA] flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-mono text-[#4A4458]">
                    {ev.gender_group} · {ev.category} · {ev.date}
                  </p>
                  <h3 className="font-display text-2xl font-extrabold text-[#14101F]">
                    {ev.displayName ?? ev.event_name}
                  </h3>
                  <p className="text-xs text-[#4A4458] mt-1">
                    {formatOfficialTime(ev.startTime)} · {getVenueName(ev.venueId)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className="min-h-[44px] px-4 py-2 bg-[#FFFFFF] text-xs font-bold text-[#553C9A] hover:bg-[#553C9A] hover:text-[#FFFFFF] transition-colors cursor-pointer shrink-0"
                >
                  Details
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="p-6 bg-[#F4F0FA] text-sm text-[#4A4458]">
            No matches or track heats are marked in progress right now. Last
            verified update: {verifiedTimestamp}.
          </div>
        )}
      </section>

      {/* Standings Snapshot + Latest Published Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#14101F] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#553C9A]" aria-hidden="true" />
              Verified House Standings
            </h2>
            <span className="text-xs font-mono text-[#4A4458]">
              {data.scoringConfig.status === 'TBA'
                ? `Points: ${TBA_LABEL}`
                : data.scoringConfig.status === 'DEMO'
                  ? 'DEMO Scheme'
                  : 'Published results only'}
            </span>
          </div>

          <div className="bg-[#FFFFFF] overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F0FA] text-xs text-[#4A4458] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-semibold">Rank</th>
                  <th className="py-3 px-4 font-semibold">House</th>
                  <th className="py-3 px-4 font-semibold text-right">G / S / B</th>
                  <th className="py-3 px-4 font-semibold text-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {data.standings.championshipTable.map((row) => {
                  const house = getHouse(row.houseId);
                  return (
                    <tr key={row.houseId} className="even:bg-[#F4F0FA]/50">
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#14101F]">
                        {row.isJointRank ? `=${row.rank}` : row.rank}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {house && <HouseCrest house={house} size="sm" />}
                          <div>
                            <p className="font-semibold text-[#14101F]">
                              {row.houseName}
                            </p>
                            <p className="text-xs text-[#4A4458]">{row.colourName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#4A4458]">
                        {row.gold} / {row.silver} / {row.bronze}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#14101F]">
                        {data.scoringConfig.status === 'TBA'
                          ? 'TBA'
                          : formatPoints(row.totalPoints)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#14101F]">
            Latest Published Winners &amp; Results ({data.publishedResults.length})
          </h2>

          {latestPublishedResults.length === 0 ? (
            <div className="p-6 bg-[#F4F0FA] text-sm text-[#4A4458]">
              No official results published yet. Draft, submitted, approved
              (unpublished), returned, and unpublished entries remain hidden until
              published by the Administrator.
            </div>
          ) : (
            <div className="space-y-3">
              {latestPublishedResults.map((res) => (
                <div
                  key={res.result_id}
                  className="p-4 bg-[#F4F0FA] flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-[#4A4458]">
                      {getEventTitle(res.event_id)}
                    </p>
                    <p className="font-semibold text-[#14101F] mt-0.5">
                      #{res.position ?? res.result_status} · {res.competitor_or_team}
                    </p>
                    <p className="text-xs text-[#4A4458]">
                      {getHouse(res.house_id)?.name ?? res.house_id}
                      {res.medal_award !== 'none' ? ` · ${res.medal_award}` : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-bold text-[#553C9A]">{res.performance}</p>
                    <p className="text-[11px] text-[#4A4458]">
                      Rev {res.revision}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Upcoming Events Queue */}
      <section className="space-y-4">
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#14101F]">
          Up Next on the Official Schedule
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {liveSummary.upcomingEvents.map((ev) => (
            <button
              key={ev.event_id}
              type="button"
              onClick={() => onSelectEvent(ev)}
              className="min-h-[44px] text-left p-5 bg-[#F4F0FA] hover:bg-[#E4DEF0]/60 transition-colors cursor-pointer"
            >
              <p className="text-xs font-mono text-[#553C9A] font-semibold">
                {ev.date} · {formatOfficialTime(ev.startTime)}
              </p>
              <p className="font-semibold text-[#14101F] mt-1">
                {ev.displayName ?? ev.event_name} ({ev.gender_group})
              </p>
              <p className="text-xs text-[#4A4458] mt-1">
                Venue: {getVenueName(ev.venueId)}
              </p>
            </button>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
