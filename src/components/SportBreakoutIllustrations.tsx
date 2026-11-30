import { useState, type ReactNode } from 'react';

export interface SportBreakoutSpec {
  id: string;
  title: string;
  factLine: string;
  dateTag: string;
  pointsTag: string;
  targetEventId: string;
  captionPosition: 'top' | 'bottom';
  imageUrl: string;
  surfaceHex: '#553C9A' | '#814EAD' | '#3FBC9C';
  renderCourtLines: () => ReactNode;
  renderBreakoutAthlete: () => ReactNode;
}

const HERO_SPRINTER_IMAGE_URL =
  '/src/assets/images/invictus_hero_championship_collage.png';

/**
 * Full-bleed organic S-curve track ribbon backdrop on --purple-050 (#F4F0FA),
 * inspired by the flowing lavender wave in the reference poster.
 */
export function RibbonWaveBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 1120"
      fill="none"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
    >
      <defs>
        {/* Lifts the pale lavender JPEG paper margin (#E4DCF8) to pure white so mix-blend-multiply makes it 100% seamless on #F4F0FA and #EAE2F6 */}
        <filter id="editorial-paper-blend" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="linear" slope="1.14" intercept="-0.03" />
            <feFuncG type="linear" slope="1.16" intercept="-0.02" />
            <feFuncB type="linear" slope="1.06" intercept="-0.02" />
          </feComponentTransfer>
        </filter>
      </defs>
      <path
        d="M-120 190 C 320 40, 560 420, 960 280 C 1220 185, 1380 240, 1560 350 L 1560 640 C 1320 510, 1090 470, 820 590 C 460 750, 210 490, -120 630 Z"
        fill="#EAE2F6"
      />
      <path
        d="M-120 820 C 260 690, 620 980, 1020 830 C 1260 740, 1410 790, 1560 880 L 1560 1070 C 1340 980, 1110 950, 840 1040 C 480 1150, 190 940, -120 1050 Z"
        fill="#EAE2F6"
        fillOpacity="0.75"
      />
      <path
        d="M-120 265 C 320 115, 560 495, 960 355 C 1220 260, 1380 315, 1560 425"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeOpacity="0.65"
      />
    </svg>
  );
}

/**
 * Hero Centerpiece Breakout Illustration for the right column of the --purple-900 Hero stage.
 * Renders the unified multi-athlete Invictus 2.0 championship collage (Athletics sprinter "26",
 * Footballer, Cricket batter, and Badminton player bursting from the central stadium arena)
 * as a larger seamless transparent cutout with the Skill Park teal arc (#3FBC9C) and amber ring (#FCB632)
 * layered behind (z-0 vs z-10).
 */
export function HeroBreakoutIllustration() {
  const [imageError, setImageError] = useState(false);

  return (
    <div
      data-testid="hero-breakout-illustration"
      className="relative mx-auto lg:ml-auto lg:mr-0 w-full max-w-[380px] sm:max-w-[470px] lg:max-w-[560px] select-none"
    >
      {!imageError ? (
        <div className="relative pt-2 pr-3 pb-1 pl-1">
          {/* Outer Skill Park Signature Teal Arc & Amber Ring BEHIND multi-sport collage (z-0) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 560 490"
            fill="none"
            className="hero-orbit-drift pointer-events-none absolute inset-0 h-full w-full overflow-visible z-0"
          >
            <path
              d="M 44 332 A 232 232 0 0 1 304 20"
              stroke="#3FBC9C"
              strokeWidth="4.5"
              strokeLinecap="round"
              className="hidden md:block"
            />
            <circle
              cx="526"
              cy="32"
              r="12"
              fill="none"
              stroke="#FCB632"
              strokeWidth="4"
            />
          </svg>

          <img
            role="img"
            src={HERO_SPRINTER_IMAGE_URL}
            alt="Illustration of an athlete running"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="relative z-10 w-full h-auto max-h-[480px] lg:max-h-[520px] object-contain block drop-shadow-[0_24px_42px_rgba(20,16,31,0.34)]"
          />
        </div>
      ) : (
        <svg
          role="img"
          aria-label="Illustration of an athlete running"
          viewBox="0 0 380 340"
          fill="none"
          className="w-full h-auto overflow-visible"
        >
          <defs>
            <clipPath id="hero-portal-clip">
              <rect x="44" y="24" width="292" height="284" rx="24" />
            </clipPath>
          </defs>
          <path
            d="M 24 196 A 168 168 0 0 1 214 10"
            stroke="#3FBC9C"
            strokeWidth="3.5"
            strokeLinecap="round"
            className="hidden md:block"
          />
          <circle
            cx="358"
            cy="14"
            r="11"
            fill="none"
            stroke="#FCB632"
            strokeWidth="4"
          />
          <g clipPath="url(#hero-portal-clip)">
            <rect x="44" y="24" width="292" height="284" rx="24" fill="#2A1B54" />
            <circle
              cx="336"
              cy="308"
              r="224"
              stroke="#FFFFFF"
              strokeOpacity="0.22"
              strokeWidth="1.75"
            />
            <circle
              cx="336"
              cy="308"
              r="152"
              stroke="#3FBC9C"
              strokeOpacity="0.55"
              strokeWidth="2"
            />
          </g>
        </svg>
      )}
    </div>
  );
}

/**
 * 6 Confirmed Invictus 2.0 Discipline Cards arranged in a 3-column × 2-row staggered poster grid:
 * - Outer columns (Col 1 & Col 3): bottom editorial caption lockup
 * - Center column (Col 2): staggered vertical offset with top editorial caption lockup
 * - High-detail AI-generated editorial sport illustration harmonized to Skill Park palette
 */
export const SPORT_BREAKOUT_CARDS: SportBreakoutSpec[] = [
  {
    id: 'track-sprints',
    title: 'Track Sprints',
    factLine: '100m, 200m, 400m, 800m, 1500m & Race Walking at Kalpetta',
    dateTag: '9 Dec',
    pointsTag: '10pt',
    targetEventId: 'ath-boys-01',
    captionPosition: 'bottom',
    imageUrl: '/src/assets/images/invictus_card_sprints_1796068012538.jpg',
    surfaceHex: '#553C9A',
    renderCourtLines: () => (
      <g stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="1.5">
        <path d="M 24 290 A 210 210 0 0 1 234 80" />
        <path d="M 24 250 A 170 170 0 0 1 194 80" />
        <path d="M 24 210 A 130 130 0 0 1 154 80" />
      </g>
    ),
    renderBreakoutAthlete: () => null,
  },
  {
    id: 'track-relays',
    title: 'Track Relays',
    factLine: 'Boys’ & Girls’ 4×100m and 4×400m baton exchange',
    dateTag: '9 Dec',
    pointsTag: '15pt',
    targetEventId: 'ath-boys-06',
    captionPosition: 'top',
    imageUrl: '/src/assets/images/invictus_card_relays_1796068014896.jpg',
    surfaceHex: '#814EAD',
    renderCourtLines: () => (
      <g stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="1.5">
        <line x1="24" y1="88" x2="256" y2="44" />
        <line x1="24" y1="148" x2="256" y2="104" />
        <line x1="24" y1="208" x2="256" y2="164" />
      </g>
    ),
    renderBreakoutAthlete: () => null,
  },
  {
    id: 'football',
    title: 'Football',
    factLine: 'Day 1 knockout semifinals, final & penalty shootout',
    dateTag: '2 Dec',
    pointsTag: '20pt',
    targetEventId: 'sport-boys-17',
    captionPosition: 'bottom',
    imageUrl: '/src/assets/images/invictus_card_football_1796068019002.jpg',
    surfaceHex: '#3FBC9C',
    renderCourtLines: () => (
      <g stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.5">
        <rect x="54" y="28" width="172" height="76" />
        <line x1="24" y1="224" x2="256" y2="224" />
        <circle cx="140" cy="224" r="36" />
      </g>
    ),
    renderBreakoutAthlete: () => null,
  },
  {
    id: 'cricket',
    title: 'Cricket',
    factLine: 'Day 1 four-house knockout championship',
    dateTag: '2 Dec',
    pointsTag: '20pt',
    targetEventId: 'sport-boys-18',
    captionPosition: 'bottom',
    imageUrl: '/src/assets/images/invictus_card_cricket_1796068020537.jpg',
    surfaceHex: '#814EAD',
    renderCourtLines: () => (
      <g stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.5">
        <rect x="64" y="66" width="152" height="196" rx="76" />
        <line x1="44" y1="234" x2="236" y2="234" />
      </g>
    ),
    renderBreakoutAthlete: () => null,
  },
  {
    id: 'badminton',
    title: 'Badminton',
    factLine: 'Boys’, Girls’ & Mixed Singles and Doubles courts',
    dateTag: '3 Dec',
    pointsTag: '10pt',
    targetEventId: 'sport-boys-20',
    captionPosition: 'top',
    imageUrl: '/src/assets/images/invictus_card_badminton_1796068023317.jpg',
    surfaceHex: '#553C9A',
    renderCourtLines: () => (
      <g stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.25">
        <line x1="24" y1="64" x2="256" y2="64" strokeWidth="2.5" strokeOpacity="0.7" />
        <line x1="24" y1="144" x2="256" y2="144" />
        <line x1="118" y1="64" x2="118" y2="264" />
      </g>
    ),
    renderBreakoutAthlete: () => null,
  },
  {
    id: 'field-khokho',
    title: 'Kho-Kho & Field',
    factLine: 'Day 2 Girls’ Kho-Kho plus Field Jumps & Throws finals',
    dateTag: '3–9 Dec',
    pointsTag: '20pt',
    targetEventId: 'ath-boys-13',
    captionPosition: 'bottom',
    imageUrl: '/src/assets/images/invictus_card_field_khokho_1796068024127.jpg',
    surfaceHex: '#3FBC9C',
    renderCourtLines: () => (
      <g stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.5">
        <line x1="44" y1="308" x2="246" y2="52" />
        <line x1="44" y1="308" x2="256" y2="212" />
      </g>
    ),
    renderBreakoutAthlete: () => null,
  },
];

interface SportBreakoutCardProps {
  spec: SportBreakoutSpec;
  onSelect: (spec: SportBreakoutSpec) => void;
}

export function SportBreakoutCard({ spec, onSelect }: SportBreakoutCardProps) {
  const [imageError, setImageError] = useState(false);
  const clipId = `court-clip-${spec.id}`;

  const captionBlock = (
    <div className="px-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#14101F] group-hover:text-[#553C9A] transition-colors whitespace-nowrap">
          {spec.title}
        </h3>
        <p className="text-xs text-[#4A4458] leading-snug mt-0.5 line-clamp-2">
          {spec.factLine}
        </p>
      </div>
      <div className="shrink-0 text-right font-mono tabular-nums text-xs font-semibold text-[#553C9A] pt-1 whitespace-nowrap">
        <span>{spec.dateTag}</span>
        <span aria-hidden="true" className="mx-1 text-[#4A4458]">
          ·
        </span>
        <span>{spec.pointsTag}</span>
      </div>
    </div>
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(spec)}
      aria-label={`${spec.title} — ${spec.factLine} (${spec.dateTag}, ${spec.pointsTag})`}
      className={`group w-full text-left flex flex-col gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#553C9A] ${
        spec.captionPosition === 'top' ? 'lg:-mt-6' : 'lg:mt-6'
      }`}
    >
      {spec.captionPosition === 'top' && captionBlock}

      <div className="relative w-full aspect-[3/4] flex items-center justify-center overflow-visible">
        {!imageError ? (
          <img
            src={spec.imageUrl}
            alt={`${spec.title} editorial sport illustration`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImageError(true)}
            className="w-full h-full object-contain mix-blend-multiply [filter:url(#editorial-paper-blend)] select-none transition-transform duration-150 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.02]"
          />
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 280 360"
            fill="none"
            className="w-full h-auto overflow-visible select-none"
          >
            <defs>
              <clipPath id={clipId}>
                <rect x="24" y="28" width="232" height="304" rx="18" />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect
                x="24"
                y="28"
                width="232"
                height="304"
                rx="18"
                fill={spec.surfaceHex}
              />
              {spec.renderCourtLines()}
            </g>
            <g>{spec.renderBreakoutAthlete()}</g>
          </svg>
        )}
      </div>

      {spec.captionPosition === 'bottom' && captionBlock}
    </button>
  );
}

export interface OverviewPillarSpec {
  id: string;
  indexLabel: string;
  metaTag: string;
  title: string;
  body: string;
  linkLabel: string;
  tab: 'schedule' | 'events' | 'standings' | 'live';
  path: string;
  surfaceHex: '#553C9A' | '#3FBC9C' | '#814EAD';
  accentHex: '#FCB632' | '#3FBC9C' | '#553C9A';
  imageUrl: string;
  staggerOffset: boolean;
  renderFallbackSvg: () => ReactNode;
}

export const OVERVIEW_PILLAR_CARDS: OverviewPillarSpec[] = [
  {
    id: 'one-schedule',
    indexLabel: '01',
    metaTag: '2, 3 & 9 Dec · .ics export',
    title: 'One schedule.',
    body: 'Every discipline across 2, 3, and 9 December listed in one timetable with postponed markers. Export your personal plan directly to .ics calendar.',
    linkLabel: 'See full schedule',
    tab: 'schedule',
    path: '/schedule',
    surfaceHex: '#553C9A',
    accentHex: '#FCB632',
    imageUrl: '/src/assets/images/invictus_pillar_schedule_cutout.png',
    staggerOffset: false,
    renderFallbackSvg: () => (
      <g>
        <rect x="28" y="34" width="224" height="148" rx="18" fill="#553C9A" />
        <ellipse
          cx="140"
          cy="108"
          rx="86"
          ry="52"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <circle
          cx="216"
          cy="82"
          r="34"
          fill="#FCB632"
          stroke="#14101F"
          strokeWidth="3"
        />
        <line
          x1="216"
          y1="82"
          x2="228"
          y2="64"
          stroke="#14101F"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    ),
  },
  {
    id: 'four-houses',
    indexLabel: '02',
    metaTag: '4 contingents · 25 events',
    title: 'Four houses.',
    body: 'PATRIOT, EMIZANO, ROZARIO, and CATALONIA competing across 25 confirmed events. Follow each contingent’s approved roster, fixtures, and rank.',
    linkLabel: 'Explore houses',
    tab: 'events',
    path: '/teams',
    surfaceHex: '#3FBC9C',
    accentHex: '#553C9A',
    imageUrl: '/src/assets/images/invictus_pillar_houses_cutout.png',
    staggerOffset: true,
    renderFallbackSvg: () => (
      <g>
        <rect x="44" y="24" width="192" height="164" rx="18" fill="#3FBC9C" />
        <rect
          x="62"
          y="40"
          width="156"
          height="132"
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <polygon
          points="76,42 104,54 92,90 64,78"
          fill="#553C9A"
          stroke="#14101F"
          strokeWidth="2.5"
        />
        <polygon
          points="140,26 170,38 158,76 128,64"
          fill="#FCB632"
          stroke="#14101F"
          strokeWidth="2.5"
        />
      </g>
    ),
  },
  {
    id: 'verified-results',
    indexLabel: '03',
    metaTag: 'Judge & admin verified',
    title: 'Verified results.',
    body: 'Every score is entered by a judge and approved by an administrator before it is published. Unverified drafts never change official points.',
    linkLabel: 'Check results',
    tab: 'standings',
    path: '/results',
    surfaceHex: '#814EAD',
    accentHex: '#3FBC9C',
    imageUrl: '/src/assets/images/invictus_pillar_verified_cutout.png',
    staggerOffset: false,
    renderFallbackSvg: () => (
      <g>
        <rect x="48" y="26" width="184" height="162" rx="18" fill="#814EAD" />
        <path
          d="M 80 170 L 80 140 L 122 140 L 122 118 L 164 118 L 164 170"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <circle
          cx="186"
          cy="58"
          r="28"
          fill="#FCB632"
          stroke="#14101F"
          strokeWidth="3"
        />
      </g>
    ),
  },
  {
    id: 'live-on-the-day',
    indexLabel: '04',
    metaTag: 'Venue & Big-Screen mode',
    title: 'Live on the day.',
    body: 'The Live board tracks matches in progress, urgent schedule notices, and shows when data was last updated. Switch to Big-Screen mode for venue displays.',
    linkLabel: 'Open Live board',
    tab: 'live',
    path: '/live',
    surfaceHex: '#553C9A',
    accentHex: '#FCB632',
    imageUrl: '/src/assets/images/invictus_pillar_live_cutout.png',
    staggerOffset: true,
    renderFallbackSvg: () => (
      <g>
        <rect x="44" y="26" width="188" height="162" rx="18" fill="#553C9A" />
        <rect
          x="156"
          y="36"
          width="88"
          height="54"
          rx="8"
          fill="#3FBC9C"
          stroke="#14101F"
          strokeWidth="3"
        />
      </g>
    ),
  },
];

interface OverviewPillarIllustrationCardProps {
  spec: OverviewPillarSpec;
  onSelect: (spec: OverviewPillarSpec) => void;
}

export function OverviewPillarIllustrationCard({
  spec,
  onSelect,
}: OverviewPillarIllustrationCardProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <article
      onClick={() => onSelect(spec)}
      className="group relative h-full flex flex-col justify-between bg-[#F4F0FA] border border-[#E3DAF3] p-6 sm:p-7 transition-colors duration-150 hover:bg-[#EDE5F8] cursor-pointer editorial-fade-up"
    >
      <div>
        {/* Upper 4:3 Editorial Breakout Illustration Stage */}
        <div className="relative w-full aspect-[4/3] mb-5 flex items-center justify-center overflow-visible select-none">
          {/* Subtle decorative arc behind the breakout portal card */}
          <svg
            aria-hidden="true"
            viewBox="0 0 280 210"
            fill="none"
            className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
          >
            <path
              d="M 18 158 A 118 118 0 0 1 154 14"
              stroke={spec.accentHex}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeOpacity="0.65"
            />
          </svg>

          {!imageError ? (
            <img
              src={spec.imageUrl}
              alt={`${spec.title.replace('.', '')} editorial breakout illustration`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageError(true)}
              className="relative z-10 w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(20,16,31,0.14)] transition-transform duration-150 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03]"
            />
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 280 210"
              fill="none"
              className="relative z-10 w-full h-full overflow-visible"
            >
              {spec.renderFallbackSvg()}
            </svg>
          )}
        </div>

        {/* Editorial Headline & Official Copy */}
        <div className="space-y-2.5">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#14101F] group-hover:text-[#553C9A] transition-colors duration-150">
            {spec.title}
          </h2>
          <p className="text-[15px] text-[#4A4458] leading-relaxed">
            {spec.body}
          </p>
        </div>
      </div>

      <div className="pt-5 mt-5 border-t border-[#E3DAF3]/80 flex items-center justify-between">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(spec);
          }}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-bold text-[#553C9A] underline underline-offset-4 group-hover:text-[#14101F] focus-visible:outline-[3px] focus-visible:outline-[#FCB632] focus-visible:outline-offset-2 transition-colors duration-150 cursor-pointer whitespace-nowrap"
        >
          <span>{spec.linkLabel}</span>
          <span
            aria-hidden="true"
            className="inline-block transition-transform duration-150 group-hover:translate-x-1"
          >
            →
          </span>
        </button>
      </div>
    </article>
  );
}

export const EDITORIAL_SHOWCASE_IMAGES = {
  podiumCup: '/src/assets/images/invictus_standings_podium_cup_cutout.png',
  houses4: '/src/assets/images/invictus_pillar_houses_cutout.png',
  events25: '/src/assets/images/invictus_stat_25_events_cutout.png',
  days3: '/src/assets/images/invictus_stat_3_days_cutout.png',
  schedule: '/src/assets/images/invictus_pillar_schedule_cutout.png',
  verified: '/src/assets/images/invictus_pillar_verified_cutout.png',
  live: '/src/assets/images/invictus_pillar_live_cutout.png',
  gazette: '/src/assets/images/invictus_editorial_gazette_cutout.png',
  ceremony: '/src/assets/images/invictus_finale_ceremony_cutout.png',
  stadium: '/src/assets/images/invictus_kalpetta_stadium_cutout.png',
  planner: '/src/assets/images/invictus_personal_planner_cutout.png',
  football: '/src/assets/images/invictus_card_football_1796068019002.jpg',
  cricket: '/src/assets/images/invictus_card_cricket_1796068020537.jpg',
  sprints: '/src/assets/images/invictus_card_sprints_1796068012538.jpg',
  field: '/src/assets/images/invictus_card_field_khokho_1796068024127.jpg',
  badminton: '/src/assets/images/invictus_card_badminton_1796068023317.jpg',
  relays: '/src/assets/images/invictus_card_relays_1796068014896.jpg',
} as const;

export function getDisciplineThumbForEvent(ev: {
  event_id?: string;
  subcategory?: string;
  category?: string;
  event_name?: string;
}): string {
  const hay =
    `${ev.event_id ?? ''} ${ev.subcategory ?? ''} ${ev.event_name ?? ''} ${ev.category ?? ''}`.toLowerCase();
  if (hay.includes('football') || hay.includes('penalty')) {
    return EDITORIAL_SHOWCASE_IMAGES.football;
  }
  if (hay.includes('cricket')) {
    return EDITORIAL_SHOWCASE_IMAGES.cricket;
  }
  if (hay.includes('badminton')) {
    return EDITORIAL_SHOWCASE_IMAGES.badminton;
  }
  if (hay.includes('relay') || hay.includes('4x') || hay.includes('4×')) {
    return EDITORIAL_SHOWCASE_IMAGES.relays;
  }
  if (
    hay.includes('kho') ||
    hay.includes('jump') ||
    hay.includes('shot') ||
    hay.includes('discus') ||
    hay.includes('javelin') ||
    hay.includes('throw') ||
    hay.includes('field') ||
    hay.includes('walk')
  ) {
    return EDITORIAL_SHOWCASE_IMAGES.field;
  }
  return EDITORIAL_SHOWCASE_IMAGES.sprints;
}

interface EditorialBreakoutArtworkProps {
  src: string;
  alt: string;
  surfaceHex: '#553C9A' | '#3FBC9C' | '#814EAD';
  accentHex: '#FCB632' | '#3FBC9C' | '#553C9A';
  className?: string;
}

export function EditorialBreakoutArtwork({
  src,
  alt,
  surfaceHex,
  accentHex,
  className = 'aspect-[4/3]',
}: EditorialBreakoutArtworkProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <div
      className={`relative w-full ${className} flex items-center justify-center overflow-visible select-none`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 280 210"
        fill="none"
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
      >
        <path
          d="M 22 162 A 122 122 0 0 1 164 16"
          stroke={accentHex}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>

      {!imageError ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImageError(true)}
          className="relative z-10 w-full h-full object-contain drop-shadow-[0_14px_26px_rgba(20,16,31,0.15)] transition-transform duration-150 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03]"
        />
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 280 210"
          fill="none"
          className="relative z-10 w-full h-full overflow-visible"
        >
          <rect
            x="40"
            y="24"
            width="200"
            height="162"
            rx="18"
            fill={surfaceHex}
          />
          <circle
            cx="140"
            cy="105"
            r="52"
            stroke="#FFFFFF"
            strokeOpacity="0.4"
            strokeWidth="1.5"
          />
        </svg>
      )}
    </div>
  );
}

interface EditorialPageHeroProps {
  title: string;
  description: string;
  artworkSrc: string;
  artworkAlt: string;
  statusNode?: ReactNode;
  children?: ReactNode;
}

/**
 * Shared Awwwards-level Editorial Page Banner used across all secondary views
 * to maintain the exact visual identity of the Hero & Landing Page:
 * - --purple-900 hero-brand-tint backdrop with subtle stadium track geometry
 * - High-contrast display typography with zero lowercase AI-slop eyebrow text
 * - Transparent breakout illustration framed by the Skill Park teal arc & amber ring
 */
export function EditorialPageHero({
  title,
  description,
  artworkSrc,
  artworkAlt,
  statusNode,
  children,
}: EditorialPageHeroProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="on-dark relative overflow-hidden hero-brand-tint text-[#FFFFFF] border-b border-[#6C52AE]/50">
      {/* Subtle architectural stadium & track lines echoing the Home Hero */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 420"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full select-none"
      >
        <ellipse
          cx="1160"
          cy="210"
          rx="340"
          ry="210"
          stroke="#FFFFFF"
          strokeOpacity="0.1"
          strokeWidth="1.25"
        />
        <ellipse
          cx="1160"
          cy="210"
          rx="265"
          ry="160"
          stroke="#FFFFFF"
          strokeOpacity="0.08"
          strokeWidth="1.25"
        />
        <path
          d="M 880 420 A 380 380 0 0 1 1380 40"
          stroke="#3FBC9C"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
      </svg>

      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            {statusNode && <div>{statusNode}</div>}

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#FFFFFF] leading-[1.06]">
              {title}
            </h1>

            <p className="text-sm sm:text-base text-[#FFFFFF]/85 max-w-[64ch] leading-relaxed">
              {description}
            </p>

            {children && <div className="pt-2">{children}</div>}
          </div>

          <div className="lg:col-span-4 flex items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-[230px] sm:max-w-[260px] aspect-[4/3] flex items-center justify-center select-none">
              <svg
                aria-hidden="true"
                viewBox="0 0 280 210"
                fill="none"
                className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
              >
                <path
                  d="M 22 162 A 122 122 0 0 1 164 16"
                  stroke="#3FBC9C"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle
                  cx="252"
                  cy="24"
                  r="8"
                  stroke="#FCB632"
                  strokeWidth="3.5"
                />
              </svg>
              {!imgError && (
                <img
                  src={artworkSrc}
                  alt={artworkAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="relative z-10 w-full h-full object-contain drop-shadow-[0_18px_32px_rgba(20,16,31,0.34)]"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}



