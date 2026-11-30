import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Radio } from 'lucide-react';
import {
  computeCalendarDaysUntil,
  computeCountdownState,
  padCountdownUnit,
  resolveEventTimeWindow,
} from '../domain/countdownUtils';
import {
  formatVerifiedUpdate,
  isLiveBannerActive,
} from '../domain/liveCoverage';
import { TBA_LABEL } from '../domain/officialValues';
import type { EditionSettings, ScheduleDay } from '../domain/types';

interface CountdownTimerCardProps {
  settings: EditionSettings;
  schedule: ScheduleDay[];
}

export function CountdownTimerCard({
  settings,
  schedule,
}: CountdownTimerCardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const eventWindow = resolveEventTimeWindow(settings, schedule);

  useEffect(() => {
    setNowMs(Date.now());
    const intervalMs = eventWindow.hasOfficialStartTime ? 1000 : 60_000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    eventWindow.startAtMs,
    eventWindow.endAtMs,
    eventWindow.hasOfficialStartTime,
  ]);

  const countdown = computeCountdownState(
    nowMs,
    eventWindow.startAtMs,
    eventWindow.endAtMs,
  );
  const timeZone = settings.timeZone || 'Asia/Kolkata';
  const day1 = schedule[0];
  const hasOfficialStartTime = eventWindow.hasOfficialStartTime;
  const calendarDaysRemaining = computeCalendarDaysUntil(
    nowMs,
    eventWindow.startDateIso,
    timeZone,
  );
  const isFreshLive = isLiveBannerActive(settings.dataFreshnessAt, nowMs);
  const verifiedUpdateLabel = formatVerifiedUpdate(
    settings.dataFreshnessAt,
    timeZone,
  );

  const formattedStartDate = new Date(eventWindow.startAtMs).toLocaleDateString(
    'en-IN',
    {
      timeZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    },
  );

  const formattedEnd = new Date(eventWindow.endAtMs).toLocaleDateString('en-IN', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const showLiveBadge = countdown.phase === 'LIVE' && isFreshLive;

  return (
    <section
      aria-label="Event countdown timer"
      data-testid="homepage-countdown-card"
      className="bg-[#F4F0FA] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 bg-[#553C9A] text-[#FFFFFF] flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-medium lowercase text-[#4A4458]">
              {countdown.phase === 'UPCOMING'
                ? 'Official Event Countdown'
                : countdown.phase === 'LIVE'
                  ? 'Championship Status'
                  : 'Edition Status'}
            </p>
            <p className="text-xs font-mono text-[#4A4458]">
              {hasOfficialStartTime
                ? `Starts ${formattedStartDate} · ${day1?.startTime}`
                : `Opening Date: ${formattedStartDate} · Start time: ${TBA_LABEL}`}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase ${
            showLiveBadge
              ? 'bg-[#FCB632] text-[#14101F]'
              : countdown.phase === 'COMPLETED'
                ? 'bg-[#553C9A] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] text-[#553C9A]'
          }`}
        >
          {showLiveBadge && (
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {showLiveBadge
            ? 'LIVE'
            : countdown.phase === 'LIVE'
              ? 'IN WINDOW · AWAITING UPDATE'
              : countdown.phase === 'COMPLETED'
                ? 'COMPLETED'
                : 'UPCOMING'}
        </span>
      </div>

      {countdown.phase === 'UPCOMING' && !hasOfficialStartTime && (
        <div
          data-testid="countdown-days-only"
          className="bg-[#FFFFFF] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-baseline gap-3">
            <p className="font-display tabular-nums text-5xl sm:text-6xl font-extrabold text-[#553C9A] leading-none">
              {calendarDaysRemaining}
            </p>
            <div>
              <p className="text-sm font-semibold lowercase text-[#14101F]">
                {calendarDaysRemaining === 1 ? 'Day Remaining' : 'Days Remaining'}
              </p>
              <p className="text-xs text-[#4A4458] mt-0.5">
                Until Team Sports Day 1 ({formattedStartDate})
              </p>
            </div>
          </div>
          <div className="sm:text-right text-xs text-[#4A4458] pt-3 sm:pt-0 sm:pl-4">
            <p className="font-semibold text-[#14101F]">
              Start time: {TBA_LABEL}
            </p>
            <p className="mt-0.5">
              Hours &amp; minutes appear automatically once an official start time is confirmed.
            </p>
          </div>
        </div>
      )}

      {countdown.phase === 'UPCOMING' && hasOfficialStartTime && (
        <div
          aria-live="off"
          data-testid="countdown-full-clock"
          className="grid grid-cols-4 gap-2 sm:gap-3"
        >
          {(
            [
              { label: 'Days', value: padCountdownUnit(countdown.days), accent: false },
              { label: 'Hours', value: padCountdownUnit(countdown.hours), accent: false },
              { label: 'Minutes', value: padCountdownUnit(countdown.minutes), accent: false },
              { label: 'Seconds', value: padCountdownUnit(countdown.seconds), accent: true },
            ] as const
          ).map((unit) => (
            <div
              key={unit.label}
              className="bg-[#FFFFFF] py-3 px-2 text-center"
            >
              <p
                className={`font-display tabular-nums text-3xl sm:text-4xl font-extrabold leading-none ${
                  unit.accent ? 'text-[#553C9A]' : 'text-[#14101F]'
                }`}
              >
                {unit.value}
              </p>
              <p className="text-[11px] font-medium lowercase text-[#4A4458] mt-1.5">
                {unit.label}
              </p>
            </div>
          ))}
        </div>
      )}

      {countdown.phase === 'LIVE' && (
        <div className="bg-[#FFFFFF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 bg-[#553C9A] text-[#FCB632] flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-2xl font-extrabold text-[#14101F] leading-tight">
                {showLiveBadge
                  ? 'LIVE · Championship Ongoing'
                  : 'Championship Window Active'}
              </p>
              <p className="text-xs text-[#4A4458] mt-0.5">
                {showLiveBadge
                  ? `${settings.displayTitle} runs through ${formattedEnd} (IST).`
                  : `Last verified update: ${verifiedUpdateLabel}`}
              </p>
            </div>
          </div>
          <span className="self-start sm:self-center font-mono text-xs font-bold text-[#553C9A] uppercase tracking-wider">
            {showLiveBadge ? 'Live Feed' : 'Verified Feed'}
          </span>
        </div>
      )}

      {countdown.phase === 'COMPLETED' && (
        <div className="bg-[#FFFFFF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 bg-[#F4F0FA] text-[#553C9A] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-2xl font-extrabold text-[#14101F] leading-tight">
                COMPLETED
              </p>
              <p className="text-xs text-[#4A4458] mt-0.5">
                {settings.displayTitle} concluded on {formattedEnd}.
              </p>
            </div>
          </div>
          <span className="self-start sm:self-center font-mono text-xs font-bold text-[#553C9A] uppercase tracking-wider">
            Archive Ready
          </span>
        </div>
      )}
    </section>
  );
}
