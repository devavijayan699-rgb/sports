import type { ReactNode } from 'react';

/**
 * Architectural stadium hairlines & sparse teal/amber accent rings framed around
 * the circular #553C9A hero centerpiece on the #784BA6 outer field.
 */
export function HeroTrackGeometry() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 560"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
    >
      <g stroke="#FFFFFF" strokeOpacity="0.10" strokeWidth="1">
        <line x1="0" y1="484" x2="1200" y2="484" />
        <path d="M 740 560 A 380 380 0 0 1 1200 180" />
      </g>
    </svg>
  );
}

/**
 * Precision orbital arc & ring geometry around the circular #553C9A hero focal disk,
 * pairing a #3FBC9C teal sweep and #FCB632 amber ring cleanly on #784BA6.
 */
export function HeroFocalDiskOrbit() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 360"
      fill="none"
      className="pointer-events-none absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)] select-none"
    >
      <circle
        cx="180"
        cy="180"
        r="174"
        stroke="#FFFFFF"
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      <path
        d="M 180 6 A 174 174 0 0 1 354 180"
        stroke="#3FBC9C"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M 62 310 A 174 174 0 0 1 16 140"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle
        cx="318"
        cy="56"
        r="10"
        fill="#784BA6"
        stroke="#FCB632"
        strokeWidth="3"
      />
    </svg>
  );
}

/**
 * Compact geometric arc + ring divider motif for anchor section kickers.
 */
export function ArcRingMotif({ dark = false }: { dark?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 44 20"
      fill="none"
      data-surface={dark ? 'dark' : 'light'}
      className="w-11 h-5 shrink-0"
    >
      <path
        d="M 4 16 A 12 12 0 0 1 24 8"
        stroke="#3FBC9C"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <circle
        cx="33"
        cy="10"
        r="4.5"
        stroke="#FCB632"
        strokeWidth="2.25"
      />
    </svg>
  );
}

export interface SportIconSpec {
  id: string;
  label: string;
  renderIcon: () => ReactNode;
}

const iconProps = {
  viewBox: '0 0 32 32',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: 'w-6 h-6 shrink-0',
  'aria-hidden': true as const,
};

export const SPORT_LINE_ICONS: SportIconSpec[] = [
  {
    id: 'football',
    label: 'Football',
    renderIcon: () => (
      <svg {...iconProps}>
        <circle cx="16" cy="16" r="12" />
        <polygon points="16,10 21,14 19,20 13,20 11,14" />
        <line x1="16" y1="10" x2="16" y2="4" />
        <line x1="21" y1="14" x2="27" y2="12" />
        <line x1="19" y1="20" x2="23" y2="25.5" />
        <line x1="13" y1="20" x2="9" y2="25.5" />
        <line x1="11" y1="14" x2="5" y2="12" />
      </svg>
    ),
  },
  {
    id: 'cricket',
    label: 'Cricket',
    renderIcon: () => (
      <svg {...iconProps}>
        <line x1="8" y1="26" x2="21" y2="13" />
        <path d="M18 10L25 3l4 4-7 7-4-4Z" />
        <circle cx="24" cy="24" r="3" />
        <line x1="6" y1="6" x2="6" y2="16" />
        <line x1="10" y1="6" x2="10" y2="16" />
        <line x1="5" y1="6" x2="11" y2="6" />
      </svg>
    ),
  },
  {
    id: 'badminton',
    label: 'Badminton',
    renderIcon: () => (
      <svg {...iconProps}>
        <ellipse cx="19" cy="11" rx="6" ry="8" transform="rotate(42 19 11)" />
        <line x1="13.5" y1="16.5" x2="5" y2="25" />
        <line x1="16" y1="8" x2="22" y2="14" />
        <path d="M23 23l4 4" />
        <circle cx="22" cy="22" r="2" />
      </svg>
    ),
  },
  {
    id: 'kho-kho',
    label: 'Kho-Kho',
    renderIcon: () => (
      <svg {...iconProps}>
        <line x1="6" y1="6" x2="6" y2="26" />
        <line x1="26" y1="6" x2="26" y2="26" />
        <line x1="6" y1="16" x2="26" y2="16" strokeDasharray="3 3" />
        <circle cx="13" cy="11" r="2.5" />
        <circle cx="19" cy="21" r="2.5" />
      </svg>
    ),
  },
  {
    id: 'relay-baton',
    label: 'Relay Baton',
    renderIcon: () => (
      <svg {...iconProps}>
        <rect x="6" y="13" width="20" height="6" rx="3" transform="rotate(-24 16 16)" />
        <line x1="5" y1="26" x2="14" y2="26" />
        <line x1="18" y1="6" x2="27" y2="6" />
      </svg>
    ),
  },
  {
    id: 'shot-put',
    label: 'Shot Put',
    renderIcon: () => (
      <svg {...iconProps}>
        <circle cx="14" cy="14" r="7" />
        <path d="M8 25c2.5-2.2 5.2-3 8-3 2.8 0 5.5.8 8 3" />
        <path d="M23 7l4 4" />
        <path d="M22 12l3 3" />
      </svg>
    ),
  },
  {
    id: 'javelin',
    label: 'Javelin',
    renderIcon: () => (
      <svg {...iconProps}>
        <line x1="4" y1="27" x2="27" y2="4" />
        <polyline points="20,4 27,4 27,11" />
        <line x1="12" y1="19" x2="16" y2="15" strokeWidth={3.2} />
        <path d="M6 16c2-3 5-5 8-6" />
      </svg>
    ),
  },
  {
    id: 'high-jump',
    label: 'High Jump',
    renderIcon: () => (
      <svg {...iconProps}>
        <line x1="6" y1="27" x2="6" y2="11" />
        <line x1="26" y1="27" x2="26" y2="11" />
        <line x1="4" y1="12" x2="28" y2="12" />
        <path d="M10 18c2-9 10-9 12 0" />
        <circle cx="16" cy="7" r="2" />
      </svg>
    ),
  },
  {
    id: 'penalty-shootout',
    label: 'Penalty Shootout',
    renderIcon: () => (
      <svg {...iconProps}>
        <polyline points="4,22 4,7 28,7 28,22" />
        <line x1="4" y1="13" x2="28" y2="13" strokeOpacity="0.45" />
        <circle cx="16" cy="23" r="3.5" />
        <line x1="16" y1="19" x2="19" y2="11" strokeDasharray="2 3" />
      </svg>
    ),
  },
];
