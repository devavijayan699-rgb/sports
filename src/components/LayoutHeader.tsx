import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { MEGA_MENU_GROUPS, type NavTab } from '../domain/navigationMenu';
import type { AuthSessionUser } from '../domain/types';

export type { NavTab };

interface LayoutHeaderProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab, path?: string) => void;
  onOpenSearch: () => void;
  staffUser: AuthSessionUser | null;
}

const QUICK_LINKS: Array<{ id: NavTab; label: string; path: string }> = [
  { id: 'overview', label: 'Home', path: '/' },
  { id: 'events', label: 'Events', path: '/events' },
  { id: 'standings', label: 'Results', path: '/standings' },
  { id: 'live', label: 'Live', path: '/live' },
];

export function LayoutHeader({
  activeTab,
  onNavigate,
  onOpenSearch,
  staffUser,
}: LayoutHeaderProps) {
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const firstMegaLinkRef = useRef<HTMLButtonElement>(null);

  const handleSelect = (tab: NavTab, path?: string) => {
    setMegaOpen(false);
    setMobileOpen(false);
    onNavigate(tab, path);
  };

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (
        megaOpen &&
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setMegaOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (megaOpen) {
          setMegaOpen(false);
          menuToggleRef.current?.focus();
        } else if (mobileOpen) {
          setMobileOpen(false);
          mobileToggleRef.current?.focus();
        }
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [megaOpen, mobileOpen]);

  useEffect(() => {
    if (megaOpen) {
      const id = window.requestAnimationFrame(() => {
        firstMegaLinkRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(id);
    }
    return undefined;
  }, [megaOpen]);

  const handleMegaKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-mega-link]'),
    );
    if (items.length === 0) return;

    const currentIndex = items.findIndex(
      (el) => el === document.activeElement,
    );
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  return (
    <header
      ref={headerRef}
      className="on-dark sticky top-0 z-40 bg-[#553C9A] text-[#FFFFFF] no-print"
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 lg:gap-6">
        {/* Zone 1: Compact unaltered Campus Logo (with clear space) + Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="p-1.5 shrink-0">
            <img
              src="/assets/aistudio/image_5e15a339.png"
              alt="Digital Bridge International Skill Park logo"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain"
            />
          </div>
          <button
            type="button"
            onClick={() => handleSelect('overview', '/')}
            className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#FFFFFF] whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center cursor-pointer"
          >
            INVICTUS 2.0
          </button>
        </div>

        {/* Zone 2: Minimal navigation + Full-width 4-group Mega Menu button */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-3 lg:gap-6"
        >
          {QUICK_LINKS.map((link) => {
            const active = activeTab === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id, link.path)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[44px] inline-flex items-center text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'text-[#FFFFFF] border-[#FCB632]'
                    : 'text-[#F4F0FA] border-transparent hover:text-[#FFFFFF] hover:border-[#814EAD]'
                }`}
              >
                {link.label}
              </button>
            );
          })}

          <button
            ref={menuToggleRef}
            type="button"
            onClick={() => setMegaOpen((prev) => !prev)}
            aria-expanded={megaOpen}
            aria-controls="editorial-mega-menu"
            className={`min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0 px-3 transition-colors duration-150 cursor-pointer ${
              megaOpen
                ? 'bg-[#FFFFFF] text-[#553C9A]'
                : 'bg-[#814EAD]/35 text-[#FFFFFF] hover:bg-[#814EAD]'
            }`}
          >
            <span>Menu</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                megaOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </nav>

        {/* Zone 3: Global Search, Quiet Staff Link, Amber Schedule CTA, Mobile Toggle */}
        <div className="flex items-center gap-2 lg:gap-3.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMegaOpen(false);
              onOpenSearch();
            }}
            data-testid="global-search-trigger"
            aria-label="Search portal (events, houses, athletes, venues, notices)"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 lg:px-3 text-xs sm:text-sm font-medium bg-[#814EAD]/35 text-[#FFFFFF] hover:bg-[#814EAD] transition-colors duration-150 cursor-pointer whitespace-nowrap"
          >
            <Search className="w-4 h-4 text-[#F4F0FA]" aria-hidden="true" />
            <span className="hidden xl:inline">Search</span>
            <kbd className="hidden xl:inline font-mono text-[10px] text-[#F4F0FA] bg-[#553C9A] px-1.5 py-0.5">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('schedule', '/schedule')}
            className="hidden sm:inline-flex min-h-[44px] items-center px-3.5 lg:px-4 text-xs sm:text-sm font-bold bg-[#FCB632] text-[#14101F] hover:bg-[#FFD06B] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            Schedule
          </button>

          <button
            type="button"
            onClick={() => handleSelect('staff')}
            className={`hidden md:inline-flex min-h-[44px] items-center text-xs whitespace-nowrap shrink-0 underline-offset-4 transition-colors duration-150 cursor-pointer ${
              activeTab === 'staff'
                ? 'font-semibold text-[#FFFFFF] underline'
                : 'font-medium text-[#F4F0FA] hover:text-[#FFFFFF] hover:underline'
            }`}
          >
            {staffUser
              ? `${staffUser.role[0].toUpperCase()}${staffUser.role.slice(1)} Desk`
              : 'Staff Portal'}
          </button>

          <button
            ref={mobileToggleRef}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] bg-[#814EAD]/35 text-[#FFFFFF] hover:bg-[#814EAD] transition-colors duration-150 cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Full-width 4-Group Editorial Mega Menu */}
      {megaOpen && (
        <div
          id="editorial-mega-menu"
          role="region"
          aria-label="Full site sections menu"
          onKeyDown={handleMegaKeyDown}
          className="hidden md:block bg-[#FFFFFF] text-[#14101F] shadow-lg transition-all duration-200 editorial-fade-up"
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-4 gap-8">
              {MEGA_MENU_GROUPS.map((group, groupIdx) => (
                <div key={group.id} className="space-y-3">
                  <p className="text-xs font-medium lowercase text-[#553C9A] pb-1">
                    {group.title}
                  </p>
                  <ul className="space-y-1">
                    {group.links.map((item, itemIdx) => (
                      <li key={item.path}>
                        <button
                          ref={
                            groupIdx === 0 && itemIdx === 0
                              ? firstMegaLinkRef
                              : undefined
                          }
                          type="button"
                          data-mega-link
                          onClick={() => handleSelect(item.tab, item.path)}
                          className="group w-full text-left py-2 px-1.5 -mx-1.5 min-h-[44px] flex flex-col justify-center hover:bg-[#F4F0FA] focus-visible:bg-[#F4F0FA] transition-colors duration-150 cursor-pointer"
                        >
                          <span className="text-sm font-semibold text-[#14101F] group-hover:text-[#553C9A] group-hover:underline underline-offset-4">
                            {item.label}
                          </span>
                          <span className="text-xs text-[#4A4458] mt-0.5 leading-snug">
                            {item.preview}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-5 bg-[#F4F0FA] px-4 py-2 flex items-center justify-between text-xs text-[#4A4458]">
              <span>
                Use Tab or Arrow keys to navigate sections. Press Escape to close.
              </span>
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  data-mega-link
                  onClick={() => handleSelect('schedule', '/planner')}
                  className="font-semibold text-[#553C9A] hover:underline underline-offset-4 min-h-[44px] inline-flex items-center cursor-pointer"
                >
                  My Personal Plan (.ics)
                </button>
                <button
                  type="button"
                  data-mega-link
                  onClick={() => handleSelect('health', '/health')}
                  className="font-medium text-[#4A4458] hover:text-[#14101F] hover:underline underline-offset-4 min-h-[44px] inline-flex items-center cursor-pointer"
                >
                  System Health
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Keyboard-Usable Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-navigation-drawer"
          aria-label="Mobile navigation"
          className="md:hidden bg-[#FFFFFF] text-[#14101F] px-4 py-5 max-h-[78vh] overflow-y-auto space-y-6 shadow-lg editorial-fade-up"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenSearch();
              }}
              className="flex-1 min-h-[44px] flex items-center gap-2 px-3 text-sm font-medium bg-[#F4F0FA] text-[#14101F] cursor-pointer"
            >
              <Search className="w-4 h-4 text-[#553C9A]" aria-hidden="true" />
              Search portal…
            </button>
            <button
              type="button"
              onClick={() => handleSelect('schedule', '/schedule')}
              className="min-h-[44px] px-3.5 text-xs font-bold bg-[#FCB632] text-[#14101F] cursor-pointer"
            >
              Schedule
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {MEGA_MENU_GROUPS.map((group) => (
              <div key={group.id} className="space-y-2">
                <p className="text-xs font-medium lowercase text-[#553C9A] pb-1">
                  {group.title}
                </p>
                <div className="space-y-1">
                  {group.links.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => handleSelect(item.tab, item.path)}
                      className="w-full text-left py-2.5 px-2 min-h-[44px] flex flex-col justify-center hover:bg-[#F4F0FA] cursor-pointer"
                    >
                      <span className="text-sm font-semibold text-[#14101F]">
                        {item.label}
                      </span>
                      <span className="text-xs text-[#4A4458]">
                        {item.preview}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div className="pt-3 bg-[#F4F0FA] px-3 py-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleSelect('schedule', '/planner')}
                className="min-h-[44px] text-sm font-semibold text-[#553C9A] underline underline-offset-4 cursor-pointer"
              >
                My Personal Plan (.ics)
              </button>
              <button
                type="button"
                onClick={() => handleSelect('staff')}
                className="min-h-[44px] text-xs font-semibold text-[#14101F] underline underline-offset-4 cursor-pointer"
              >
                {staffUser ? `${staffUser.role} Desk` : 'Staff Portal'}
              </button>
              <button
                type="button"
                onClick={() => handleSelect('health', '/health')}
                className="min-h-[44px] text-xs font-medium text-[#4A4458] underline underline-offset-4 cursor-pointer"
              >
                System Health
              </button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
