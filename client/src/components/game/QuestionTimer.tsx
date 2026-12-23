import React, { useEffect, useRef, useState } from 'react';
import { Clock, Pause, Users } from 'lucide-react';
import { getCountdownTickSpec } from '../../utils/audioCues.ts';
import { playCountdownTick } from '../../utils/sound.ts';

interface QuestionTimerProps {
  endsAt: number | null;
  durationSeconds: number;
  answeredCount: number;
  expectedCount: number;
  remainingCount: number;
  clockOffsetMs?: number;
  variant?: 'light' | 'dark';
  playTickSound?: boolean;
  paused?: boolean;
  pausedRemainingMs?: number | null;
}

export const QuestionTimer: React.FC<QuestionTimerProps> = ({
  endsAt,
  durationSeconds,
  answeredCount,
  expectedCount,
  remainingCount,
  clockOffsetMs = 0,
  variant = 'light',
  playTickSound = false,
  paused = false,
  pausedRemainingMs = null,
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    if (paused && pausedRemainingMs !== null) return Math.max(0, pausedRemainingMs);
    if (!endsAt) return durationSeconds * 1000;
    return Math.max(0, endsAt - (Date.now() + clockOffsetMs));
  });
  const tickParityRef = useRef(0);

  useEffect(() => {
    if (paused) {
      if (pausedRemainingMs !== null) {
        setRemainingMs(Math.max(0, pausedRemainingMs));
      }
      return;
    }
    if (!endsAt) {
      setRemainingMs(0);
      return;
    }

    const update = () => {
      setRemainingMs(Math.max(0, endsAt - (Date.now() + clockOffsetMs)));
    };
    update();
    const id = window.setInterval(update, 100);
    return () => window.clearInterval(id);
  }, [endsAt, clockOffsetMs, paused, pausedRemainingMs]);

  useEffect(() => {
    if (paused || !playTickSound || !endsAt || durationSeconds <= 0) return;
    let cancelled = false;
    let timerId: number | undefined;
    tickParityRef.current = 0;

    const scheduleNext = () => {
      if (cancelled) return;
      const msLeft = endsAt - (Date.now() + clockOffsetMs);
      if (msLeft <= 0) return;

      const spec = getCountdownTickSpec(msLeft);
      if (!spec) {
        const waitMs = Math.max(100, Math.min(250, msLeft - 4950));
        timerId = window.setTimeout(scheduleNext, waitMs);
        return;
      }

      playCountdownTick(spec, true, tickParityRef.current);
      tickParityRef.current += 1;
      timerId = window.setTimeout(scheduleNext, spec.intervalMs);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [paused, playTickSound, endsAt, durationSeconds, clockOffsetMs]);

  const hasTimer = durationSeconds > 0 && (Boolean(endsAt) || (paused && pausedRemainingMs !== null));
  const secondsLeft = hasTimer ? Math.ceil(remainingMs / 1000) : 0;
  const totalMs = Math.max(1000, durationSeconds * 1000);
  const pct = hasTimer ? Math.max(0, Math.min(100, (remainingMs / totalMs) * 100)) : 100;

  const isCritical = hasTimer && !paused && secondsLeft <= 5;
  const isWarning = hasTimer && !paused && secondsLeft > 5 && secondsLeft <= 10;

  const barColor = paused
    ? 'bg-[#F5B82E]'
    : isCritical
      ? 'bg-[#E1495E]'
      : isWarning
        ? 'bg-[#F5B82E]'
        : 'bg-[#10B981]';

  const textPrimary = variant === 'light' ? 'text-[#1C1917]' : 'text-[#F8FAFC]';
  const textMuted = variant === 'light' ? 'text-[#57534E]' : 'text-[#B8C7E0]';
  const trackBg = variant === 'light' ? 'bg-[#E7E0D3]' : 'bg-[#F8FAFC]/12';
  const timerBadgeClass = paused
    ? 'bg-[#F5B82E] text-[#0F1E3A]'
    : isCritical
      ? 'bg-[#E1495E] text-[#F8FAFC]'
      : isWarning
        ? 'bg-[#F5B82E] text-[#0F1E3A]'
        : variant === 'light'
          ? 'bg-[#0F1E3A] text-[#F8FAFC]'
          : 'bg-[#10B981] text-[#0B1426]';

  const remainingLabel =
    expectedCount === 0
      ? 'En attente'
      : remainingCount === 0
        ? 'Tout le monde a répondu'
        : remainingCount === 1
          ? '1 équipe restante'
          : `${remainingCount} équipes restantes`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${textPrimary}`}>
          <Users
            className={`w-4 h-4 shrink-0 ${
              remainingCount === 0
                ? 'text-[#10B981]'
                : variant === 'light'
                  ? 'text-[#0F1E3A]'
                  : 'text-[#F5B82E]'
            }`}
          />
          <span>{remainingLabel}</span>
          {expectedCount > 0 && (
            <span className={`font-mono text-xs tabular-nums ${textMuted}`}>
              ({answeredCount}/{expectedCount})
            </span>
          )}
        </div>

        {hasTimer ? (
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-sm sm:text-base font-extrabold tabular-nums transition-colors ${timerBadgeClass}`}
            aria-label={paused ? `Chrono en pause : ${secondsLeft} secondes` : `Temps restant : ${secondsLeft} secondes`}
          >
            {paused ? <Pause className="w-4 h-4 shrink-0" /> : <Clock className="w-4 h-4 shrink-0" />}
            <span>{paused ? `PAUSE · ${secondsLeft}s` : `${secondsLeft}s`}</span>
          </div>
        ) : paused ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5B82E] text-[#0F1E3A] font-mono text-xs font-extrabold">
            <Pause className="w-3.5 h-3.5" />
            PAUSE
          </span>
        ) : (
          <span className={`text-xs font-semibold ${textMuted}`}>Sans chrono</span>
        )}
      </div>

      {hasTimer && (
        <div className={`w-full h-2.5 rounded-full overflow-hidden ${trackBg}`}>
          <div
            className={`h-full rounded-full transition-[width] duration-100 ease-linear ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
};
