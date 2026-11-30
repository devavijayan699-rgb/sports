export type NavTab =
  | 'overview'
  | 'events'
  | 'standings'
  | 'schedule'
  | 'live'
  | 'updates'
  | 'staff'
  | 'health'
  | 'notfound';

export interface MegaMenuLink {
  label: string;
  preview: string;
  tab: NavTab;
  path: string;
}

export interface MegaMenuGroup {
  id: string;
  title: string;
  links: MegaMenuLink[];
}

export const MEGA_MENU_GROUPS: MegaMenuGroup[] = [
  {
    id: 'the-games',
    title: 'The Games',
    links: [
      {
        label: 'Home',
        preview: 'Main championship overview, countdown & notices',
        tab: 'overview',
        path: '/',
      },
      {
        label: 'The Games',
        preview: 'Official 2026 edition overview, emblem & identity',
        tab: 'updates',
        path: '/games',
      },
      {
        label: 'Ceremonies',
        preview: '9 Dec Closing at Kalpetta; opening times TBA',
        tab: 'updates',
        path: '/ceremonies',
      },
      {
        label: 'Archive',
        preview: 'Past-edition records & verified historical media',
        tab: 'updates',
        path: '/archive',
      },
    ],
  },
  {
    id: 'compete',
    title: 'Compete',
    links: [
      {
        label: 'Sports & Events',
        preview: 'All 25 Athletics, Team Sports & Badminton events',
        tab: 'events',
        path: '/events',
      },
      {
        label: 'Teams',
        preview: 'PATRIOT, EMIZANO, ROZARIO & CATALONIA profiles',
        tab: 'events',
        path: '/teams',
      },
      {
        label: 'Athletes',
        preview: 'Competitor directory, rosters & verified stats',
        tab: 'events',
        path: '/athletes',
      },
      {
        label: 'Brackets',
        preview: 'Football & Cricket knockout semifinal draws',
        tab: 'events',
        path: '/brackets',
      },
    ],
  },
  {
    id: 'results',
    title: 'Results',
    links: [
      {
        label: 'Schedule',
        preview: '3-day timetable, postponed flags & .ics export',
        tab: 'schedule',
        path: '/schedule',
      },
      {
        label: 'Live',
        preview: 'Active fixtures, provisional scores & big-screen mode',
        tab: 'live',
        path: '/live',
      },
      {
        label: 'Medal Table & Points',
        preview: 'House points breakdown & gold-silver-bronze tally',
        tab: 'standings',
        path: '/medals',
      },
      {
        label: 'Results & Records',
        preview: 'Approved results, printable sheets & verified marks',
        tab: 'standings',
        path: '/results',
      },
    ],
  },
  {
    id: 'visit-help',
    title: 'Visit & Help',
    links: [
      {
        label: 'Venues & Visitor Guide',
        preview: 'Kalpetta Stadium directions & verified facility status',
        tab: 'schedule',
        path: '/venues',
      },
      {
        label: 'News & Media',
        preview: 'Official notices, announcements & consented galleries',
        tab: 'updates',
        path: '/updates',
      },
      {
        label: 'Community',
        preview: 'Moderated house messages & info correction reports',
        tab: 'updates',
        path: '/community',
      },
      {
        label: 'Help & Contact',
        preview: 'FAQs, My Personal Plan, Kit feed & System Health',
        tab: 'updates',
        path: '/help',
      },
    ],
  },
];
