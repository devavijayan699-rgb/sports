import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Megaphone,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {
  AthleteEntry,
  House,
  PublicBootstrapPayload,
  SportEvent,
} from '../domain/types';
import { formatOfficialTime } from '../domain/officialValues';
import { HouseCrest } from './HouseCrest';
import type { NavTab } from './LayoutHeader';

interface GlobalSearchModalProps {
  open: boolean;
  data: PublicBootstrapPayload;
  onClose: () => void;
  onNavigate: (tab: NavTab, path?: string) => void;
  onSelectEvent: (event: SportEvent) => void;
  onSelectHouse: (house: House) => void;
  onSelectAthlete: (entry: AthleteEntry) => void;
}

export function GlobalSearchModal({
  open,
  data,
  onClose,
  onNavigate,
  onSelectEvent,
  onSelectHouse,
  onSelectAthlete,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!q) {
      return {
        events: data.events.slice(0, 5),
        houses: data.houses,
        athletes: data.entries.slice(0, 4),
        venues: data.venues,
        announcements: data.announcements
          .filter((a) => !a.isDemo && a.status === 'published')
          .slice(0, 3),
      };
    }

    const events = data.events
      .filter((ev) =>
        `${ev.event_name} ${ev.displayName ?? ''} ${ev.category} ${ev.subcategory} ${ev.gender_group} ${ev.event_id} ${ev.date}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 8);

    const houses = data.houses.filter((h) =>
      `${h.name} ${h.group} ${h.colourName} ${h.code}`.toLowerCase().includes(q),
    );

    const athletes = data.entries
      .filter((entry) => {
        const houseName =
          data.houses.find((h) => h.id === entry.houseId)?.name ?? '';
        return `${entry.displayName} ${houseName} ${entry.genderCategory} ${entry.squadRole ?? ''} ${entry.id}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 8);

    const venues = data.venues.filter((v) =>
      `${v.name} ${v.city} ${v.district} ${v.alsoKnownAs.join(' ')}`
        .toLowerCase()
        .includes(q),
    );

    const announcements = data.announcements
      .filter(
        (a) =>
          a.status === 'published' &&
          `${a.headline} ${a.body} ${a.category}`.toLowerCase().includes(q),
      )
      .slice(0, 5);

    return { events, houses, athletes, venues, announcements };
  }, [data, q]);

  if (!open) return null;

  const totalMatches =
    matches.events.length +
    matches.houses.length +
    matches.athletes.length +
    matches.venues.length +
    matches.announcements.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global portal search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#14101F]/65 p-4 pt-12 sm:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FFFFFF] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 bg-[#F4F0FA]">
          <Search className="w-5 h-5 text-[#553C9A] shrink-0" aria-hidden="true" />
          <label htmlFor="global-portal-search" className="sr-only">
            Search events, houses, athletes, venues, and official notices
          </label>
          <input
            ref={inputRef}
            id="global-portal-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, houses (PATRIOT, EMIZANO…), athletes, Kalpetta venue, notices…"
            className="flex-1 bg-transparent text-sm sm:text-base text-[#14101F] placeholder:text-[#4A4458]/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close global search"
            className="inline-flex items-center justify-center w-10 h-10 bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-6">
          {totalMatches === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-base font-semibold text-[#14101F]">
                No matches found for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-sm text-[#4A4458]">
                Try searching by sport name (100 m, Football, Badminton, Race Walking),
                house name (PATRIOT, EMIZANO, ROZARIO, CATALONIA), or Kalpetta.
              </p>
            </div>
          ) : (
            <>
              {matches.events.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-medium lowercase text-[#553C9A]">
                    {q ? `Events (${matches.events.length})` : 'Quick Events'}
                  </h2>
                  <ul className="space-y-1.5">
                    {matches.events.map((ev) => (
                      <li key={ev.event_id}>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectEvent(ev);
                          }}
                          className="w-full text-left px-4 py-3 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#14101F] truncate">
                              {ev.displayName ?? ev.event_name} ({ev.gender_group})
                            </p>
                            <p className="text-xs text-[#4A4458] mt-0.5">
                              {ev.category} · {ev.date} · {formatOfficialTime(ev.startTime)}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#553C9A] shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {matches.houses.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-medium lowercase text-[#553C9A]">
                    Competing Houses ({matches.houses.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {matches.houses.map((house) => (
                      <button
                        key={house.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectHouse(house);
                        }}
                        className="flex items-center gap-3 p-3 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 text-left transition-colors cursor-pointer"
                      >
                        <HouseCrest house={house} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#14101F]">
                            {house.name}
                          </p>
                          <p className="text-xs text-[#4A4458]">
                            {house.group} · {house.colourName}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {matches.athletes.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-medium lowercase text-[#553C9A]">
                    Athletes &amp; Entries ({matches.athletes.length})
                  </h2>
                  <ul className="space-y-1.5">
                    {matches.athletes.map((entry) => {
                      const houseName =
                        data.houses.find((h) => h.id === entry.houseId)?.name ??
                        entry.houseId;
                      return (
                        <li key={entry.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectAthlete(entry);
                            }}
                            className="w-full text-left px-4 py-2.5 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Users className="w-4 h-4 text-[#553C9A] shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#14101F] truncate">
                                  {entry.displayName}
                                </p>
                                <p className="text-xs text-[#4A4458]">
                                  {houseName} · {entry.genderCategory} · {entry.eventIds.length} event
                                  {entry.eventIds.length === 1 ? '' : 's'}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`text-xs font-mono shrink-0 ${
                                entry.isDemo
                                  ? 'px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-semibold'
                                  : 'text-[#553C9A] font-semibold'
                              }`}
                            >
                              {entry.isDemo ? 'DEMO' : 'Approved'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {matches.venues.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-medium lowercase text-[#553C9A]">
                    Venues
                  </h2>
                  {matches.venues.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('schedule', '/venues');
                      }}
                      className="w-full text-left p-3 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MapPin className="w-4 h-4 text-[#553C9A] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#14101F] truncate">
                            {v.name}
                          </p>
                          <p className="text-xs text-[#4A4458] truncate">
                            {v.city}, {v.district} · 9 Dec Athletics &amp; Closing Ceremony
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#553C9A] shrink-0" />
                    </button>
                  ))}
                </section>
              )}

              {matches.announcements.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-medium lowercase text-[#553C9A]">
                    Official Notices &amp; News
                  </h2>
                  <ul className="space-y-1.5">
                    {matches.announcements.map((a) => (
                      <li key={a.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigate('updates', '/updates');
                          }}
                          className="w-full text-left px-4 py-2.5 bg-[#F4F0FA] hover:bg-[#E4DEF0]/70 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Megaphone className="w-4 h-4 text-[#553C9A] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#14101F] truncate">
                                {a.headline}
                              </p>
                              <p className="text-xs text-[#4A4458]">
                                {a.isDemo ? 'DEMO · ' : ''}
                                {a.category === 'news' ? 'News' : 'Official Notice'} · Rev {a.revision}
                              </p>
                            </div>
                          </div>
                          <Calendar className="w-4 h-4 text-[#4A4458] shrink-0" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#F4F0FA] flex items-center justify-between text-xs text-[#4A4458]">
          <span>Search spans 25 official events, 4 houses, entries, venues &amp; notices</span>
          <span className="font-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
