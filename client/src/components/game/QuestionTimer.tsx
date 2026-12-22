import React, { useEffect, useState } from 'react';
import { Clock, Users } from 'lucide-react';

interface QuestionTimerProps {
  endsAt: number | null;
  durationSeconds: number;
  answeredCount: number;
  expectedCount: number;
  remainingCount: number;
  clockOffsetMs?: number;
  variant?: 'light' | 'dark';
}

export const QuestionTimer: React.FC<QuestionTimerProps> = ({
  endsAt,
  durationSeconds,
  answeredCount,
  expectedCount,
  remainingCount,
  clockOffsetMs = 0,
  variant = 'light',
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    if (!endsAt) return durationSeconds * 1000;
    return Math.max(0, endsAt - (Date.now() + clockOffsetMs));
  });

  useEffect(() => {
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
  }, [endsAt, clockOffsetMs]);

  const hasTimer = Boolean(endsAt && durationSeconds > 0);
  const secondsLeft = hasTimer ? Math.ceil(remainingMs / 1000) : 0;
  const totalMs = Math.max(1000, durationSeconds * 1000);
  const pct = hasTimer ? Math.max(0, Math.min(100, (remainingMs / totalMs) * 100)) : 100;

  const isCritical = hasTimer && secondsLeft <= 5;
  const isWarning = hasTimer && secondsLeft > 5 && secondsLeft <= 10;

  const barColor = isCritical
    ? 'bg-[#F16B73]'
    : isWarning
      ? 'bg-[#FFB547]'
      : 'bg-[#24C8B5]';

  const textPrimary = variant === 'light' ? 'text-[#23194A]' : 'text-white';
  const textMuted = variant === 'light' ? 'text-[#554C75]' : 'text-[#C5BEDF]';
  const trackBg = variant === 'light' ? 'bg-[#E9E4F5]' : 'bg-white/10';
  const timerBadgeClass = isCritical
    ? 'bg-[#F16B73] text-white anim-timer-pulse'
    : isWarning
      ? 'bg-[#FFB547] text-[#23194A]'
      : variant === 'light'
        ? 'bg-[#30245E] text-white'
        : 'bg-[#24C8B5] text-[#1A1238]';

  const remainingLabel =
    expectedCount === 0
      ? 'En attente'
      : remainingCount === 0
        ? 'Tout le monde a répondu !'
        : remainingCount === 1
          ? 'Encore 1 équipe à répondre'
          : `Encore ${remainingCount} équipes à répondre`;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${textPrimary}`}>
          <Users className={`w-4 h-4 shrink-0 ${remainingCount === 0 ? 'text-[#24C8B5]' : 'text-[#6C4BEF]'}`} />
          <span>{remainingLabel}</span>
          {expectedCount > 0 && (
            <span className={`font-mono text-xs tabular-nums ${textMuted}`}>
              ({answeredCount}/{expectedCount})
            </span>
          )}
        </div>

        {hasTimer ? (
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-mono text-sm sm:text-base font-extrabold tabular-nums transition-colors ${timerBadgeClass}`}
            aria-label={`Temps restant : ${secondsLeft} secondes`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>{secondsLeft}s</span>
          </div>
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
