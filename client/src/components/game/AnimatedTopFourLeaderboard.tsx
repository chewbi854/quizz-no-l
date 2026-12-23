import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Flame, Minus, Trophy } from 'lucide-react';
import type { PublicTeam } from '../../../../shared/types.ts';
import { detectLeaderboardOvertake } from '../../utils/audioCues.ts';
import { formatRankFr } from '../../utils/rank.ts';
import { playSound } from '../../utils/sound.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';
import { AnimatedScore } from './AnimatedScore.tsx';

interface AnimatedTopFourLeaderboardProps {
  teams: PublicTeam[];
  highlightTeamId?: string;
  title?: string;
  reducedMotion?: boolean;
  maxVisible?: number;
  soundEnabled?: boolean;
}

const ROW_HEIGHT = 76;
const ROW_GAP = 12;
const STRIDE = ROW_HEIGHT + ROW_GAP;
const BEAT_DELAY_MS = 1100;
const SLIDE_DURATION_MS = 1400;
const COUNT_DURATION_MS = 1400;

interface LeaderboardRowProps {
  team: PublicTeam;
  phase: 'before' | 'after';
  maxVisible: number;
  highlightTeamId?: string;
  shouldAnimate: boolean;
  slideDelayMs: number;
}

const MemoAvatar = React.memo(AvatarSvg);

const LeaderboardRow: React.FC<LeaderboardRowProps> = React.memo(({
  team,
  phase,
  maxVisible,
  highlightTeamId,
  shouldAnimate,
  slideDelayMs,
}) => {
  const isExiting = team.rank > maxVisible;
  const isEntering =
    !isExiting && (team.previousRank === 0 || team.previousRank > maxVisible);
  const beforeSlot =
    team.previousRank > 0 && team.previousRank <= maxVisible
      ? team.previousRank - 1
      : maxVisible;
  const afterSlot = isExiting ? maxVisible : team.rank - 1;
  const currentSlot = phase === 'before' ? beforeSlot : afterSlot;
  const translateY = 8 + currentSlot * STRIDE;

  const isBefore = phase === 'before';
  const opacity = isBefore ? (isEntering ? 0 : 1) : isExiting ? 0 : 1;
  const scale = isBefore && isEntering ? 0.94 : !isBefore && isExiting ? 0.94 : 1;

  const displayRank = isBefore && team.previousRank > 0 ? team.previousRank : team.rank;
  const delta = team.previousRank > 0 ? team.previousRank - team.rank : 0;
  const overtook = delta > 0;
  const dropped = delta < 0;
  const isMe = highlightTeamId === team.id;
  const scoreGain = team.score - team.previousScore;

  const medalColor =
    displayRank === 1
      ? 'text-[#F5B82E]'
      : displayRank === 2
        ? 'text-[#E2E8F0]'
        : displayRank === 3
          ? 'text-[#F0A06A]'
          : 'text-[#B8C7E0]';

  const zIndex = overtook && !isBefore ? 30 : isMe ? 20 : 10 - currentSlot;

  const surfaceClass =
    overtook && !isBefore
      ? 'border-[#F5B82E] bg-[#1E3A6A] shadow-[0_10px_28px_rgba(245,184,46,0.28)]'
      : isMe
        ? 'border-[#10B981] bg-[#133852] shadow-[0_6px_18px_rgba(16,185,129,0.2)]'
        : 'border-[#F8FAFC]/12 bg-[#0F1E3A]';

  return (
    <div
      data-team-id={team.id}
      data-rank={team.rank}
      data-previous-rank={team.previousRank}
      data-overtook={overtook ? 'true' : 'false'}
      className="absolute left-1 right-1"
      style={{
        height: `${ROW_HEIGHT}px`,
        WebkitTransform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
        transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
        WebkitBackfaceVisibility: 'hidden',
        backfaceVisibility: 'hidden',
        opacity,
        zIndex,
        willChange: shouldAnimate ? 'transform, opacity' : 'auto',
        WebkitTransition: shouldAnimate
          ? `-webkit-transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.34, 1.32, 0.64, 1) ${slideDelayMs}ms, opacity 420ms ease ${slideDelayMs}ms`
          : 'none',
        transition: shouldAnimate
          ? `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.34, 1.32, 0.64, 1) ${slideDelayMs}ms, opacity 420ms ease ${slideDelayMs}ms`
          : 'none',
      }}
    >
      <div
        className={`relative h-full w-full flex items-center gap-3 rounded-xl px-3 sm:px-4 border overflow-hidden gpu-clip transition-colors duration-300 ${surfaceClass} ${
          shouldAnimate && overtook && !isBefore ? 'anim-overtake-pop' : ''
        }`}
        style={
          shouldAnimate && overtook && !isBefore
            ? { animationDelay: `${slideDelayMs + 140}ms` }
            : undefined
        }
      >
        {/* Golden light sweep across overtaking row */}
        {shouldAnimate && overtook && !isBefore && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 anim-overtake-flash"
            style={{
              background:
                'linear-gradient(90deg, rgba(245,184,46,0) 0%, rgba(245,184,46,0.42) 50%, rgba(245,184,46,0) 100%)',
              animationDelay: `${slideDelayMs + 100}ms`,
            }}
          />
        )}

        <div className="relative z-10 flex flex-col items-center justify-center w-9 shrink-0">
          <span
            className={`font-mono text-2xl font-extrabold tabular-nums leading-none ${medalColor} ${
              shouldAnimate && overtook && !isBefore ? 'anim-rank-pop' : ''
            }`}
            style={
              shouldAnimate && overtook && !isBefore
                ? { animationDelay: `${slideDelayMs + 280}ms` }
                : undefined
            }
          >
            {displayRank}
          </span>
          {team.previousRank > 0 && !isBefore && (
            <span className="mt-0.5 flex items-center text-[11px] font-extrabold leading-none">
              {overtook ? (
                <span className="text-[#34D399] inline-flex items-center">
                  <ArrowUp className="w-3.5 h-3.5" />
                  {delta}
                </span>
              ) : dropped ? (
                <span className="text-[#FB7185] inline-flex items-center">
                  <ArrowDown className="w-3.5 h-3.5" />
                  {Math.abs(delta)}
                </span>
              ) : (
                <Minus className="w-3 h-3 text-[#B8C7E0]/45" />
              )}
            </span>
          )}
        </div>

        <div className="relative z-10 shrink-0">
          <MemoAvatar
            avatar={team.avatar}
            clan={team.clan}
            size={46}
            showClanBadge
            label={`Avatar ${team.name}`}
          />
        </div>

        <div className="relative z-10 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="font-display font-bold text-[#F8FAFC] truncate text-base sm:text-lg leading-tight">
              {team.name}
            </p>
            {isMe && (
              <span className="text-[11px] font-sans font-bold text-[#34D399] shrink-0">
                (Vous)
              </span>
            )}
            {team.currentStreak >= 2 && (
              <span
                className="inline-flex items-center gap-0.5 text-[11px] font-mono font-extrabold text-[#F5B82E] shrink-0"
                title={`Série de ${team.currentStreak} bonnes réponses`}
              >
                <Flame className="w-3.5 h-3.5 fill-current" />
                ×{team.currentStreak}
              </span>
            )}
          </div>
          {overtook && !isBefore && (
            <p className="text-xs text-[#F5B82E] font-bold truncate mt-0.5">
              {isEntering ? 'Entre dans le Top 4 !' : `Dépassement · passe ${formatRankFr(team.rank)}`}
            </p>
          )}
        </div>

        <div className="relative z-10 text-right shrink-0">
          <p className="font-mono text-lg sm:text-xl font-extrabold text-[#F5B82E] tabular-nums leading-none">
            <AnimatedScore
              from={shouldAnimate ? team.previousScore : team.score}
              to={team.score}
              durationMs={COUNT_DURATION_MS}
              delayMs={slideDelayMs}
              active={shouldAnimate && !isBefore}
            />
            <span className="ml-1 text-xs font-sans font-semibold text-[#B8C7E0]">pts</span>
          </p>
          {scoreGain > 0 && !isBefore && (
            <p className="font-mono text-[11px] font-bold text-[#34D399] tabular-nums mt-0.5">
              +{scoreGain}
            </p>
          )}
        </div>
      </div>
    </div>
  );
});
LeaderboardRow.displayName = 'LeaderboardRow';

export const AnimatedTopFourLeaderboard: React.FC<AnimatedTopFourLeaderboardProps> = ({
  teams,
  highlightTeamId,
  title = 'Top 4 en direct',
  reducedMotion = false,
  maxVisible = 4,
  soundEnabled = false,
}) => {
  const sorted = useMemo(
    () => [...teams].sort((a, b) => a.rank - b.rank),
    [teams]
  );

  const afterTop = useMemo(
    () => sorted.slice(0, maxVisible),
    [sorted, maxVisible]
  );

  const exitingTeams = useMemo(() => {
    const afterIds = new Set(afterTop.map((t) => t.id));
    return sorted.filter(
      (t) =>
        !afterIds.has(t.id) &&
        t.previousRank > 0 &&
        t.previousRank <= maxVisible
    );
  }, [sorted, afterTop, maxVisible]);

  const animatedRows = useMemo(
    () => [...afterTop, ...exitingTeams],
    [afterTop, exitingTeams]
  );

  const transitionKey = useMemo(
    () =>
      sorted
        .slice(0, maxVisible)
        .map((t) => `${t.id}:${t.previousRank}->${t.rank}:${t.previousScore}->${t.score}`)
        .join('|'),
    [sorted, maxVisible]
  );

  const shouldAnimate = useMemo(() => {
    if (reducedMotion) return false;
    const hasPrevious = teams.some((t) => t.previousRank > 0);
    if (!hasPrevious) return false;
    return animatedRows.some(
      (t) => t.previousRank !== t.rank || t.previousScore !== t.score
    );
  }, [teams, animatedRows, reducedMotion]);

  const [phase, setPhase] = useState<'before' | 'after'>(() =>
    shouldAnimate ? 'before' : 'after'
  );
  const lastSoundKeyRef = useRef<string>('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const overtakeInfo = useMemo(
    () => detectLeaderboardOvertake(sorted, maxVisible),
    [sorted, maxVisible]
  );

  useEffect(() => {
    const fireOvertakeSoundOnce = () => {
      if (!soundEnabled || !overtakeInfo.hasOvertake) return;
      if (lastSoundKeyRef.current === transitionKey) return;
      lastSoundKeyRef.current = transitionKey;
      playSound(overtakeInfo.newLeader ? 'overtakeLead' : 'overtake', true);
    };

    if (!shouldAnimate) {
      setPhase('after');
      fireOvertakeSoundOnce();
      return;
    }

    setPhase('before');

    let raf1 = 0;
    let raf2 = 0;
    let timer = 0;

    // Guarantee painted "before" frame + synchronous reflow so Safari/Firefox never coalesce transforms
    raf1 = window.requestAnimationFrame(() => {
      void listRef.current?.offsetHeight;
      raf2 = window.requestAnimationFrame(() => {
        timer = window.setTimeout(() => {
          void listRef.current?.offsetHeight;
          setPhase('after');
          fireOvertakeSoundOnce();
        }, BEAT_DELAY_MS);
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [shouldAnimate, soundEnabled, overtakeInfo.hasOvertake, overtakeInfo.newLeader, transitionKey]);

  const myOutsideTeam = useMemo(() => {
    if (!highlightTeamId) return null;
    const found = sorted.find((t) => t.id === highlightTeamId);
    if (!found || found.rank <= maxVisible) return null;
    return found;
  }, [sorted, highlightTeamId, maxVisible]);

  const fourthTeam = afterTop.length === maxVisible ? afterTop[maxVisible - 1] : null;

  if (sorted.length === 0) {
    return (
      <div className="rounded-2xl bg-[#16294F] p-6 text-center text-[#B8C7E0] border border-[#F8FAFC]/14">
        Aucune équipe inscrite pour le moment.
      </div>
    );
  }

  const PAD_Y = 8;
  const containerHeight = Math.max(ROW_HEIGHT, afterTop.length * STRIDE - ROW_GAP) + PAD_Y * 2;

  return (
    <section
      className="rounded-2xl bg-[#16294F] p-4 sm:p-5 border border-[#F8FAFC]/14 space-y-3 shadow-[0_12px_32px_rgba(6,12,28,0.35)]"
      aria-label={title}
      data-testid="top4-leaderboard"
      data-anim-phase={phase}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#F5B82E] shrink-0" aria-hidden="true" />
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#F8FAFC]">
            {title}
          </h3>
        </div>
        <p className="text-xs font-medium text-[#B8C7E0]">
          Départage à la rapidité
        </p>
      </div>

      <div
        ref={listRef}
        className="relative overflow-hidden gpu-clip -mx-1"
        style={{ height: `${containerHeight}px` }}
      >
        {animatedRows.map((team, idx) => {
          const overtook = team.previousRank > 0 && team.previousRank - team.rank > 0;
          const slideDelayMs = overtook ? 0 : Math.min(idx * 35, 140);
          return (
            <LeaderboardRow
              key={team.id}
              team={team}
              phase={phase}
              maxVisible={maxVisible}
              highlightTeamId={highlightTeamId}
              shouldAnimate={shouldAnimate}
              slideDelayMs={slideDelayMs}
            />
          );
        })}
      </div>

      {myOutsideTeam && (
        <div className="pt-2.5 border-t border-[#F8FAFC]/12 space-y-2" data-testid="top4-outside-self">
          <p className="text-xs font-semibold text-[#B8C7E0] flex items-center justify-between gap-2">
            <span>Votre position</span>
            {fourthTeam && (
              <span className="tabular-nums text-[#F5B82E]">
                {Math.max(1, fourthTeam.score - myOutsideTeam.score)} pt
                {fourthTeam.score - myOutsideTeam.score > 1 ? 's' : ''} du Top 4
              </span>
            )}
          </p>
          <div className="flex items-center gap-3 rounded-xl px-3 sm:px-4 py-2.5 border border-[#10B981] bg-[#133852]">
            <span className="font-mono text-lg font-extrabold tabular-nums text-[#F8FAFC] w-9 text-center shrink-0">
              {myOutsideTeam.rank}
            </span>
            <MemoAvatar
              avatar={myOutsideTeam.avatar}
              clan={myOutsideTeam.clan}
              size={40}
              showClanBadge
              label={`Avatar ${myOutsideTeam.name}`}
            />
            <p className="font-display font-bold text-[#F8FAFC] truncate text-base flex-1 min-w-0">
              {myOutsideTeam.name}
            </p>
            <p className="font-mono text-lg font-extrabold text-[#F5B82E] tabular-nums shrink-0">
              {myOutsideTeam.score}
              <span className="ml-1 text-xs font-sans font-semibold text-[#B8C7E0]">pts</span>
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
