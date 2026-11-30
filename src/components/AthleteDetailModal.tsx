import { useEffect } from 'react';
import { Award, Calendar, ShieldCheck, Trophy, User, X } from 'lucide-react';
import { formatOfficialTime, TBA_LABEL } from '../domain/officialValues';
import type {
  AthleteEntry,
  PublicBootstrapPayload,
  SportEvent,
} from '../domain/types';
import { HouseCrest } from './HouseCrest';

interface AthleteDetailModalProps {
  athlete: AthleteEntry | null;
  data: PublicBootstrapPayload;
  onSelectEvent: (event: SportEvent) => void;
  onClose: () => void;
}

export function AthleteDetailModal({
  athlete,
  data,
  onSelectEvent,
  onClose,
}: AthleteDetailModalProps) {
  useEffect(() => {
    if (!athlete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [athlete, onClose]);

  if (!athlete) return null;

  const house = data.houses.find((h) => h.id === athlete.houseId) ?? null;
  const enteredEvents = data.events.filter((ev) =>
    athlete.eventIds.includes(ev.event_id),
  );

  // Strictly published non-demo results matching this athlete
  const athleteResults = data.publishedResults.filter(
    (r) =>
      r.participant_id === athlete.id ||
      (r.house_id === athlete.houseId &&
        r.competitor_or_team.trim().toLowerCase() ===
          athlete.displayName.trim().toLowerCase()),
  );

  const gold = athleteResults.filter((r) => r.medal_award === 'gold').length;
  const silver = athleteResults.filter((r) => r.medal_award === 'silver').length;
  const bronze = athleteResults.filter((r) => r.medal_award === 'bronze').length;

  const canShowPhoto = Boolean(athlete.photoConsent && athlete.photoUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="athlete-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14101F]/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[#FFFFFF] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 bg-[#F4F0FA] flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {canShowPhoto ? (
              <img
                src={athlete.photoUrl!}
                alt={`Consented portrait of ${athlete.displayName}`}
                referrerPolicy="no-referrer"
                className="w-16 h-16 object-cover shrink-0"
              />
            ) : (
              <div
                aria-label="No consented photo available"
                className="w-16 h-16 bg-[#FFFFFF] flex items-center justify-center text-[#553C9A] shrink-0"
              >
                <User className="w-7 h-7" />
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-[#553C9A]">
                {athlete.isDemo ? (
                  <>
                    DEMO <span className="lowercase">sample profile · not official</span>
                  </>
                ) : (
                  <span className="lowercase">approved athlete profile</span>
                )}{' '}
                · <span className="font-mono">{athlete.id}</span>
              </p>
              <h2
                id="athlete-detail-title"
                className="font-display text-3xl font-extrabold text-[#14101F] mt-0.5"
              >
                {athlete.displayName}
              </h2>
              <div className="flex items-center gap-2 mt-1 text-xs text-[#4A4458]">
                {house && <HouseCrest house={house} size="sm" />}
                <span>
                  {house ? `${house.name} (${house.colourName})` : athlete.houseId} ·{' '}
                  {athlete.genderCategory}
                  {athlete.squadRole ? ` · ${athlete.squadRole}` : ''}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${athlete.displayName} profile`}
            className="inline-flex items-center justify-center w-10 h-10 bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {athlete.isDemo && (
            <div className="p-3.5 bg-[#FCB632] text-[#14101F] text-xs">
              <strong>DEMO Profile:</strong> Fictional demonstration athlete used to
              test athlete directory, search, and profile privacy rules. Excluded from
              official championship standings.
            </div>
          )}

          {/* Privacy & Photo Consent Guarantee */}
          <div className="p-3.5 bg-[#F4F0FA] text-xs text-[#4A4458] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#553C9A] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#14101F]">Privacy &amp; Consent Notice:</strong> Personal phone numbers,
              emails, and home addresses are never published. Athlete portraits are
              displayed only when explicit photo consent is verified (
              {canShowPhoto ? 'Consent verified' : 'No consented photo on file'}).
            </span>
          </div>

          {/* Medal & Record Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Entered Events</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F]">
                {enteredEvents.length}
              </p>
            </div>
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Gold</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F]">
                {gold}
              </p>
            </div>
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Silver</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F]">
                {silver}
              </p>
            </div>
            <div className="p-3.5 bg-[#F4F0FA]">
              <p className="text-xs text-[#4A4458]">Bronze</p>
              <p className="font-mono tabular-nums text-xl font-bold text-[#14101F]">
                {bronze}
              </p>
            </div>
          </div>

          {/* Entered Events */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#553C9A]" />
              Entered Events ({enteredEvents.length})
            </h3>
            {enteredEvents.length === 0 ? (
              <p className="text-sm text-[#4A4458]">
                No event assignments listed yet ({TBA_LABEL}).
              </p>
            ) : (
              <ul className="space-y-1.5">
                {enteredEvents.map((ev) => (
                  <li key={ev.event_id}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectEvent(ev);
                      }}
                      className="w-full text-left px-4 py-2.5 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer"
                    >
                      <span className="font-medium text-[#14101F]">
                        {ev.displayName ?? ev.event_name} ({ev.gender_group})
                      </span>
                      <span className="text-xs font-mono text-[#4A4458]">
                        {ev.date} · {formatOfficialTime(ev.startTime)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Published Results */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#553C9A]" />
              Published Official Performances ({athleteResults.length})
            </h3>
            {athleteResults.length === 0 ? (
              <p className="text-sm text-[#4A4458]">
                No official published performances recorded for this athlete yet.
              </p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {athleteResults.map((res) => {
                  const ev = data.events.find((e) => e.event_id === res.event_id);
                  return (
                    <li
                      key={res.result_id}
                      className="bg-[#F4F0FA] px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-[#14101F]">
                          {ev?.displayName ?? ev?.event_name ?? res.event_id}
                        </p>
                        <p className="text-xs text-[#4A4458]">
                          Pos #{res.position ?? res.result_status}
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

          {/* Verified Records */}
          <section className="space-y-1.5 pt-2">
            <h3 className="text-sm font-semibold text-[#14101F] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#553C9A]" />
              Verified Championship Records
            </h3>
            <p className="text-xs text-[#4A4458]">
              No verified championship or meet records published for this athlete yet.
            </p>
          </section>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
            >
              Close Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
