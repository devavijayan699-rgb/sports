import { useEffect } from 'react';
import { Bookmark, BookmarkCheck, Calendar, Camera, Trophy, Users, X } from 'lucide-react';
import { resolveBracketFixtures } from '../domain/bracketEngine';
import { formatOfficialTime, TBA_LABEL } from '../domain/officialValues';
import { formatPoints } from '../domain/scoringEngine';
import type {
  AthleteEntry,
  House,
  HouseId,
  PublicBootstrapPayload,
  SportEvent,
} from '../domain/types';
import { HouseCrest } from './HouseCrest';

interface TeamDetailModalProps {
  house: House | null;
  data: PublicBootstrapPayload;
  isFollowed: boolean;
  onToggleFollowHouse: (houseId: HouseId) => void;
  onSelectEvent: (event: SportEvent) => void;
  onSelectAthlete: (entry: AthleteEntry) => void;
  onClose: () => void;
}

export function TeamDetailModal({
  house,
  data,
  isFollowed,
  onToggleFollowHouse,
  onSelectEvent,
  onSelectAthlete,
  onClose,
}: TeamDetailModalProps) {
  useEffect(() => {
    if (!house) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [house, onClose]);

  if (!house) return null;

  const standing = data.standings.championshipTable.find(
    (s) => s.houseId === house.id,
  );
  const medalStanding = data.standings.medalTable.find(
    (s) => s.houseId === house.id,
  );

  const approvedRoster = data.entries.filter(
    (e) => e.houseId === house.id && e.approved && !e.isDemo,
  );
  const demoRoster = data.entries.filter(
    (e) => e.houseId === house.id && e.isDemo,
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
  ].filter(
    (fx) => fx.homeHouseId === house.id || fx.awayHouseId === house.id,
  );

  const teamResults = data.publishedResults.filter(
    (r) => r.house_id === house.id,
  );

  const consentedPhotos = data.mediaStories.filter(
    (m) => m.houseId === house.id && m.consentVerified && m.status === 'published',
  );

  const getEventTitle = (eventId: string) => {
    const ev = data.events.find((e) => e.event_id === eventId);
    return ev ? `${ev.displayName ?? ev.event_name} (${ev.gender_group})` : eventId;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14101F]/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FFFFFF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 bg-[#F4F0FA] flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <HouseCrest house={house} size="lg" />
            <div>
              <p className="text-xs font-medium lowercase text-[#553C9A]">
                {house.group} · Official House Colour: {house.colourName} (approx. swatch {house.brandHex})
              </p>
              <h2
                id="team-detail-title"
                className="font-display text-3xl sm:text-4xl font-extrabold text-[#14101F] mt-0.5"
              >
                {house.name}
              </h2>
              <p className="text-xs text-[#4A4458] mt-1">
                Captain / Coordinator: {TBA_LABEL} · Motto:{' '}
                {house.motto ?? TBA_LABEL}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${house.name} team profile`}
            className="inline-flex items-center justify-center w-10 h-10 bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-7">
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Overall Rank</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F] mt-0.5">
                {standing
                  ? standing.isJointRank
                    ? `=${standing.rank}`
                    : `#${standing.rank}`
                  : '—'}
              </p>
            </div>
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Published Points</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F] mt-0.5">
                {data.scoringConfig.status === 'TBA'
                  ? TBA_LABEL
                  : `${formatPoints(standing?.totalPoints ?? 0)}${
                      data.scoringConfig.status === 'DEMO' ? ' (DEMO)' : ''
                    }`}
              </p>
            </div>
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Medals (G / S / B)</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F] mt-0.5">
                {medalStanding
                  ? `${medalStanding.gold} / ${medalStanding.silver} / ${medalStanding.bronze}`
                  : '0 / 0 / 0'}
              </p>
            </div>
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Sports Disciplines</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F] mt-0.5">
                {data.events.length} Events
              </p>
            </div>
          </div>

          {/* House Intro */}
          <div className="text-sm text-[#4A4458] leading-relaxed">
            <p>
              <strong className="text-[#14101F]">{house.name}</strong> ({house.group}, {house.colourName}) is
              one of the four official competing houses in{' '}
              {data.settings.displayTitle}, contesting all 25 confirmed events
              across Team Sports (2–3 Dec) and Athletics &amp; Closing Ceremony
              (9 Dec at M. K. Jinachandran Memorial District Stadium, Kalpetta).
            </p>
          </div>

          {/* Scheduled Fixtures */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#553C9A]" />
              Confirmed Knockout Fixtures ({resolvedFixtures.length})
            </h3>
            {resolvedFixtures.length === 0 ? (
              <p className="text-sm text-[#4A4458]">
                No fixtures assigned yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {resolvedFixtures.map((fx) => (
                  <div
                    key={fx.match_id}
                    className="p-3.5 bg-[#F4F0FA] text-xs space-y-1"
                  >
                    <p className="font-mono text-[#553C9A] font-semibold lowercase">
                      {fx.sport} · {fx.match_id} · {fx.round.replace('_', ' ')}
                    </p>
                    <p className="text-sm font-semibold text-[#14101F]">
                      {fx.homeDisplayName} vs {fx.awayDisplayName}
                    </p>
                    <p className="text-[#4A4458] font-mono">
                      {fx.scheduled_date ?? '2026-12-02'} ·{' '}
                      {formatOfficialTime(fx.scheduled_time)} ·{' '}
                      {fx.venue ?? `Venue: ${TBA_LABEL}`}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Approved Roster + Sample DEMO Roster */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#553C9A]" />
              Approved Roster ({approvedRoster.length})
            </h3>
            {approvedRoster.length === 0 ? (
              <p className="text-sm text-[#4A4458] p-4 bg-[#F4F0FA]">
                Official approved roster for {house.name} is {TBA_LABEL}.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {approvedRoster.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectAthlete(entry);
                      }}
                      className="w-full text-left px-4 py-2.5 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between text-sm transition-colors cursor-pointer"
                    >
                      <span className="font-medium text-[#14101F]">
                        {entry.displayName}
                      </span>
                      <span className="text-xs text-[#4A4458]">
                        {entry.genderCategory} · {entry.eventIds.length} event
                        {entry.eventIds.length === 1 ? '' : 's'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {demoRoster.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-medium text-[#14101F]">
                  <span className="inline-block px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] mr-1.5 font-semibold">
                    DEMO
                  </span>
                  <span className="lowercase">Sample Demonstration Athletes ({demoRoster.length}) — Not Official</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {demoRoster.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectAthlete(entry);
                      }}
                      className="text-left px-3.5 py-2 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <span className="font-medium text-[#14101F] truncate">
                        {entry.displayName}
                      </span>
                      <span className="font-mono px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-semibold shrink-0">
                        DEMO · {entry.genderCategory}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Published Team Results */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#553C9A]" />
              Published Official Results ({teamResults.length})
            </h3>
            {teamResults.length === 0 ? (
              <p className="text-sm text-[#4A4458]">
                No official results published for {house.name} yet.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {teamResults.map((res) => {
                  const ev = data.events.find((e) => e.event_id === res.event_id);
                  return (
                    <li
                      key={res.result_id}
                      className="bg-[#F4F0FA] px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            if (ev) {
                              onClose();
                              onSelectEvent(ev);
                            }
                          }}
                          className="font-semibold text-[#14101F] hover:text-[#553C9A] hover:underline cursor-pointer"
                        >
                          {getEventTitle(res.event_id)}
                        </button>
                        <p className="text-xs text-[#4A4458]">
                          #{res.position ?? res.result_status} · {res.competitor_or_team}
                          {res.medal_award !== 'none' ? ` · ${res.medal_award}` : ''}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[#14101F]">
                        {res.performance}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Consented Team Photos */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#553C9A]" />
              Consented Team Media ({consentedPhotos.length})
            </h3>
            {consentedPhotos.length === 0 ? (
              <p className="text-xs text-[#4A4458]">
                No consented house-specific photos have been published yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {consentedPhotos.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 bg-[#F4F0FA] text-xs"
                  >
                    <p className="font-semibold text-[#14101F]">{m.title}</p>
                    <p className="text-[#4A4458] mt-0.5">{m.caption}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Footer actions */}
          <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onToggleFollowHouse(house.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                isFollowed
                  ? 'bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD]'
                  : 'bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0]'
              }`}
            >
              {isFollowed ? (
                <>
                  <BookmarkCheck className="w-4 h-4" />
                  Following {house.name} in Planner
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  Follow {house.name}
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
