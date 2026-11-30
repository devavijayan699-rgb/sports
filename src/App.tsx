import { useCallback, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { apiClient } from './services/apiClient';
import type {
  AthleteEntry,
  AuthSessionUser,
  House,
  HouseId,
  PublicBootstrapPayload,
  SportEvent,
} from './domain/types';
import { LayoutHeader, type NavTab } from './components/LayoutHeader';
import { ArcRingMotif } from './components/SportLineIcons';
import { MEGA_MENU_GROUPS } from './domain/navigationMenu';
import { formatVerifiedUpdate } from './domain/liveCoverage';
import { EventDetailModal } from './components/EventDetailModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { TeamDetailModal } from './components/TeamDetailModal';
import { AthleteDetailModal } from './components/AthleteDetailModal';
import { HomeView } from './views/HomeView';
import { EventsFixturesView } from './views/EventsFixturesView';
import { StandingsView } from './views/StandingsView';
import { ScheduleVenuesView } from './views/ScheduleVenuesView';
import { LiveView } from './views/LiveView';
import { UpdatesGuideView } from './views/UpdatesGuideView';
import { StaffPortalView } from './views/StaffPortalView';
import { HealthView } from './views/HealthView';
import { NotFoundView } from './views/NotFoundView';

export type PortalRouteScope = 'staff' | 'admin' | 'organiser' | 'judge' | 'login';

interface ResolvedRoute {
  tab: NavTab;
  portalScope: PortalRouteScope;
  subTab?: string;
  breadcrumbLabel: string;
  rawPath: string;
}

function resolveRouteFromPath(pathname: string): ResolvedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/overview' || clean === '/home') {
    return { tab: 'overview', portalScope: 'staff', breadcrumbLabel: 'Home', rawPath: clean };
  }
  if (clean === '/health') {
    return { tab: 'health', portalScope: 'staff', breadcrumbLabel: 'System Health', rawPath: clean };
  }
  if (clean === '/events' || clean.startsWith('/events/')) {
    return { tab: 'events', portalScope: 'staff', subTab: 'directory', breadcrumbLabel: 'Sports & Events', rawPath: clean };
  }
  if (clean === '/teams' || clean.startsWith('/teams/')) {
    return { tab: 'events', portalScope: 'staff', subTab: 'teams', breadcrumbLabel: 'Houses & Teams', rawPath: clean };
  }
  if (clean === '/brackets' || clean.startsWith('/brackets/')) {
    return { tab: 'events', portalScope: 'staff', subTab: 'brackets', breadcrumbLabel: 'Knockout Brackets', rawPath: clean };
  }
  if (clean === '/athletes' || clean.startsWith('/athletes/')) {
    return { tab: 'events', portalScope: 'staff', subTab: 'athletes', breadcrumbLabel: 'Athletes & Entries', rawPath: clean };
  }
  if (clean === '/standings') {
    return { tab: 'standings', portalScope: 'staff', subTab: 'points', breadcrumbLabel: 'Standings & Points', rawPath: clean };
  }
  if (clean === '/medals') {
    return { tab: 'standings', portalScope: 'staff', subTab: 'medals', breadcrumbLabel: 'Medal Table', rawPath: clean };
  }
  if (clean === '/results') {
    return { tab: 'standings', portalScope: 'staff', subTab: 'results', breadcrumbLabel: 'Official Results', rawPath: clean };
  }
  if (clean === '/records') {
    return { tab: 'standings', portalScope: 'staff', subTab: 'records', breadcrumbLabel: 'Verified Records', rawPath: clean };
  }
  if (clean === '/schedule') {
    return { tab: 'schedule', portalScope: 'staff', subTab: 'programme', breadcrumbLabel: 'Schedule & Timetable', rawPath: clean };
  }
  if (clean === '/planner' || clean === '/my-plan') {
    return { tab: 'schedule', portalScope: 'staff', subTab: 'planner', breadcrumbLabel: 'My Personal Plan', rawPath: clean };
  }
  if (clean === '/venues') {
    return { tab: 'schedule', portalScope: 'staff', subTab: 'venues', breadcrumbLabel: 'Venues & Visitor Guide', rawPath: clean };
  }
  if (clean === '/live') {
    return { tab: 'live', portalScope: 'staff', breadcrumbLabel: 'Live Scoreboard', rawPath: clean };
  }
  if (clean === '/updates' || clean === '/news' || clean === '/media') {
    return { tab: 'updates', portalScope: 'staff', subTab: 'announcements', breadcrumbLabel: 'News, Notices & Media', rawPath: clean };
  }
  if (clean === '/games' || clean === '/ceremonies') {
    return { tab: 'updates', portalScope: 'staff', subTab: 'ceremonies', breadcrumbLabel: 'The Games & Ceremonies', rawPath: clean };
  }
  if (clean === '/community' || clean === '/archive') {
    return { tab: 'updates', portalScope: 'staff', subTab: 'community', breadcrumbLabel: 'Community & Archive', rawPath: clean };
  }
  if (clean === '/help' || clean === '/contact') {
    return { tab: 'updates', portalScope: 'staff', subTab: 'guide', breadcrumbLabel: 'Help, Contact & Kit Feed', rawPath: clean };
  }
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return { tab: 'staff', portalScope: 'admin', breadcrumbLabel: 'Admin Dashboard', rawPath: clean };
  }
  if (clean === '/organiser' || clean.startsWith('/organiser/')) {
    return { tab: 'staff', portalScope: 'organiser', breadcrumbLabel: 'Organiser Workspace', rawPath: clean };
  }
  if (clean === '/judge' || clean.startsWith('/judge/')) {
    return { tab: 'staff', portalScope: 'judge', breadcrumbLabel: 'Judge Desk', rawPath: clean };
  }
  if (clean === '/login') {
    return { tab: 'staff', portalScope: 'login', breadcrumbLabel: 'Staff Sign-In', rawPath: clean };
  }
  if (clean === '/staff') {
    return { tab: 'staff', portalScope: 'staff', breadcrumbLabel: 'Staff Portal', rawPath: clean };
  }
  return { tab: 'notfound', portalScope: 'staff', breadcrumbLabel: 'Page Not Found', rawPath: clean };
}

function tabToPath(tab: NavTab, role?: AuthSessionUser['role'] | null): string {
  switch (tab) {
    case 'overview':
      return '/';
    case 'events':
      return '/events';
    case 'standings':
      return '/standings';
    case 'schedule':
      return '/schedule';
    case 'live':
      return '/live';
    case 'updates':
      return '/updates';
    case 'health':
      return '/health';
    case 'staff':
      return role ? `/${role}` : '/login';
    case 'notfound':
      return '/';
  }
}

export default function App() {
  const initialRoute = resolveRouteFromPath(window.location.pathname);

  const [activeTab, setActiveTab] = useState<NavTab>(initialRoute.tab);
  const [portalScope, setPortalScope] = useState<PortalRouteScope>(
    initialRoute.portalScope,
  );
  const [activeSubTab, setActiveSubTab] = useState<string | undefined>(
    initialRoute.subTab,
  );
  const [breadcrumbLabel, setBreadcrumbLabel] = useState<string>(
    initialRoute.breadcrumbLabel,
  );
  const [rawPath, setRawPath] = useState<string>(initialRoute.rawPath);

  const [redirectNotice, setRedirectNotice] = useState<string | null>(() => {
    if (
      initialRoute.tab === 'staff' &&
      initialRoute.portalScope !== 'login'
    ) {
      window.history.replaceState(null, '', '/login');
      return `Sign in required to access ${initialRoute.rawPath}.`;
    }
    return null;
  });

  const [publicData, setPublicData] = useState<PublicBootstrapPayload | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Interactive modals
  const [selectedEvent, setSelectedEvent] = useState<SportEvent | null>(null);
  const [selectedHouse, setSelectedHouse] = useState<House | null>(null);
  const [selectedAthlete, setSelectedAthlete] = useState<AthleteEntry | null>(
    null,
  );
  const [searchOpen, setSearchOpen] = useState(false);

  // Public login-free Personal Planner bookmarks (events & houses; no credentials stored here)
  const [followedEventIds, setFollowedEventIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('invictus_planner_events');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((x): x is string => typeof x === 'string');
        }
      }
    } catch {
      // Ignore storage access restrictions
    }
    return [];
  });

  const [followedHouseIds, setFollowedHouseIds] = useState<HouseId[]>(() => {
    try {
      const saved = window.localStorage.getItem('invictus_planner_houses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (x): x is HouseId =>
              x === 'group-a' ||
              x === 'group-b' ||
              x === 'group-c' ||
              x === 'group-d',
          );
        }
      }
    } catch {
      // Ignore storage access restrictions
    }
    return [];
  });

  // Staff Bearer session held strictly in React memory (never persisted in storage)
  const [staffToken, setStaffToken] = useState<string | null>(null);
  const [staffUser, setStaffUser] = useState<AuthSessionUser | null>(null);

  const fetchPublicData = useCallback(async () => {
    try {
      const payload = await apiClient.fetchPublicBootstrap();
      setPublicData(payload);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load championship data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPublicData();
  }, [fetchPublicData]);

  // Global keyboard shortcut: Cmd/Ctrl + K opens Global Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Synchronise browser Back/Forward navigation and prevent post-sign-out private page access (T11)
  useEffect(() => {
    const onPopState = () => {
      const resolved = resolveRouteFromPath(window.location.pathname);
      if (
        resolved.tab === 'staff' &&
        resolved.portalScope !== 'login' &&
        !staffToken
      ) {
        window.history.replaceState(null, '', '/login');
        setActiveTab('staff');
        setPortalScope('login');
        setBreadcrumbLabel('Staff Sign-In');
        setRawPath('/login');
        setRedirectNotice(`Sign in required to access ${resolved.rawPath}.`);
        return;
      }
      setActiveTab(resolved.tab);
      setPortalScope(resolved.portalScope);
      setActiveSubTab(resolved.subTab);
      setBreadcrumbLabel(resolved.breadcrumbLabel);
      setRawPath(resolved.rawPath);
      if (resolved.tab !== 'staff') {
        setRedirectNotice(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [staffToken]);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  const handleToggleFollow = (eventId: string) => {
    setFollowedEventIds((prev) => {
      const next = prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId];
      try {
        window.localStorage.setItem(
          'invictus_planner_events',
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleToggleFollowHouse = (houseId: HouseId) => {
    setFollowedHouseIds((prev) => {
      const next = prev.includes(houseId)
        ? prev.filter((id) => id !== houseId)
        : [...prev, houseId];
      try {
        window.localStorage.setItem(
          'invictus_planner_houses',
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleNavigate = (tab: NavTab, customPath?: string) => {
    const nextPath = customPath ?? tabToPath(tab, staffUser?.role ?? null);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    const resolved = resolveRouteFromPath(nextPath);
    setActiveTab(resolved.tab === 'notfound' ? tab : resolved.tab);
    setPortalScope(
      tab === 'staff' ? (staffUser?.role ?? 'login') : resolved.portalScope,
    );
    setActiveSubTab(resolved.subTab);
    setBreadcrumbLabel(resolved.breadcrumbLabel);
    setRawPath(nextPath);
    if (tab !== 'staff') {
      setRedirectNotice(null);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const kalpettaVenue = publicData?.venues.find((v) =>
    v.id.includes('kalpetta'),
  );
  const footerUpdated = publicData
    ? formatVerifiedUpdate(
        publicData.settings.dataFreshnessAt,
        publicData.settings.timeZone || 'Asia/Kolkata',
      )
    : 'To be announced';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#14101F]">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 no-print">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <LayoutHeader
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onOpenSearch={() => setSearchOpen(true)}
        staffUser={staffUser}
      />

      {/* Breadcrumb / Current Location Bar on non-Home pages */}
      {activeTab !== 'overview' && (
        <nav
          aria-label="Breadcrumb"
          className="bg-[#F4F0FA] no-print"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center gap-1.5 text-xs text-[#4A4458]">
            <button
              type="button"
              onClick={() => handleNavigate('overview', '/')}
              className="min-h-[44px] inline-flex items-center font-medium hover:text-[#553C9A] hover:underline underline-offset-4 cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#553C9A]" aria-hidden="true" />
            <span className="font-semibold text-[#14101F]" aria-current="page">
              {breadcrumbLabel}
            </span>
          </div>
        </nav>
      )}

      <main id="main-content" className="flex-1" tabIndex={-1}>
        {activeTab === 'health' ? (
          <HealthView onNavigate={handleNavigate} />
        ) : activeTab === 'notfound' ? (
          <NotFoundView requestedPath={rawPath} onNavigate={handleNavigate} />
        ) : loading && !publicData ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
            <div className="h-10 w-72 bg-[#F4F0FA]" />
            <div className="h-40 w-full bg-[#F4F0FA]" />
          </div>
        ) : loadError && !publicData ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <h1 className="font-display text-3xl font-extrabold text-[#14101F]">
              Unable to Load Invictus 2.0 Portal
            </h1>
            <p className="text-sm text-[#4A4458]">{loadError}</p>
            <button
              type="button"
              onClick={() => void fetchPublicData()}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : publicData ? (
          <>
            {activeTab === 'overview' && (
              <HomeView
                data={publicData}
                onNavigate={handleNavigate}
                onSelectEvent={setSelectedEvent}
                onSelectHouse={setSelectedHouse}
              />
            )}

            {activeTab === 'events' && (
              <EventsFixturesView
                data={publicData}
                initialSubTab={
                  activeSubTab === 'brackets' ||
                  activeSubTab === 'athletes' ||
                  activeSubTab === 'teams'
                    ? activeSubTab
                    : 'directory'
                }
                followedEventIds={followedEventIds}
                followedHouseIds={followedHouseIds}
                onToggleFollow={handleToggleFollow}
                onToggleFollowHouse={handleToggleFollowHouse}
                onSelectEvent={setSelectedEvent}
                onSelectHouse={setSelectedHouse}
                onSelectAthlete={setSelectedAthlete}
              />
            )}

            {activeTab === 'standings' && (
              <StandingsView
                data={publicData}
                initialSubTab={
                  activeSubTab === 'medals' ||
                  activeSubTab === 'results' ||
                  activeSubTab === 'records' ||
                  activeSubTab === 'rules'
                    ? activeSubTab
                    : 'points'
                }
              />
            )}

            {activeTab === 'schedule' && (
              <ScheduleVenuesView
                data={publicData}
                initialSubTab={
                  activeSubTab === 'planner' || activeSubTab === 'venues'
                    ? activeSubTab
                    : 'programme'
                }
                followedEventIds={followedEventIds}
                followedHouseIds={followedHouseIds}
                onToggleFollow={handleToggleFollow}
                onToggleFollowHouse={handleToggleFollowHouse}
                onSelectEvent={setSelectedEvent}
              />
            )}

            {activeTab === 'live' && (
              <LiveView
                data={publicData}
                onRefresh={fetchPublicData}
                onSelectEvent={setSelectedEvent}
              />
            )}

            {activeTab === 'updates' && (
              <UpdatesGuideView
                data={publicData}
                initialSubTab={
                  activeSubTab === 'ceremonies' ||
                  activeSubTab === 'community' ||
                  activeSubTab === 'guide'
                    ? activeSubTab
                    : 'announcements'
                }
              />
            )}

            {activeTab === 'staff' && (
              <StaffPortalView
                token={staffToken}
                staffUser={staffUser}
                houses={publicData.houses}
                portalScope={portalScope}
                redirectNotice={redirectNotice}
                onSwitchScope={(scope) => {
                  setPortalScope(scope);
                  const target = scope === 'login' ? '/login' : `/${scope}`;
                  window.history.replaceState(null, '', target);
                }}
                onSignedIn={(tok, usr) => {
                  setStaffToken(tok);
                  setStaffUser(usr);
                  setRedirectNotice(null);
                  setPortalScope(usr.role);
                  window.history.replaceState(null, '', `/${usr.role}`);
                }}
                onSignOut={() => {
                  setStaffToken(null);
                  setStaffUser(null);
                  setPortalScope('login');
                  setRedirectNotice('You have signed out. Sign in to access staff workspaces.');
                  window.history.replaceState(null, '', '/login');
                }}
                onPublicDataChanged={fetchPublicData}
              />
            )}

            <EventDetailModal
              event={selectedEvent}
              venues={publicData.venues}
              houses={publicData.houses}
              entries={publicData.entries}
              fixtures={publicData.fixtures}
              publishedResults={publicData.publishedResults}
              scoringConfig={publicData.scoringConfig}
              isFollowed={
                selectedEvent
                  ? followedEventIds.includes(selectedEvent.event_id)
                  : false
              }
              onToggleFollow={handleToggleFollow}
              onSelectAthlete={setSelectedAthlete}
              onClose={() => setSelectedEvent(null)}
            />

            <TeamDetailModal
              house={selectedHouse}
              data={publicData}
              isFollowed={
                selectedHouse
                  ? followedHouseIds.includes(selectedHouse.id)
                  : false
              }
              onToggleFollowHouse={handleToggleFollowHouse}
              onSelectEvent={setSelectedEvent}
              onSelectAthlete={setSelectedAthlete}
              onClose={() => setSelectedHouse(null)}
            />

            <AthleteDetailModal
              athlete={selectedAthlete}
              data={publicData}
              onSelectEvent={setSelectedEvent}
              onClose={() => setSelectedAthlete(null)}
            />

            <GlobalSearchModal
              open={searchOpen}
              data={publicData}
              onClose={() => setSearchOpen(false)}
              onNavigate={handleNavigate}
              onSelectEvent={setSelectedEvent}
              onSelectHouse={setSelectedHouse}
              onSelectAthlete={setSelectedAthlete}
            />
          </>
        ) : null}
      </main>

      <footer className="on-dark bg-[#553C9A] text-[#FFFFFF] no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-4 space-y-5">
              <div className="flex items-center gap-3">
                <div className="p-2 shrink-0">
                  <img
                    src="/assets/aistudio/image_5e15a339.png"
                    alt="Digital Bridge International Skill Park logo"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 object-contain"
                  />
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
                    INVICTUS 2.0
                  </p>
                  <ArcRingMotif dark />
                </div>
              </div>

              <p className="text-sm text-[#F4F0FA] leading-relaxed max-w-sm">
                Sports Day 2026 official portal for PATRIOT, EMIZANO, ROZARIO,
                and CATALONIA across 25 confirmed events.
              </p>

              <div className="pt-2 space-y-1.5 text-xs text-[#F4F0FA]">
                <p className="font-semibold text-[#FFFFFF]">
                  {kalpettaVenue?.name ??
                    'M. K. Jinachandran Memorial District Stadium, Kalpetta'}
                </p>
                <p className="text-[#F4F0FA]/90">
                  {kalpettaVenue?.addressForDirections ??
                    'Kalpetta, Wayanad, Kerala 673121'}
                </p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    kalpettaVenue?.addressForDirections ??
                      'M. K. Jinachandran Memorial District Stadium, Kalpetta, Wayanad, Kerala',
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center text-xs font-bold text-[#FCB632] underline underline-offset-4 hover:text-[#FFFFFF]"
                >
                  Open in Maps
                </a>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
              {MEGA_MENU_GROUPS.map((group) => (
                <div key={group.id} className="space-y-3">
                  <p className="text-xs font-medium lowercase text-[#F4F0FA] pb-1">
                    {group.title}
                  </p>
                  <ul className="space-y-0.5">
                    {group.links.map((item) => (
                      <li key={item.path}>
                        <button
                          type="button"
                          onClick={() => handleNavigate(item.tab, item.path)}
                          className="min-h-[44px] w-full text-left inline-flex items-center text-sm text-[#F4F0FA] hover:text-[#FFFFFF] hover:underline underline-offset-4 cursor-pointer"
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-8 bg-[#483285] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#F4F0FA]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-mono tabular-nums font-semibold text-[#FFFFFF]">
                Data version v{publicData?.settings.version ?? '1.0.0'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Last updated {footerUpdated}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {publicData?.scoringConfig.status === 'TBA'
                  ? 'Points: To be announced'
                  : publicData?.scoringConfig.status === 'DEMO'
                    ? 'DEMO Scoring Scheme Active'
                    : 'Confirmed Scoring Scheme v2.0'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => handleNavigate('schedule', '/planner')}
                className="min-h-[44px] inline-flex items-center text-[#FFFFFF] hover:text-[#FCB632] hover:underline underline-offset-4 cursor-pointer"
              >
                My Personal Plan (.ics)
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('health', '/health')}
                className="min-h-[44px] inline-flex items-center text-[#F4F0FA] hover:text-[#FFFFFF] hover:underline underline-offset-4 cursor-pointer"
              >
                System Health
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
