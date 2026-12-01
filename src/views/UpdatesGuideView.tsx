import { useEffect, useState, type FormEvent } from 'react';
import { Camera, X } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { COMMITTEE_DEFAULTS, TBA_LABEL } from '../domain/officialValues';
import type {
  CommunitySubmissionType,
  HouseId,
  MediaStory,
  PublicBootstrapPayload,
} from '../domain/types';
import { HouseCrest } from '../components/HouseCrest';

export type UpdatesTab = 'announcements' | 'ceremonies' | 'community' | 'guide';

interface UpdatesGuideViewProps {
  data: PublicBootstrapPayload;
  initialSubTab?: UpdatesTab;
}

export function UpdatesGuideView({
  data,
  initialSubTab = 'announcements',
}: UpdatesGuideViewProps) {
  const [subTab, setSubTab] = useState<UpdatesTab>(initialSubTab);
  const [mediaCategoryFilter, setMediaCategoryFilter] = useState<string>('All');
  const [archiveYearFilter, setArchiveYearFilter] = useState<string>('All');
  const [lightboxItem, setLightboxItem] = useState<MediaStory | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const [authorName, setAuthorName] = useState('');
  const [houseId, setHouseId] = useState<string>('');
  const [submissionType, setSubmissionType] =
    useState<CommunitySubmissionType>('cheer');
  const [message, setMessage] = useState('');
  const [honeypotWebsite, setHoneypotWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem]);

  const officialNotices = data.announcements.filter(
    (a) => !a.isDemo && a.status === 'published' && a.category !== 'news',
  );
  const newsStories = data.announcements.filter(
    (a) => !a.isDemo && a.status === 'published' && a.category === 'news',
  );
  const demoAnnouncements = data.announcements.filter((a) => a.isDemo);

  const currentMedia = data.mediaStories.filter(
    (m) => m.collection === 'current' && (m.status === 'published' || m.consentVerified),
  );
  const archiveMedia = data.mediaStories.filter(
    (m) => m.collection === 'archive' && (m.status === 'published' || m.consentVerified),
  );

  const filteredCurrentMedia =
    mediaCategoryFilter === 'All'
      ? currentMedia
      : currentMedia.filter((m) => m.category === mediaCategoryFilter);

  const archiveYears = Array.from(
    new Set(archiveMedia.map((m) => String(m.editionYear))),
  ).sort((a, b) => Number(b) - Number(a));

  const filteredArchiveMedia =
    archiveYearFilter === 'All'
      ? archiveMedia
      : archiveMedia.filter((m) => String(m.editionYear) === archiveYearFilter);

  const getHouseName = (id?: HouseId | null) =>
    id ? data.houses.find((h) => h.id === id)?.name ?? id : 'All Houses';

  const handleCommunitySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiClient.submitCommunityMessage({
        authorName,
        houseId: houseId ? (houseId as HouseId) : null,
        submissionType,
        message,
        website: honeypotWebsite,
      });
      setFeedback({ type: 'success', text: res.message });
      setAuthorName('');
      setHouseId('');
      setSubmissionType('cheer');
      setMessage('');
      setHoneypotWebsite('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 pb-20">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-2">
        <div>
          <p className="text-xs font-medium lowercase text-[#553C9A]">
            Official Notices, Consented Galleries, The Games, Community &amp; Kit Release Feed
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14101F] mt-1">
            Updates, The Games &amp; Help
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Updates and guide sections"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4F0FA] self-start lg:self-auto shrink-0"
        >
          {(
            [
              { id: 'announcements', label: 'Notices & Media' },
              { id: 'ceremonies', label: 'The Games & Ceremonies' },
              { id: 'community', label: 'Community & Archive' },
              { id: 'guide', label: 'Help & Kit Defaults' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subTab === tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#553C9A] text-[#FFFFFF]'
                  : 'text-[#4A4458] hover:text-[#14101F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: ANNOUNCEMENTS & CONSENTED 2026 MEDIA GALLERY */}
      {subTab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Committee Governance Bulletins
                </p>
                <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                  Official Notices ({officialNotices.length})
                </h2>
              </div>

              {officialNotices.length === 0 ? (
                <div className="bg-[#F4F0FA] p-6 text-sm text-[#4A4458]">
                  No published official notices yet.
                </div>
              ) : (
                officialNotices.map((item) => (
                  <article
                    key={item.id}
                    className="bg-[#F4F0FA] p-6 space-y-2.5"
                  >
                    <p className="text-xs text-[#4A4458]">
                      Official Notice ({item.category}) · Rev {item.revision} ·{' '}
                      {item.publishedAt
                        ? new Date(item.publishedAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Pending'}
                    </p>
                    <h3 className="text-xl font-bold text-[#14101F]">
                      {item.headline}
                    </h3>
                    <p className="text-sm text-[#4A4458] leading-relaxed max-w-2xl">
                      {item.body}
                    </p>
                  </article>
                ))
              )}
            </div>

            <div className="space-y-4 pt-4">
              <div>
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Editorial Coverage (Separate from Official Notices)
                </p>
                <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                  Championship News ({newsStories.length})
                </h2>
              </div>

              {newsStories.length === 0 ? (
                <div className="bg-[#F4F0FA] p-6 text-sm text-[#4A4458]">
                  No published news stories yet. Published editorial news appears
                  separately from official committee notices here.
                </div>
              ) : (
                newsStories.map((item) => (
                  <article
                    key={item.id}
                    className="bg-[#F4F0FA] p-6 space-y-2"
                  >
                    <p className="text-xs text-[#4A4458]">
                      News · Rev {item.revision} ·{' '}
                      {item.publishedAt
                        ? new Date(item.publishedAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Pending'}
                    </p>
                    <h3 className="text-lg font-bold text-[#14101F]">
                      {item.headline}
                    </h3>
                    <p className="text-sm text-[#4A4458] leading-relaxed">
                      {item.body}
                    </p>
                  </article>
                ))
              )}
            </div>

            {demoAnnouncements.length > 0 && (
              <div className="pt-4 space-y-3">
                <p className="text-xs font-medium text-[#14101F]">
                  <span className="inline-block px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] mr-1.5">
                    DEMO
                  </span>
                  <span className="lowercase">Developer Kit Sample Notice (Not Official)</span>
                </p>
                {demoAnnouncements.map((item) => (
                  <article
                    key={item.id}
                    className="bg-[#F4F0FA] p-5 space-y-1.5"
                  >
                    <p className="text-xs font-mono text-[#553C9A] font-semibold">
                      DEMO · {item.id} · Status: {item.status}
                    </p>
                    <h3 className="text-base font-semibold text-[#14101F]">
                      {item.headline}
                    </h3>
                    <p className="text-sm text-[#4A4458]">{item.body}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                  2026 Photo Gallery &amp; Stories
                </h2>
                <p className="text-xs text-[#4A4458] mt-0.5">
                  All published photos pass media consent verification and
                  Administrator approval.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['All', 'Athletics', 'Team Sports', 'Ceremonies', 'House Spirit'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMediaCategoryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      mediaCategoryFilter === cat
                        ? 'bg-[#553C9A] text-[#FFFFFF]'
                        : 'bg-[#F4F0FA] text-[#4A4458] hover:bg-[#E4DEF0]/60 hover:text-[#14101F]'
                    }`}
                  >
                    {cat}
                  </button>
                ),
              )}
            </div>

            <div className="space-y-4">
              {filteredCurrentMedia.length === 0 ? (
                <div className="bg-[#F4F0FA] p-6 text-sm text-[#4A4458]">
                  No published photos in this category yet. Approved &amp; consented
                  event photography uploaded via the Staff Portal appears here
                  automatically.
                </div>
              ) : (
                filteredCurrentMedia.map((story) => (
                  <article
                    key={story.id}
                    className="bg-[#F4F0FA] overflow-hidden"
                  >
                    {(() => {
                      const hasBroken = brokenImages[story.id];
                      const imgUrl = !hasBroken
                        ? story.imageUrl || '/src/assets/images/invictus_editorial_gazette_cutout.png'
                        : '/src/assets/images/invictus_hero_sprinter_cutout.png';
                      return (
                        <button
                          type="button"
                          onClick={() => setLightboxItem({ ...story, imageUrl: imgUrl })}
                          className="block w-full aspect-[16/10] bg-[#E4DEF0] overflow-hidden cursor-pointer group focus:outline-2 focus:outline-[#553C9A]"
                          aria-label={`Open full-size photo: ${story.title}`}
                        >
                          <img
                            src={imgUrl}
                            alt={`${story.title} — ${story.caption}`}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({
                                ...prev,
                                [story.id]: true,
                              }))
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        </button>
                      );
                    })()}
                    <div className="p-5 space-y-2">
                      <p className="text-xs text-[#4A4458]">
                        {story.editionLabel} · {story.category} ·{' '}
                        {getHouseName(story.houseId)} · Consent Verified
                        {story.isDemo ? ' · DEMO' : ''}
                      </p>
                      <h3 className="text-lg font-bold text-[#14101F]">
                        {story.title}
                      </h3>
                      <p className="text-sm text-[#4A4458] leading-relaxed">
                        {story.caption}
                      </p>
                      {story.credit && (
                        <p className="text-xs font-mono text-[#4A4458]">
                          Photo credit: {story.credit}
                        </p>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: THE GAMES & CEREMONIES (Original Non-Olympic Emblem + Mascot + Ceremonies) */}
      {subTab === 'ceremonies' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <section className="lg:col-span-7 bg-[#F4F0FA] p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Edition Overview · Sports Day 2026
                </p>
                <h2 className="font-display text-4xl font-extrabold text-[#14101F] mt-1">
                  About Invictus 2.0
                </h2>
              </div>

              <div className="space-y-4 text-sm sm:text-base text-[#4A4458] leading-relaxed max-w-2xl">
                <p>
                  <strong className="text-[#14101F]">Invictus 2.0</strong> brings together four house
                  contingents—<strong className="text-[#14101F]">PATRIOT</strong> (Group A, Burgundy),{' '}
                  <strong className="text-[#14101F]">EMIZANO</strong> (Group B, Off-white),{' '}
                  <strong className="text-[#14101F]">ROZARIO</strong> (Group C, Blue), and{' '}
                  <strong className="text-[#14101F]">CATALONIA</strong> (Group D, Green)—across three
                  competition dates spanning 2 December to 9 December 2026.
                </p>
                <p>
                  The Overall House Championship is awarded strictly by cumulative
                  approved championship points across 25 confirmed disciplines,
                  supported by a separate Medal Table and a verified three-role
                  officiating pipeline (Judge, Organiser, and Administrator).
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
                <div>
                  <dt className="text-xs text-[#4A4458]">Host Institution</dt>
                  <dd className="font-semibold text-[#14101F] mt-0.5">
                    {data.settings.collegeName ?? TBA_LABEL}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4A4458]">Edition Theme &amp; Motto</dt>
                  <dd className="font-semibold text-[#14101F] mt-0.5">
                    {data.settings.eventTheme ?? TBA_LABEL}
                    {data.settings.eventMotto
                      ? ` — ${data.settings.eventMotto}`
                      : ''}
                  </dd>
                </div>
              </dl>

              {/* Original Non-Olympic Emblem, Campus Logo & Mascot Concept */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 bg-[#553C9A] text-[#FFFFFF] flex flex-col items-start gap-3">
                  <div className="p-2">
                    <img
                      src="/assets/aistudio/image_5e15a339.png"
                      alt="Digital Bridge International Skill Park logo"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 object-contain"
                    />
                  </div>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-[#FFFFFF]">
                      Digital Bridge International — Skill Park
                    </p>
                    <p className="text-[#F4F0FA] leading-relaxed">
                      Official portal visual palette sampled directly from the Skill Park identity mark. Host college field: {data.settings.collegeName ?? TBA_LABEL}.
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-[#FFFFFF] flex items-start gap-3.5">
                  {/* Original geometric four-pillar shield emblem (zero Olympic rings) */}
                  <svg
                    viewBox="0 0 64 64"
                    className="w-14 h-14 shrink-0"
                    role="img"
                    aria-label="Original Invictus 2.0 four-house geometric shield emblem"
                  >
                    <path
                      d="M32 4 L56 14 V33 C56 46 45 55 32 60 C19 55 8 46 8 33 V14 Z"
                      fill="#553C9A"
                    />
                    <path
                      d="M17 20 H29 V31 H17 Z"
                      fill="#5C0000"
                    />
                    <path
                      d="M35 20 H47 V31 H35 Z"
                      fill="#F4F4F4"
                    />
                    <path
                      d="M17 34 H29 V44 L23 48 L17 44 Z"
                      fill="#00207C"
                    />
                    <path
                      d="M35 34 H47 V44 L41 48 L35 44 Z"
                      fill="#146336"
                    />
                    <polygon points="32,11 35,17 29,17" fill="#FCB632" />
                  </svg>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-[#14101F]">
                      Original Edition Emblem
                    </p>
                    <p className="text-[#4A4458] leading-relaxed">
                      Four-quadrant crest uniting Burgundy (PATRIOT), Off-white
                      (EMIZANO), Blue (ROZARIO), and Green (CATALONIA) beneath a gold apex.
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-[#FFFFFF] flex items-start gap-3.5">
                  {/* Original Malabar Hornbill / Wayanad Crest Mascot geometric mark */}
                  <svg
                    viewBox="0 0 64 64"
                    className="w-14 h-14 shrink-0"
                    role="img"
                    aria-label="Original Invictus 2.0 Wayanad Hornbill mascot concept"
                  >
                    <rect width="64" height="64" rx="8" fill="#553C9A" />
                    <path
                      d="M16 44 C18 28 28 18 42 18 L52 24 L42 28 C44 36 38 46 24 48 Z"
                      fill="#FFFFFF"
                    />
                    <path d="M42 18 L54 22 L44 26 Z" fill="#FCB632" />
                    <circle cx="36" cy="24" r="2.2" fill="#14101F" />
                    <path d="M18 48 H46" stroke="#3FBC9C" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-[#14101F]">
                      Mascot Concept — Wayanad Crest
                    </p>
                    <p className="text-[#4A4458] leading-relaxed">
                      Inspired by Wayanad’s highland hornbill, rendered in the campus purple, teal, and amber palette. Official mascot name: {TBA_LABEL}.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="lg:col-span-5 bg-[#F4F0FA] p-6 space-y-5">
              <div>
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Ceremonies Programme
                </p>
                <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-1">
                  Opening &amp; Closing Ceremonies
                </h2>
              </div>

              <div className="space-y-4 text-sm">
                <div className="p-4 bg-[#FFFFFF]">
                  <p className="font-semibold text-[#14101F]">Opening Programme</p>
                  <p className="text-[#4A4458] mt-1">
                    Date, march-past timings, and guest list: {TBA_LABEL} by
                    the Sports Committee.
                  </p>
                </div>
                <div className="p-4 bg-[#FFFFFF]">
                  <p className="font-semibold text-[#14101F]">
                    Closing Ceremony &amp; Awards Night
                  </p>
                  <p className="font-mono text-xs text-[#553C9A] mt-1">
                    9 December 2026 · M. K. Jinachandran Memorial District Stadium,
                    Kalpetta
                  </p>
                  <p className="text-[#4A4458] mt-1.5 leading-relaxed">
                    Follows the completion of Boys’ and Girls’ Athletics finals.
                    Presentation of the Overall House Champion Trophy and
                    individual medals. Exact ceremony schedule and chief guest
                    details: {TBA_LABEL}. Highlights will be published here
                    after the ceremony.
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Four House Identities strip */}
          <section className="bg-[#F4F0FA] p-6 space-y-4">
            <h3 className="font-display text-2xl font-extrabold text-[#14101F]">
              Official Competing Houses (Unaltered Crests &amp; Colours)
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {data.houses.map((house) => (
                <div
                  key={house.id}
                  className="p-4 bg-[#FFFFFF] flex items-center gap-3"
                >
                  <HouseCrest house={house} size="md" />
                  <div>
                    <p className="font-bold text-sm text-[#14101F]">{house.name}</p>
                    <p className="text-xs text-[#4A4458]">
                      {house.group} · {house.colourName}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 3: HISTORICAL ARCHIVE + MODERATED COMMUNITY / FEEDBACK / REPORT INCORRECT INFO */}
      {subTab === 'community' && (
        <div className="space-y-10">
          <section className="bg-[#F4F0FA] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2">
              <div>
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Historical Archive &amp; Previous-Year Gallery
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#14101F] mt-1">
                  Previous Year Sports Photos &amp; Past Editions
                </h2>
                <p className="text-sm text-[#4A4458] mt-1 max-w-2xl">
                  Approved highlights and photography from earlier editions of
                  Invictus. Unverified historical records are never fabricated;
                  any sample archive entries are explicitly labelled Sample / DEMO.
                </p>
              </div>

              {archiveYears.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setArchiveYearFilter('All')}
                    className={`px-3 py-1.5 text-xs font-mono font-medium transition-colors cursor-pointer ${
                      archiveYearFilter === 'All'
                        ? 'bg-[#553C9A] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] text-[#4A4458] hover:text-[#14101F]'
                    }`}
                  >
                    All Years
                  </button>
                  {archiveYears.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setArchiveYearFilter(yr)}
                      className={`px-3 py-1.5 text-xs font-mono font-medium transition-colors cursor-pointer ${
                        archiveYearFilter === yr
                          ? 'bg-[#553C9A] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] text-[#4A4458] hover:text-[#14101F]'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredArchiveMedia.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredArchiveMedia.map((photo) => (
                  <article
                    key={photo.id}
                    className="bg-[#FFFFFF] overflow-hidden flex flex-col"
                  >
                    {(() => {
                      const hasBroken = brokenImages[photo.id];
                      const imgUrl = !hasBroken
                        ? photo.imageUrl || '/src/assets/images/invictus_finale_ceremony_cutout.png'
                        : '/src/assets/images/invictus_standings_podium_cup_cutout.png';
                      return (
                        <button
                          type="button"
                          onClick={() => setLightboxItem({ ...photo, imageUrl: imgUrl })}
                          className="block w-full aspect-[4/3] bg-[#E4DEF0] overflow-hidden cursor-pointer group focus:outline-2 focus:outline-[#553C9A]"
                          aria-label={`View archive photo: ${photo.title}`}
                        >
                          <img
                            src={imgUrl}
                            alt={`${photo.title} — ${photo.caption}`}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((prev) => ({
                                ...prev,
                                [photo.id]: true,
                              }))
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        </button>
                      );
                    })()}
                    <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <p className="text-xs font-mono text-[#553C9A]">
                          {photo.editionLabel} · {photo.category}
                          {photo.isDemo ? ' · DEMO SAMPLE' : ''}
                        </p>
                        <h3 className="text-base font-bold text-[#14101F]">
                          {photo.title}
                        </h3>
                        <p className="text-xs text-[#4A4458] leading-relaxed">
                          {photo.caption}
                        </p>
                      </div>
                      <p className="text-[11px] font-mono text-[#4A4458] pt-2">
                        {getHouseName(photo.houseId)}
                        {photo.credit ? ` · Credit: ${photo.credit}` : ''}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-6 bg-[#FFFFFF] text-sm space-y-1.5">
                <p className="font-semibold text-[#14101F]">
                  Previous-Year Sports Photo Archive Ready
                </p>
                <p className="text-[#4A4458]">
                  No previous-year photos have been published yet. Staff can
                  upload consented photos from Invictus 1.0 or earlier editions
                  in <strong className="text-[#14101F]">Staff Portal → Media &amp; Archive</strong>.
                </p>
              </div>
            )}

            <div className="pt-2 space-y-4">
              <h3 className="font-display text-2xl font-extrabold text-[#14101F]">
                Past Editions &amp; Champions Ledger
              </h3>

              {data.archiveEditions.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.archiveEditions.map((ed) => (
                    <article
                      key={ed.id}
                      className="p-5 bg-[#FFFFFF] space-y-2 text-sm"
                    >
                      <p className="text-xs font-mono text-[#4A4458]">
                        {ed.year} ·{' '}
                        {ed.isDemo ? (
                          <span className="px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] font-semibold">
                            DEMO · Sample (Not Official)
                          </span>
                        ) : ed.verified ? (
                          <span className="text-[#553C9A] font-semibold">
                            Verified Committee Archive
                          </span>
                        ) : (
                          'Provisional Archive Record'
                        )}
                      </p>
                      <h4 className="text-lg font-bold text-[#14101F]">
                        {ed.editionName}
                      </h4>
                      <p className="text-[#4A4458]">
                        <strong className="text-[#14101F]">Overall Champion:</strong> {ed.championHouse}
                        {ed.runnerUpHouse ? (
                          <>
                            {' '}
                            · <strong className="text-[#14101F]">Runner-up:</strong> {ed.runnerUpHouse}
                          </>
                        ) : null}
                      </p>
                      <p className="text-[#4A4458] leading-relaxed">
                        {ed.highlights}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-[#FFFFFF] space-y-2 text-sm">
                    <p className="font-semibold text-[#14101F]">
                      Invictus 1.0 (Previous Edition)
                    </p>
                    <p className="text-[#4A4458]">
                      Verified champion records, winning house totals, and
                      official meet records from prior editions have not yet
                      been published by the Sports Committee.
                    </p>
                    <p className="text-xs font-mono text-[#553C9A]">
                      Archive Status: {TBA_LABEL} — unverified history is never
                      invented.
                    </p>
                  </div>

                  <div className="p-4 bg-[#FFFFFF] space-y-1.5 text-sm">
                    <p className="text-xs font-mono font-semibold text-[#14101F]">
                      <span className="inline-block px-1.5 py-0.5 bg-[#FCB632] text-[#14101F] mr-1.5">
                        Sample
                      </span>
                      Archive Schema Ready (Not Official)
                    </p>
                    <p className="font-semibold text-[#14101F]">
                      2026 Edition Record Ledger Ready
                    </p>
                    <p className="text-[#4A4458]">
                      As Invictus 2.0 results are officially approved and
                      published, verified performances populate the edition ledger.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Moderated Community Wall, Feedback & Report Incorrect Info */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <section className="lg:col-span-6 bg-[#F4F0FA] p-6 space-y-5">
              <div>
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Moderated Community Desk · Cheers, Feedback &amp; Error Reports
                </p>
                <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-1">
                  Send a Cheer, Feedback, or Report Incorrect Info
                </h2>
                <p className="text-sm text-[#4A4458] mt-1">
                  Every submission is reviewed by an Organiser or Administrator
                  before appearing publicly. Protected by honeypot and length limits.
                </p>
              </div>

              <form onSubmit={handleCommunitySubmit} className="space-y-4">
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="cheer-website">Website (leave empty)</label>
                  <input
                    id="cheer-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypotWebsite}
                    onChange={(e) => setHoneypotWebsite(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="community-submission-type"
                    className="block text-xs font-semibold text-[#14101F] mb-1"
                  >
                    Submission Type
                  </label>
                  <select
                    id="community-submission-type"
                    value={submissionType}
                    onChange={(e) =>
                      setSubmissionType(e.target.value as CommunitySubmissionType)
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                  >
                    <option value="cheer">House Cheer / Congratulations</option>
                    <option value="feedback">General Portal Feedback</option>
                    <option value="correction_report">
                      Report Incorrect Information (Schedule / Roster / Score)
                    </option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="cheer-name"
                      className="block text-xs font-semibold text-[#14101F] mb-1"
                    >
                      Your Name (2–60 chars)
                    </label>
                    <input
                      id="cheer-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g. Student Supporter"
                      className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cheer-house"
                      className="block text-xs font-semibold text-[#14101F] mb-1"
                    >
                      House (Optional)
                    </label>
                    <select
                      id="cheer-house"
                      value={houseId}
                      onChange={(e) => setHouseId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                    >
                      <option value="">All Houses</option>
                      {data.houses.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.group})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="cheer-message"
                      className="block text-xs font-semibold text-[#14101F]"
                    >
                      {submissionType === 'correction_report'
                        ? 'Describe the item to verify (5–280 chars)'
                        : 'Message / Feedback (5–280 chars)'}
                    </label>
                    <span className="text-[11px] font-mono text-[#4A4458]">
                      {message.length}/280
                    </span>
                  </div>
                  <textarea
                    id="cheer-message"
                    required
                    minLength={5}
                    maxLength={280}
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      submissionType === 'correction_report'
                        ? 'Specify the event, house, or schedule entry that needs committee verification...'
                        : 'Share a supportive note or feedback (no phone numbers or personal addresses)...'
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#14101F] focus:outline-2 focus:outline-[#553C9A]"
                  />
                </div>

                {feedback && (
                  <p
                    role="status"
                    className={`text-sm p-3 ${
                      feedback.type === 'success'
                        ? 'bg-[#FFFFFF] text-[#14101F]'
                        : 'bg-red-50 text-red-900'
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit for Moderation'}
                </button>
              </form>
            </section>

            {/* Approved Wall Messages */}
            <section className="lg:col-span-6 bg-[#F4F0FA] p-6 space-y-4 self-start">
              <div>
                <h3 className="font-display text-2xl font-extrabold text-[#14101F]">
                  Approved Community Messages ({data.communityMessages.length})
                </h3>
              </div>
              {data.communityMessages.length === 0 ? (
                <div className="p-5 bg-[#FFFFFF] text-sm text-[#4A4458]">
                  No approved community messages published yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.communityMessages.map((msg) => (
                    <article key={msg.id} className="p-5 bg-[#FFFFFF] space-y-1.5">
                      <p className="text-xs text-[#4A4458]">
                        <strong className="text-[#14101F]">{msg.authorName}</strong> ·{' '}
                        {getHouseName(msg.houseId)} · Approved{' '}
                        {new Date(msg.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </p>
                      <p className="text-sm text-[#4A4458] leading-relaxed">
                        {msg.message}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ACCESSIBLE PHOTO LIGHTBOX MODAL */}
      {lightboxItem && lightboxItem.imageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-photo-title"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-[#14101F]/80 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FFFFFF] max-w-3xl w-full overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#F4F0FA]">
              <p className="text-xs font-mono text-[#553C9A] font-semibold">
                {lightboxItem.editionLabel} · {lightboxItem.category} · Consent
                Verified
                {lightboxItem.isDemo ? ' · Demonstration Sample' : ''}
              </p>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close photo preview"
                className="p-1.5 bg-[#FFFFFF] text-[#14101F] hover:bg-[#E4DEF0] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#14101F] max-h-[65vh] flex items-center justify-center overflow-hidden">
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.title}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>

            <div className="p-5 space-y-1.5">
              <h3
                id="lightbox-photo-title"
                className="font-display text-2xl font-extrabold text-[#14101F]"
              >
                {lightboxItem.title}
              </h3>
              <p className="text-sm text-[#4A4458] leading-relaxed">
                {lightboxItem.caption}
              </p>
              <p className="text-xs font-mono text-[#4A4458] pt-1">
                {getHouseName(lightboxItem.houseId)}
                {lightboxItem.credit ? ` · Credit: ${lightboxItem.credit}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: HELP, CONTACT, COMMITTEE DEFAULTS & OFFICIAL RELEASE FEED */}
      {subTab === 'guide' && (
        <div className="space-y-8">
          {/* Committee Defaults & Assumptions Ledger (Checklist 10.1) */}
          <section className="bg-[#F4F0FA] p-6 space-y-4">
            <div className="pb-2">
              <p className="text-xs font-medium lowercase text-[#553C9A]">
                Official Transparency Ledger · Confirmed vs Pending Committee Items
              </p>
              <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-0.5">
                Committee Defaults &amp; Assumptions
              </h2>
            </div>

            <div className="overflow-x-auto bg-[#FFFFFF]">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-[#553C9A] text-[#FFFFFF] text-xs">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Topic</th>
                    <th className="py-2.5 px-4 font-semibold">Current Portal Behaviour</th>
                    <th className="py-2.5 px-4 font-semibold">Authority Source</th>
                  </tr>
                </thead>
                <tbody>
                  {COMMITTEE_DEFAULTS.map((row) => (
                    <tr key={row.topic} className="even:bg-[#F4F0FA]/50">
                      <td className="py-3 px-4 font-semibold text-[#14101F] whitespace-nowrap">
                        {row.topic}
                      </td>
                      <td className="py-3 px-4 text-[#4A4458]">{row.portalDefault}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#4A4458]">
                        {row.officialStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Official Release Feed / CHANGELOG.json */}
          <section className="bg-[#F4F0FA] p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-4 pb-2">
              <div>
                <p className="text-xs font-medium lowercase text-[#553C9A]">
                  Authoritative Developer Update Feed · LATEST_VERSION.txt
                </p>
                <h2 className="font-display text-3xl font-extrabold text-[#14101F] mt-0.5">
                  Official Resource Kit Changelog (v{data.settings.version})
                </h2>
              </div>
              <span className="font-mono text-xs text-[#4A4458]">
                Demonstration Date: {data.settings.websiteDemonstrationDate} · Dev
                Deadline: {data.settings.developerWebsiteDeadline}
              </span>
            </div>

            {data.changelog.map((rel) => (
              <div key={rel.version} className="space-y-2 text-sm bg-[#FFFFFF] p-5">
                <p className="font-semibold text-[#14101F]">
                  v{rel.version} ({rel.date}) — {rel.title}
                </p>
                <ul className="list-disc pl-5 space-y-1 text-[#4A4458]">
                  {rel.changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <p className="text-xs text-[#4A4458] font-mono">
                  Affected files: {rel.affectedFiles.join(', ')}
                </p>
              </div>
            ))}
          </section>

          {/* FAQs & Verified Contacts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-[#F4F0FA] p-6 space-y-4 text-sm">
              <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                Frequently Asked Questions
              </h2>
              <div className="space-y-3">
                <div className="p-4 bg-[#FFFFFF]">
                  <p className="font-semibold text-[#14101F]">
                    Why do some venues or match times display &ldquo;{TBA_LABEL}&rdquo;?
                  </p>
                  <p className="text-[#4A4458] mt-1">
                    Per Invictus 2.0 data integrity rules, venues and timings
                    not yet confirmed by the Sports Committee are never guessed
                    or invented. They update automatically once organisers
                    confirm them.
                  </p>
                </div>
                <div className="p-4 bg-[#FFFFFF]">
                  <p className="font-semibold text-[#14101F]">
                    Why didn&rsquo;t a newly submitted judge score appear immediately on the standings?
                  </p>
                  <p className="text-[#4A4458] mt-1">
                    Every score follows the four-step approval lifecycle (Draft
                    → Submitted → Approved → Published). Only Administrator-approved
                    published results count toward public standings and medals.
                  </p>
                </div>
                <div className="p-4 bg-[#FFFFFF]">
                  <p className="font-semibold text-[#14101F]">
                    How do I report an incorrect schedule entry or roster detail?
                  </p>
                  <p className="text-[#4A4458] mt-1">
                    Open <strong className="text-[#14101F]">Community &amp; Archive</strong> above and select{' '}
                    <strong className="text-[#14101F]">Report Incorrect Information</strong> in the submission
                    form so organisers can review and log a verified update.
                  </p>
                </div>
              </div>
            </section>

            <section className="bg-[#F4F0FA] p-6 space-y-4 text-sm">
              <h2 className="font-display text-3xl font-extrabold text-[#14101F]">
                Official Help Desk &amp; Verified Contact
              </h2>
              <div className="space-y-3 text-[#4A4458]">
                <p>
                  <strong className="text-[#14101F]">Sports Committee Public Contact Phone / Email:</strong>{' '}
                  {TBA_LABEL} (unverified personal contacts are never displayed).
                </p>
                <p>
                  <strong className="text-[#14101F]">On-Site Event Help Desk (9 Dec):</strong> M. K.
                  Jinachandran Memorial District Stadium, Kalpetta — desk booth
                  location: {TBA_LABEL}.
                </p>
                <p>
                  <strong className="text-[#14101F]">Official Developer Update Channel:</strong> Committee-managed
                  Gmail &amp; Telegram release notifications.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setSubTab('community')}
                  className="px-4 py-2 text-xs font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] transition-colors cursor-pointer"
                >
                  Open Feedback &amp; Correction Report Form
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
