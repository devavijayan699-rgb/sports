import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  Download,
  MapPin,
  Printer,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import { resolveBracketFixtures } from '../domain/bracketEngine';
import { buildScheduleIcs, downloadIcsFile } from '../domain/icsExport';
import { formatVerifiedUpdate, isLiveBannerActive } from '../domain/liveCoverage';
import {
  formatOfficialTime,
  KALPETTA_FACILITY_CHECKLIST,
  TBA_LABEL,
} from '../domain/officialValues';
import { formatPoints } from '../domain/scoringEngine';
import type { HouseId, PublicBootstrapPayload, SportEvent } from '../domain/types';
import { HouseCrest } from '../components/HouseCrest';
import { VenueMapSection } from '../components/VenueMapSection';

export type ScheduleTab = 'programme' | 'planner' | 'venues';
type ProgrammeGrouping = 'day' | 'venue' | 'team';

interface ScheduleVenuesViewProps {
  data: PublicBootstrapPayload;
  initialSubTab?: ScheduleTab;
  followedEventIds: string[];
  followedHouseIds: HouseId[];
  onToggleFollow: (eventId: string) => void;
  onToggleFollowHouse: (houseId: HouseId) => void;
  onSelectEvent: (event: SportEvent) => void;
}

export function ScheduleVenuesView({
  data,
  initialSubTab = 'programme',
  followedEventIds,
  followedHouseIds,
  onToggleFollow,
  onToggleFollowHouse,
  onSelectEvent,
}: ScheduleVenuesViewProps) {
  const [subTab, setSubTab] = useState<ScheduleTab>(initialSubTab);
  const [grouping, setGrouping] = useState<ProgrammeGrouping>('day');
  const [selectedHouseView, setSelectedHouseView] = useState<HouseId>('group-a');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const followedEvents = data.events.filter((e) =>
    followedEventIds.includes(e.event_id),
  );
  const followedHouses = data.houses.filter((h) =>
    followedHouseIds.includes(h.id),
  );
  const resolvedFixtures = [
    ...resolveBracketFixtures(
      data.fixtures.filter((f) => f.sport === 'football'),
      data.houses,
    ),
    ...resolveBracketFixtures(
      data.fixtures.filter((f) => f.sport === 'cricket'),
      data.houses,
    ),
  ];
  const liveFresh = isLiveBannerActive(data.settings.dataFreshnessAt);

  const happeningNowEvents = data.events.filter((e) => e.status === 'live');
  const upNextEvents = data.events
    .filter((e) => e.status === 'scheduled')
    .slice(0, 3);

  const getVenueName = (venueId: string | null) => {
    if (!venueId) return TBA_LABEL;
    const v = data.venues.find((item) => item.id === venueId);
    return v ? `${v.name}, ${v.city}` : venueId;
  };

  const handleExportFullIcs = () => {
    const ics = buildScheduleIcs({
      calendarName: `${data.settings.displayTitle} — Official Schedule`,
      events: data.events,
      venues: data.venues,
      includeClosingCeremony: true,
    });
    downloadIcsFile('invictus-2-0-schedule-2026.ics', ics);
  };

  const handleExportPlannerIcs = () => {
    const plannerEvents =
      followedEvents.length > 0 ? followedEvents : data.events;
    const ics = buildScheduleIcs({
      calendarName: `${data.settings.displayTitle} — My Personal Plan`,
      events: plannerEvents,
      venues: data.venues,
    });
    downloadIcsFile('invictus-2-0-my-plan.ics', ics);
  };

  const renderEventRow = (ev: SportEvent) => {
    const isFollowed = followedEventIds.includes(ev.event_id);
    const isPostponedOrCanceled = ev.status === 'canceled';
    return (
      <div
        key={ev.event_id}
        className="px-5 py-4 bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F4F0FA]/70 transition-colors"
      >
        <div>
          <button
            type="button"
            onClick={() => onSelectEvent(ev)}
            className="text-left group cursor-pointer"
          >
            <p className="text-base font-semibold text-[#14101F] group-hover:text-[#553C9A] group-hover:underline">
              {ev.displayName ?? ev.event_name}
            </p>
          </button>
          <p className="text-xs text-[#4A4458] mt-0.5">
            {ev.date} · {ev.gender_group} · {ev.category} · {ev.subcategory} ·{' '}
            <span className="font-mono text-[#14101F]">
              {formatOfficialTime(ev.startTime)}
            </span>{' '}
            · <span>{getVenueName(ev.venueId)}</span>
            {ev.updatedAt && (
              <span className="ml-2 font-mono text-[11px] text-[#553C9A] font-semibold">
                · Rescheduled / Updated {formatVerifiedUpdate(ev.updatedAt)}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <span
            className={`text-xs font-semibold ${
              ev.status === 'live'
                ? 'px-2 py-0.5 bg-[#553C9A] text-[#FFFFFF]'
                : ev.status === 'completed'
                  ? 'text-[#553C9A]'
                  : isPostponedOrCanceled
                    ? 'px-2 py-0.5 bg-[#FCB632] text-[#14101F]'
                    : 'text-[#4A4458]'
            }`}
          >
            {ev.status === 'live'
              ? liveFresh
                ? 'LIVE'
                : 'In progress'
              : isPostponedOrCanceled
                ? 'Postponed / Canceled'
                : ev.status[0].toUpperCase() + ev.status.slice(1)}
          </span>
          <button
            type="button"
            onClick={() => onToggleFollow(ev.event_id)}
            aria-label={
              isFollowed
                ? `Remove ${ev.event_name} (${ev.gender_group}) from planner`
                : `Follow ${ev.event_name} (${ev.gender_group}) in planner`
            }
            className={`no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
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
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 pb-20">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-2">
        <div>
          <p className="text-xs font-medium lowercase text-[#553C9A]">
            Three-Day Competition Programme · Asia/Kolkata (IST) · Last verified
            update {formatVerifiedUpdate(data.settings.dataFreshnessAt)}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14101F] mt-1">
            Schedule, Planner &amp; Venues
          </h1>
        </div>

        <div className="flex flex-wrap lg:justify-end items-center gap-2.5 no-print max-w-full">
          <div
            role="tablist"
            aria-label="Schedule sections"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F0FA] max-w-full"
          >
            {(
              [
                { id: 'programme', label: '3-Day Timetable' },
                {
                  id: 'planner',
                  label: `My Planner (${followedEvents.length + followedHouses.length})`,
                },
                { id: 'venues', label: 'Venues & Visitor Guide' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={subTab === tab.id}
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[#553C9A] text-[#FFFFFF]'
                    : 'text-[#4A4458] hover:text-[#14101F] hover:bg-[#FFFFFF]/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportFullIcs}
              data-testid="export-schedule-ics"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export .ics
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>
      </div>

      {/* SUBTAB 1: 3-DAY PROGRAMME (Day / Venue / House Views + Happening Now / Up Next) */}
      {subTab === 'programme' && (
        <div className="space-y-8">
          {/* Happening Now & Up Next Strip */}
          <section className="bg-[#F4F0FA] p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <p className="text-xs font-medium lowercase text-[#553C9A] flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                Happening Now ({happeningNowEvents.length})
              </p>
              {happeningNowEvents.length === 0 ? (
                <p className="text-xs text-[#4A4458]">
                  No events are in progress right now. Competition runs 2 Dec, 3 Dec,
                  and 9 Dec 2026.
                </p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {happeningNowEvents.map((ev) => (
                    <li key={ev.event_id}>
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="font-semibold text-[#14101F] hover:text-[#553C9A] hover:underline cursor-pointer"
                      >
                        {ev.displayName ?? ev.event_name} ({ev.gender_group})
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2 md:pl-2">
              <p className="text-xs font-medium lowercase text-[#4A4458]">
                Up Next on Schedule
              </p>
              <ul className="space-y-1.5 text-xs">
                {upNextEvents.map((ev) => (
                  <li key={ev.event_id} className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(ev)}
                      className="font-semibold text-[#14101F] hover:text-[#553C9A] hover:underline cursor-pointer text-left"
                    >
                      {ev.displayName ?? ev.event_name} ({ev.gender_group})
                    </button>
                    <span className="font-mono text-[#4A4458] shrink-0">
                      {ev.date} · {formatOfficialTime(ev.startTime)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Grouping Switcher: By Day | By Venue | By House/Team */}
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="inline-flex items-center gap-1 p-1 bg-[#F4F0FA]">
              {(
                [
                  { id: 'day', label: 'Day View (Calendar)' },
                  { id: 'venue', label: 'Venue View' },
                  { id: 'team', label: 'Per-House View' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setGrouping(mode.id)}
                  className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    grouping === mode.id
                      ? 'bg-[#553C9A] text-[#FFFFFF]'
                      : 'text-[#4A4458] hover:text-[#14101F]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {grouping === 'team' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {data.houses.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedHouseView(h.id)}
                    className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      selectedHouseView === h.id
                        ? 'bg-[#553C9A] text-[#FFFFFF]'
                        : 'bg-[#F4F0FA] text-[#4A4458] hover:bg-[#E4DEF0] hover:text-[#14101F]'
                    }`}
                  >
                    {h.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* GROUPING 1: BY DAY */}
          {grouping === 'day' && (
            <div className="space-y-10">
              {data.schedule.map((day) => {
                const dayEvents = data.events.filter((e) => e.date === day.date);
                const venue = day.venueId
                  ? data.venues.find((v) => v.id === day.venueId)
                  : null;

                return (
                  <section key={day.id} className="space-y-3">
                    <div className="p-6 bg-[#F4F0FA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-[#553C9A]">
                          <span className="lowercase">{day.date} · {day.startTime ?? 'Start time:'}</span>{!day.startTime ? ` ${TBA_LABEL}` : ''}
                        </p>
                        <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-0.5">
                          {day.label}
                        </h2>
                      </div>
                      <div className="text-sm text-[#4A4458] sm:text-right">
                        <p className="font-medium text-[#14101F]">
                          {venue ? venue.name : `Venue: ${TBA_LABEL}`}
                        </p>
                        <p className="text-xs text-[#4A4458] mt-0.5">
                          {venue
                            ? `${venue.city}, ${venue.district}, ${venue.state}`
                            : day.venueStatus}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {dayEvents.map((ev) => renderEventRow(ev))}

                      {day.date === '2026-12-02' && resolvedFixtures.length > 0 && (
                        <div className="p-5 bg-[#F4F0FA] space-y-3">
                          <p className="text-xs font-medium lowercase text-[#553C9A]">
                            Scheduled Knockout Fixtures (Football &amp; Cricket)
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {resolvedFixtures.map((fx) => (
                              <div
                                key={fx.match_id}
                                className="p-3.5 bg-[#FFFFFF] text-xs flex items-center justify-between gap-3"
                              >
                                <div>
                                  <p className="font-semibold text-[#14101F]">
                                    {fx.match_id} ({fx.sport.toUpperCase()}) ·{' '}
                                    {fx.homeDisplayName} vs {fx.awayDisplayName}
                                  </p>
                                  <p className="text-[#4A4458] font-mono mt-0.5">
                                    {formatOfficialTime(fx.scheduled_time)} ·{' '}
                                    {fx.venue ?? `Venue: ${TBA_LABEL}`}
                                    {fx.updatedAt
                                      ? ` · Updated ${formatVerifiedUpdate(fx.updatedAt)}`
                                      : ''}
                                  </p>
                                </div>
                                <span className="font-mono uppercase text-[11px] font-semibold text-[#553C9A] shrink-0">
                                  {fx.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {day.date === '2026-12-09' && (
                        <div className="px-5 py-4 bg-[#F4F0FA] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-base font-semibold text-[#14101F]">
                              Closing Ceremony &amp; Championship Awards
                            </p>
                            <p className="text-xs text-[#4A4458] mt-0.5">
                              Ceremony · Overall House Trophy &amp; Medal Presentation · Time:{' '}
                              {TBA_LABEL}
                            </p>
                          </div>
                          <span className="text-xs text-[#4A4458]">
                            M. K. Jinachandran Memorial District Stadium
                          </span>
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {/* GROUPING 2: BY VENUE */}
          {grouping === 'venue' && (
            <div className="space-y-8">
              {data.venues.map((venue) => {
                const venueEvents = data.events.filter(
                  (e) => e.venueId === venue.id,
                );
                return (
                  <section key={venue.id} className="space-y-3">
                    <div className="p-5 bg-[#F4F0FA]">
                      <p className="text-xs font-medium lowercase text-[#553C9A]">
                        Confirmed Venue · {venueEvents.length} Events
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14101F] mt-0.5">
                        {venue.name}, {venue.city}
                      </h2>
                    </div>
                    <div className="space-y-2">
                      {venueEvents.map((ev) => renderEventRow(ev))}
                    </div>
                  </section>
                );
              })}

              <section className="space-y-3">
                <div className="p-5 bg-[#F4F0FA]">
                  <p className="text-xs font-medium lowercase text-[#553C9A]">
                    Pending Committee Confirmation · Team Sports Days 1 &amp; 2
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14101F] mt-0.5">
                    Venue: {TBA_LABEL}
                  </h2>
                </div>
                <div className="space-y-2">
                  {data.events
                    .filter((e) => !e.venueId)
                    .map((ev) => renderEventRow(ev))}
                </div>
              </section>
            </div>
          )}

          {/* GROUPING 3: PER-HOUSE VIEW */}
          {grouping === 'team' && (() => {
            const activeHouse = data.houses.find(
              (h) => h.id === selectedHouseView,
            )!;
            const houseFixtures = resolvedFixtures.filter(
              (fx) =>
                fx.homeHouseId === selectedHouseView ||
                fx.awayHouseId === selectedHouseView,
            );
            return (
              <section className="space-y-3">
                <div className="p-5 bg-[#F4F0FA] flex items-center gap-3.5">
                  <HouseCrest house={activeHouse} size="md" />
                  <div>
                    <p className="text-xs font-medium lowercase text-[#553C9A]">
                      Per-House Schedule · {activeHouse.group} ·{' '}
                      {activeHouse.colourName}
                    </p>
                    <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                      {activeHouse.name} — Full Programme
                    </h2>
                  </div>
                </div>

                {houseFixtures.length > 0 && (
                  <div className="p-5 bg-[#F4F0FA] space-y-2.5">
                    <p className="text-xs font-medium lowercase text-[#553C9A]">
                      Confirmed Knockout Matches ({houseFixtures.length})
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {houseFixtures.map((fx) => (
                        <div
                          key={fx.match_id}
                          className="p-3.5 bg-[#FFFFFF] text-xs"
                        >
                          <p className="font-semibold text-[#14101F]">
                            {fx.match_id} ({fx.sport.toUpperCase()}) ·{' '}
                            {fx.homeDisplayName} vs {fx.awayDisplayName}
                          </p>
                          <p className="font-mono text-[#4A4458] mt-0.5">
                            {fx.scheduled_date ?? '2026-12-02'} ·{' '}
                            {formatOfficialTime(fx.scheduled_time)} ·{' '}
                            {fx.venue ?? `Venue: ${TBA_LABEL}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {data.events.map((ev) => renderEventRow(ev))}
                </div>
              </section>
            );
          })()}
        </div>
      )}

      {/* SUBTAB 2: PERSONAL PLANNER (with .ics export) */}
      {subTab === 'planner' && (
        <div className="space-y-8">
          <section className="bg-[#F4F0FA] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                  My Personal Sports Day Planner
                </h2>
                <p className="text-sm text-[#4A4458] mt-1">
                  Follow houses and events across all three competition days—saved
                  locally in your browser with no login required.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-[#4A4458]">
                  {followedHouses.length} house{followedHouses.length === 1 ? '' : 's'} ·{' '}
                  {followedEvents.length} event{followedEvents.length === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={handleExportPlannerIcs}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download My Plan (.ics)
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-medium lowercase text-[#553C9A]">
                Followed Houses / Teams
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.houses.map((house) => {
                  const isFollowed = followedHouseIds.includes(house.id);
                  const standing = data.standings.championshipTable.find(
                    (s) => s.houseId === house.id,
                  );
                  return (
                    <div
                      key={house.id}
                      className={`p-3.5 flex items-center justify-between gap-3 ${
                        isFollowed
                          ? 'bg-[#FFFFFF]'
                          : 'bg-[#FFFFFF]/80'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <HouseCrest house={house} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#14101F] truncate">
                            {house.name}
                          </p>
                          <p className="text-[11px] font-mono text-[#4A4458]">
                            {standing
                              ? `G${standing.gold} S${standing.silver} B${standing.bronze} · ${
                                  data.scoringConfig.status === 'TBA'
                                    ? 'TBA'
                                    : `${formatPoints(standing.totalPoints)} pts`
                                }`
                              : house.group}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFollowHouse(house.id)}
                        aria-label={
                          isFollowed
                            ? `Unfollow house ${house.name}`
                            : `Follow house ${house.name}`
                        }
                        className={`px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                          isFollowed
                            ? 'bg-[#553C9A] text-[#FFFFFF]'
                            : 'bg-[#F4F0FA] text-[#4A4458] hover:bg-[#E4DEF0] hover:text-[#14101F]'
                        }`}
                      >
                        {isFollowed ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-medium lowercase text-[#553C9A]">
                Followed Events
              </h3>
              {followedEvents.length === 0 ? (
                <div className="py-8 bg-[#FFFFFF] p-6 text-center space-y-3">
                  <p className="text-base font-semibold text-[#14101F]">
                    No events saved in your planner yet
                  </p>
                  <p className="text-sm text-[#4A4458] max-w-md mx-auto">
                    Click &ldquo;Follow&rdquo; on any event in the 3-Day Timetable
                    or Event Directory to track its schedule, venue updates, and
                    export a personal `.ics` calendar file.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubTab('programme')}
                    className="px-4 py-2 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                  >
                    Browse 3-Day Timetable
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {followedEvents.map((ev) => (
                    <div
                      key={ev.event_id}
                      className="p-4 bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          className="text-left font-semibold text-[#14101F] hover:text-[#553C9A] hover:underline cursor-pointer"
                        >
                          {ev.displayName ?? ev.event_name} ({ev.gender_group})
                        </button>
                        <p className="text-xs text-[#4A4458] mt-0.5 font-mono">
                          {ev.date} · {formatOfficialTime(ev.startTime)} ·{' '}
                          {getVenueName(ev.venueId)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFollow(ev.event_id)}
                        className="self-start sm:self-auto px-3 py-1.5 text-xs font-medium bg-[#F4F0FA] text-[#4A4458] hover:bg-[#E4DEF0] hover:text-[#14101F] transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 3: VENUES & VISITOR GUIDE (with complete TBA facility/emergency checklist) */}
      {subTab === 'venues' && (
        <div className="space-y-8">
          {data.venues.map((venue) => (
            <section
              key={venue.id}
              className="bg-[#F4F0FA] p-6 sm:p-8 space-y-6"
            >
              <div className="pb-2">
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Confirmed Venue · 9 December 2026 (Athletics &amp; Closing Ceremony)
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#14101F] mt-1">
                  {venue.name}
                </h2>
                <p className="text-sm text-[#4A4458] mt-1">
                  Also known as: {venue.alsoKnownAs.join(' · ')}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-sm">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#553C9A] mt-1 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#14101F]">
                        Address for Directions
                      </p>
                      <p className="text-[#4A4458] mt-0.5 leading-relaxed">
                        {venue.addressForDirections}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Calendar className="w-4 h-4 text-[#553C9A] mt-1 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#14101F]">
                        Operational Status &amp; Organiser Note
                      </p>
                      <p className="text-[#4A4458] mt-0.5 leading-relaxed">
                        {venue.venueStatus}
                      </p>
                      <p className="text-xs text-[#4A4458] mt-1">
                        {venue.sourceNote}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="font-semibold text-[#14101F]">
                      Confirmed Venue Profile
                    </p>
                    <ul className="mt-1.5 space-y-1.5 list-disc pl-5 text-[#4A4458]">
                      {venue.facilities.map((fac) => (
                        <li key={fac}>{fac}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="font-semibold text-[#14101F]">
                      Accessibility &amp; Spectator Support
                    </p>
                    <p className="text-[#4A4458] mt-1 leading-relaxed">
                      {venue.accessibilityNotes}
                    </p>
                  </div>
                </div>
              </div>

              {/* Structured Visitor Facilities & Emergency Checklist (never invents unverified info) */}
              <div className="pt-2 space-y-3">
                <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#553C9A]" />
                  Visitor Facilities, Medical &amp; Emergency Checklist
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {KALPETTA_FACILITY_CHECKLIST.map((item) => (
                    <div
                      key={item.label}
                      className="p-3.5 bg-[#FFFFFF] text-xs"
                    >
                      <p className="font-semibold text-[#14101F]">{item.label}</p>
                      <p className="font-mono text-[#4A4458] mt-1">{item.status}</p>
                      <p className="text-[#4A4458] mt-0.5 capitalize">
                        {item.verified ? `Verified · ${item.category}` : `Unverified · ${item.category}`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <VenueMapSection venue={venue} />
            </section>
          ))}

          {/* Pending TBA Venues */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-[#F4F0FA] p-6 space-y-2">
              <p className="text-xs font-medium lowercase text-[#553C9A]">2 December 2026</p>
              <h3 className="font-display text-2xl font-extrabold text-[#14101F]">
                Team Sports Day 1 Grounds
              </h3>
              <p className="text-sm text-[#4A4458]">
                Hosting Football, Cricket, and Girls’ Penalty Shootout.
              </p>
              <p className="text-sm font-semibold text-[#14101F] pt-2">
                Venue Status: {TBA_LABEL}
              </p>
            </section>

            <section className="bg-[#F4F0FA] p-6 space-y-2">
              <p className="text-xs font-medium lowercase text-[#553C9A]">3 December 2026</p>
              <h3 className="font-display text-2xl font-extrabold text-[#14101F]">
                Team Sports Day 2 Courts &amp; Grounds
              </h3>
              <p className="text-sm text-[#4A4458]">
                Hosting Kho-Kho and Boys’ &amp; Girls’ Badminton (Singles &amp; Doubles).
              </p>
              <p className="text-sm font-semibold text-[#14101F] pt-2">
                Venue Status: {TBA_LABEL}
              </p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
