import { ArrowLeft, Calendar, Home, Radio, Trophy } from 'lucide-react';
import type { NavTab } from '../components/LayoutHeader';

interface NotFoundViewProps {
  requestedPath: string;
  onNavigate: (tab: NavTab, path?: string) => void;
}

export function NotFoundView({ requestedPath, onNavigate }: NotFoundViewProps) {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-24 text-center space-y-6">
      <p className="text-xs font-medium lowercase text-[#553C9A]">
        404 · Page Not Found
      </p>
      <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14101F]">
        We couldn&rsquo;t find that page
      </h1>
      <p className="text-sm sm:text-base text-[#4A4458] leading-relaxed">
        The address <span className="font-mono font-semibold text-[#14101F]">{requestedPath}</span>{' '}
        does not match an active Invictus 2.0 section. Use the links below to jump
        directly back to official championship coverage.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('overview', '/')}
          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#553C9A] text-[#FFFFFF] hover:bg-[#814EAD] cursor-pointer"
        >
          <Home className="w-4 h-4" />
          Back to Home
        </button>
        <button
          type="button"
          onClick={() => onNavigate('events', '/events')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Events &amp; Teams
        </button>
        <button
          type="button"
          onClick={() => onNavigate('schedule', '/schedule')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
          Schedule &amp; Venues
        </button>
        <button
          type="button"
          onClick={() => onNavigate('standings', '/standings')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] cursor-pointer"
        >
          <Trophy className="w-4 h-4" />
          Standings
        </button>
        <button
          type="button"
          onClick={() => onNavigate('live', '/live')}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#F4F0FA] text-[#14101F] hover:bg-[#E4DEF0] cursor-pointer"
        >
          <Radio className="w-4 h-4" />
          Live Scoreboard
        </button>
      </div>
    </div>
  );
}
