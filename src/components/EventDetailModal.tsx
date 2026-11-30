import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  MapPin,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { resolveBracketFixtures } from '../domain/bracketEngine';
import {
  formatOfficialTime,
  TBA_LABEL,
} from '../domain/officialValues';
import type {
  AthleteEntry,
  BracketFixture,
  EventResult,
  House,
  ScoringSchemeConfig,
  SportEvent,
  Venue,
} from '../domain/types';

interface EventDetailModalProps {
  event: SportEvent | null;
  venues: Venue[];
  houses: House[];
  entries: AthleteEntry[];
  fixtures: BracketFixture[];
  publishedResults: EventResult[];
  scoringConfig: ScoringSchemeConfig;
  isFollowed: boolean;
  onToggleFollow: (eventId: string) => void;
  onSelectAthlete?: (entry: AthleteEntry) => void;
  onClose: () => void;
}

type EventDetailTab =
  | 'overview'
  | 'rules'
  | 'format'
  | 'entries'
  | 'startlist'
  | 'schedule'
  | 'results';

const DETAIL_TABS: Array<{ id: EventDetailTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'rules', label: 'Rules' },
  { id: 'format', label: 'Format' },
  { id: 'entries', label: 'Entry List' },
  { id: 'startlist', label: 'Start List' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'results', label: 'Results & Winners' },
];

export function EventDetailModal({
  event,
  venues,
  houses,
  entries,
  fixtures,
  publishedResults,
  scoringConfig,
  isFollowed,
  onToggleFollow,
  onSelectAthlete,
  onClose,
}: EventDetailModalProps) {
  const [activeTab, setActiveTab] = useState<EventDetailTab>('overview');

  useEffect(() => {
    setActiveTab('overview');
  }, [event?.event_id]);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  const venue = event.venueId
    ? venues.find((v) => v.id === event.venueId)
    : null;
  const scale = scoringConfig.scoring[event.scoring_category];
  const eventEntries = entries.filter((e) => e.eventIds.includes(event.event_id));
  const approvedEntries = eventEntries.filter((e) => e.approved && !e.isDemo);
  const demoEntries = eventEntries.filter((e) => e.isDemo);
  const eventResults = publishedResults
    .filter((r) => r.event_id === event.event_id)
    .sort((a, b) => (a.position ?? 99) - (b.position ?? 99));

  const eventFixtures = resolveBracketFixtures(
    fixtures.filter((f) => f.event_id === event.event_id),
    houses,
  );

  const getHouseName = (id: string) =>
    houses.find((h) => h.id === id)?.name ?? id;

  const squadRuleLabel = (() => {
    if (event.minParticipants && event.maxParticipants) {
      return `Squad size: ${event.minParticipants}–${event.maxParticipants} players per house`;
    }
    if (event.minParticipants && !event.maxParticipants) {
      return `Minimum participants: Min: ${event.minParticipants} players per house`;
    }
    if (event.teamRosterMin && event.teamRosterMax) {
      return `Gender squad: ${event.teamRosterMin}–${event.teamRosterMax} players per house (max ${event.maxSubstitutesPerGender ?? 1} substitute)`;
    }
    return `Roster / entry limit: ${event.limitScope ?? TBA_LABEL}`;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14101F]/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FFFFFF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-6 bg-[#F4F0FA]">
          <div>
            <p className="text-xs font-medium text-[#553C9A]">
              <span className="lowercase">{event.category} · {event.subcategory} · {event.gender_group}</span> ·{' '}
              <span className="font-mono">{event.event_id}</span>
            </p>
            <h2
              id="event-detail-title"
              className="mt-1 font-display text-3xl font-extrabold text-[#14101F]"
            >
              {event.displayName ?? event.event_name}
            </h2>
            <p className="text-xs text-[#4A4458] mt-1">
              Status: <span className="font-semibold capitalize text-[#14101F]">{event.status}</span> ·
              Coordinator: {TBA_LABEL}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="inline-flex items-center justify-center w-10 h-10 bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 7 Explicit Tabs */}
        <div className="px-6 pt-4 bg-[#FFFFFF] overflow-x-auto">
          <div
            role="tablist"
            aria-label="Event detail sections"
            className="flex items-center gap-1 min-w-max pb-3"
          >
            {DETAIL_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-[#553C9A] text-[#FFFFFF]'
                    : 'text-[#4A4458] hover:bg-[#F4F0FA] hover:text-[#14101F]'
                }`}
              >
                {tab.label}
                {tab.id === 'entries' && ` (${eventEntries.length})`}
                {tab.id === 'results' && ` (${eventResults.length})`}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="flex items-start gap-2.5 p-3.5 bg-[#F4F0FA]">
                  <Calendar className="w-4 h-4 text-[#553C9A] mt-0.5 shrink-0" />
                  <div>
                    <dt className="text-xs text-[#4A4458]">Scheduled Date &amp; Time</dt>
                    <dd className="font-medium text-[#14101F] font-mono tabular-nums mt-0.5">
                      {event.date} · {formatOfficialTime(event.startTime)}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3.5 bg-[#F4F0FA]">
                  <MapPin className="w-4 h-4 text-[#553C9A] mt-0.5 shrink-0" />
                  <div>
                    <dt className="text-xs text-[#4A4458]">Venue</dt>
                    <dd className="font-medium text-[#14101F] mt-0.5">
                      {venue ? `${venue.name}, ${venue.city}` : TBA_LABEL}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3.5 bg-[#F4F0FA]">
                  <Trophy className="w-4 h-4 text-[#553C9A] mt-0.5 shrink-0" />
                  <div>
                    <dt className="text-xs text-[#4A4458]">
                      {scoringConfig.status === 'DEMO'
                        ? `DEMO Points Scale (${event.scoring_category})`
                        : `Points Scale (${event.scoring_category})`}
                    </dt>
                    <dd className="font-mono tabular-nums font-medium text-[#14101F] mt-0.5">
                      {scoringConfig.status === 'TBA'
                        ? `Points: ${TBA_LABEL}`
                        : `1st: ${scale['1']} · 2nd: ${scale['2']} · 3rd: ${scale['3']} · 4th+: 0`}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3.5 bg-[#F4F0FA]">
                  <Users className="w-4 h-4 text-[#553C9A] mt-0.5 shrink-0" />
                  <div>
                    <dt className="text-xs text-[#4A4458]">Participants &amp; Coordinator</dt>
                    <dd className="font-medium text-[#14101F] mt-0.5">
                      {squadRuleLabel}
                      <span className="block text-xs text-[#4A4458] mt-0.5">
                        Event Coordinator: {TBA_LABEL}
                      </span>
                    </dd>
                  </div>
                </div>
              </dl>

              {(event.event_id === 'ath-girls-walk-25' ||
                event.distanceMetres === null) && (
                <p className="text-sm text-[#4A4458] p-3.5 bg-[#F4F0FA]">
                  <strong className="text-[#14101F]">Confirmed Distance:</strong> {TBA_LABEL} (per Official Resource Kit v1.0.0 — distance is never guessed).
                </p>
              )}
              {typeof event.distanceMetres === 'number' && (
                <p className="text-sm text-[#4A4458] p-3.5 bg-[#F4F0FA]">
                  <strong className="text-[#14101F]">Confirmed Distance:</strong> {event.distanceMetres} metres
                </p>
              )}
            </div>
          )}

          {/* TAB 2: RULES */}
          {activeTab === 'rules' && (
            <div className="space-y-4 text-sm text-[#4A4458]">
              <div className="p-4 bg-[#F4F0FA] space-y-2">
                <p className="font-semibold text-[#14101F]">Official Scoring &amp; Eligibility Rules</p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong className="text-[#14101F]">Scoring category:</strong>{' '}
                    <span className="capitalize">{event.scoring_category}</span>{' '}
                    {scoringConfig.status === 'TBA'
                      ? `(Points: ${TBA_LABEL})`
                      : `(${scale['1']} / ${scale['2']} / ${scale['3']} / 0)`}
                  </li>
                  <li>
                    <strong className="text-[#14101F]">Roster &amp; entry bounds:</strong> {squadRuleLabel}
                  </li>
                  {event.scoring_category === 'badminton' && (
                    <li>
                      <strong className="text-[#14101F]">Badminton exception:</strong> All badminton formats (singles, doubles, and team) use the 10 / 6 / 4 / 0 individual points scale.
                    </li>
                  )}
                  <li>
                    <strong className="text-[#14101F]">Approval requirement:</strong> Only Administrator-approved and published results count toward official standings and medals.
                  </li>
                  <li>
                    <strong className="text-[#14101F]">Non-finishers:</strong> DNS, DNF, DQ, and withdrawn entries earn 0 points.
                  </li>
                </ul>
              </div>
              {event.sourceNote && (
                <p className="text-xs text-[#4A4458]">
                  <strong className="text-[#14101F]">Official Source Note:</strong> {event.sourceNote}
                </p>
              )}
              {event.formatClarificationNeeded && (
                <p className="text-xs text-[#4A4458]">
                  <strong className="text-[#14101F]">Committee Clarification Pending:</strong> {event.formatClarificationNeeded}
                </p>
              )}
            </div>
          )}

          {/* TAB 3: FORMAT */}
          {activeTab === 'format' && (
            <div className="space-y-4 text-sm text-[#4A4458]">
              <div className="p-4 bg-[#F4F0FA] space-y-2">
                <p className="text-xs font-medium lowercase text-[#553C9A]">Competition Format</p>
                <p className="text-lg font-semibold text-[#14101F]">{event.competitionFormat}</p>
                <p className="text-[#4A4458]">{squadRuleLabel}</p>
                <p className="text-xs text-[#4A4458]">
                  Progression / Heats &amp; Lane Allocation: {event.formatClarificationNeeded ?? TBA_LABEL}
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: ENTRY LIST */}
          {activeTab === 'entries' && (
            <div className="space-y-4">
              {approvedEntries.length === 0 ? (
                <p className="text-sm text-[#4A4458] p-4 bg-[#F4F0FA]">
                  Official approved entry list for this event is {TBA_LABEL}.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {approvedEntries.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectAthlete) {
                            onClose();
                            onSelectAthlete(entry);
                          }
                        }}
                        className="w-full text-left px-4 py-2.5 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between text-sm transition-colors cursor-pointer"
                      >
                        <div>
                          <span className="font-medium text-[#14101F]">{entry.displayName}</span>
                          <span className="text-[#4A4458] ml-2 text-xs">
                            {getHouseName(entry.houseId)} · {entry.genderCategory}
                          </span>
                        </div>
                        <span className="text-xs font-mono font-semibold text-[#553C9A]">Approved Entry</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {demoEntries.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#14101F]">
                    <span className="inline-block px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] mr-1.5 font-semibold">
                      DEMO
                    </span>
                    <span className="lowercase">Sample Entries ({demoEntries.length}) — Not Official</span>
                  </p>
                  <ul className="space-y-1.5">
                    {demoEntries.map((entry) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectAthlete) {
                              onClose();
                              onSelectAthlete(entry);
                            }
                          }}
                          className="w-full text-left px-4 py-2.5 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between text-sm transition-colors cursor-pointer"
                        >
                          <div>
                            <span className="font-medium text-[#14101F]">{entry.displayName}</span>
                            <span className="text-[#4A4458] ml-2 text-xs">
                              {getHouseName(entry.houseId)} · {entry.genderCategory}
                            </span>
                          </div>
                          <span className="text-xs font-mono px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-semibold">
                            DEMO Sample
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: START LIST */}
          {activeTab === 'startlist' && (
            <div className="space-y-4 text-sm">
              {approvedEntries.length === 0 ? (
                <div className="p-4 bg-[#F4F0FA] space-y-1">
                  <p className="font-semibold text-[#14101F]">
                    Official Start List: {TBA_LABEL}
                  </p>
                  <p className="text-[#4A4458] text-xs">
                    Lane assignments, heat seedings, and match order will be published here once confirmed by the Organisers.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Order / Bib</th>
                        <th className="py-2.5 px-3 font-semibold">Athlete / Squad</th>
                        <th className="py-2.5 px-3 font-semibold">House</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Lane / Heat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {approvedEntries.map((entry, idx) => (
                        <tr key={entry.id} className="even:bg-[#F4F0FA]/50">
                          <td className="py-2.5 px-3 font-mono text-xs text-[#4A4458]">
                            #{idx + 1} · {entry.id}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#14101F]">
                            {entry.displayName}
                          </td>
                          <td className="py-2.5 px-3 text-[#4A4458]">
                            {getHouseName(entry.houseId)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-xs text-[#4A4458]">
                            {TBA_LABEL}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: SCHEDULE */}
          {activeTab === 'schedule' && (
            <div className="space-y-4 text-sm">
              <div className="p-4 bg-[#F4F0FA] space-y-1.5">
                <p className="text-xs font-mono text-[#4A4458]">
                  Official Date: {event.date} · Start Time: {formatOfficialTime(event.startTime)}
                </p>
                <p className="font-semibold text-[#14101F]">
                  Venue: {venue ? `${venue.name}, ${venue.city}` : TBA_LABEL}
                </p>
                {event.updatedAt && (
                  <p className="text-xs text-[#553C9A] font-mono font-semibold">
                    Last schedule update: {new Date(event.updatedAt).toLocaleString('en-IN')}
                  </p>
                )}
              </div>

              {eventFixtures.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium lowercase text-[#553C9A]">
                    Knockout Match Schedule ({eventFixtures.length})
                  </p>
                  <ul className="space-y-2">
                    {eventFixtures.map((fx) => (
                      <li key={fx.match_id} className="bg-[#F4F0FA] px-4 py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#14101F]">
                            {fx.match_id}: {fx.homeDisplayName} vs {fx.awayDisplayName}
                          </p>
                          <p className="text-xs text-[#4A4458] font-mono">
                            {fx.scheduled_date ?? event.date} · {formatOfficialTime(fx.scheduled_time)} ·{' '}
                            {fx.venue ?? `Venue: ${TBA_LABEL}`}
                          </p>
                        </div>
                        <span className="text-xs font-mono uppercase text-[#553C9A] font-semibold">{fx.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: RESULTS & WINNERS */}
          {activeTab === 'results' && (
            <div>
              {eventResults.length === 0 ? (
                <p className="text-sm text-[#4A4458] py-4 px-4 bg-[#F4F0FA]">
                  No approved results have been published for this event yet. Pending
                  or draft judge entries are excluded until verified and published.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F4F0FA] text-[#4A4458] text-xs">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Pos</th>
                        <th className="py-2.5 px-3 font-semibold">Competitor / Team</th>
                        <th className="py-2.5 px-3 font-semibold">House</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Mark / Score</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Medal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {eventResults.map((res) => (
                        <tr key={res.result_id} className="even:bg-[#F4F0FA]/50">
                          <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-[#14101F]">
                            {res.result_status === 'FINISHED'
                              ? res.position
                              : res.result_status}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#14101F]">
                            {res.competitor_or_team}
                            {res.revision > 1 && (
                              <span className="ml-2 text-xs text-[#553C9A] font-mono">
                                Corrected Rev {res.revision}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[#4A4458]">
                            {getHouseName(res.house_id)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#14101F]">
                            {res.performance}
                          </td>
                          <td className="py-2.5 px-3 text-right capitalize text-[#4A4458]">
                            {res.medal_award === 'none' ? '—' : res.medal_award}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onToggleFollow(event.event_id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                isFollowed
                  ? 'bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD]'
                  : 'bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0]'
              }`}
            >
              {isFollowed ? (
                <>
                  <BookmarkCheck className="w-4 h-4" />
                  Saved in My Planner
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  Add to My Planner
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#4A4458] hover:text-[#14101F] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
