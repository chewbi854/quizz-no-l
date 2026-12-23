import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Minus, Trophy } from 'lucide-react';
import type { PublicTeam } from '../../../../shared/types.ts';
import { formatRankFr } from '../../utils/rank.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';

interface AnimatedTopFourLeaderboardProps {
  teams: PublicTeam[];
  highlightTeamId?: string;
  title?: string;
  reducedMotion?: boolean;
  maxVisible?: number;
}

const ROW_HEIGHT = 74;
const ROW_GAP = 10;
const STRIDE = ROW_HEIGHT + ROW_GAP;
const BEAT_DELAY_MS = 380;
const COUNT_DURATION_MS = 720;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function prefersSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const AnimatedTopFourLeaderboard: React.FC<AnimatedTopFourLeaderboardProps> = ({
  teams,
  highlightTeamId,
  title = 'Top 4 en direct',
  reducedMotion = false,
  maxVisible = 4,
}) => {
  const sorted = useMemo(
    () => [...teams].sort((a, b) => a.rank - b.rank),
    [teams]
  );

  const afterTop = useMemo(
    () => sorted.slice(0, maxVisible),
    [sorted, maxVisible]
  );

  // Include teams that were previously inside the Top 4 and got bumped out so they slide out smoothly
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

  const shouldAnimate = useMemo(() => {
    if (reducedMotion || prefersSystemReducedMotion()) return false;
    const hasPrevious = teams.some((t) => t.previousRank > 0);
    if (!hasPrevious) return false;
    return animatedRows.some(
      (t) => t.previousRank !== t.rank || t.previousScore !== t.score
    );
  }, [teams, animatedRows, reducedMotion]);

  const [phase, setPhase] = useState<'before' | 'after'>(() =>
    shouldAnimate ? 'before' : 'after'
  );
  const [progress, setProgress] = useState<number>(() =>
    shouldAnimate ? 0 : 1
  );
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!shouldAnimate) {
      setPhase('after');
      setProgress(1);
      return;
    }

    setPhase('before');
    setProgress(0);

    const timer = window.setTimeout(() => {
      setPhase('after');
      const start = performance.now();

      const tick = (now: number) => {
        const elapsed = now - start;
        const ratio = Math.min(1, elapsed / COUNT_DURATION_MS);
        setProgress(easeOutCubic(ratio));
        if (ratio < 1) {
          rafRef.current = window.requestAnimationFrame(tick);
        }
      };

      rafRef.current = window.requestAnimationFrame(tick);
    }, BEAT_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [shouldAnimate]);

  const myOutsideTeam = useMemo(() => {
    if (!highlightTeamId) return null;
    const found = sorted.find((t) => t.id === highlightTeamId);
    if (!found || found.rank <= maxVisible) return null;
    return found;
  }, [sorted, highlightTeamId, maxVisible]);

  const fourthTeam = afterTop.length === maxVisible ? afterTop[maxVisible - 1] : null;

  if (sorted.length === 0) {
    return (
      <div className="rounded-2xl bg-[#251B4D] p-6 text-center text-[#C5BEDF] border border-white/10">
        Aucune équipe inscrite pour le moment.
      </div>
    );
  }

  const PAD_X = 4;
  const PAD_Y = 8;
  const containerHeight = Math.max(ROW_HEIGHT, afterTop.length * STRIDE - ROW_GAP) + PAD_Y * 2;

  return (
    <section
      className="rounded-3xl bg-[#251B4D] p-4 sm:p-5 border border-white/10 space-y-3"
      aria-label={title}
      data-testid="top4-leaderboard"
      data-anim-phase={phase}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#FFB547] shrink-0" aria-hidden="true" />
          <h3 className="font-display text-lg sm:text-xl font-bold text-white">
            {title}
          </h3>
        </div>
        <p className="text-[11px] font-medium text-[#C5BEDF]">
          Départage à la rapidité · aucune égalité
        </p>
      </div>

      <div
        className="relative overflow-hidden -mx-1"
        style={{ height: `${containerHeight}px` }}
      >
        {animatedRows.map((team) => {
          const isExiting = team.rank > maxVisible;
          const isEntering =
            !isExiting && (team.previousRank === 0 || team.previousRank > maxVisible);
          const beforeSlot =
            team.previousRank > 0 && team.previousRank <= maxVisible
              ? team.previousRank - 1
              : maxVisible;
          const afterSlot = isExiting ? maxVisible : team.rank - 1;
          const currentSlot = phase === 'before' ? beforeSlot : afterSlot;
          const translateY = PAD_Y + currentSlot * STRIDE;

          const opacity =
            phase === 'before'
              ? isEntering
                ? 0
                : 1
              : isExiting
                ? 0
                : 1;

          const displayRank = phase === 'before' && team.previousRank > 0 ? team.previousRank : team.rank;
          const delta = team.previousRank > 0 ? team.previousRank - team.rank : 0;
          const overtook = delta > 0;
          const dropped = delta < 0;
          const isMe = highlightTeamId === team.id;

          const startScore = shouldAnimate ? team.previousScore : team.score;
          const displayScore = Math.round(startScore + (team.score - startScore) * progress);
          const scoreGain = team.score - team.previousScore;

          const medalColor =
            displayRank === 1
              ? 'text-[#FFB547]'
              : displayRank === 2
                ? 'text-[#E5E7EB]'
                : displayRank === 3
                  ? 'text-[#E09B6B]'
                  : 'text-[#C5BEDF]';

          const zIndex = overtook && phase === 'after' ? 20 : isMe ? 15 : 10 - currentSlot;

          const borderClass =
            overtook && phase === 'after'
              ? 'border-[#24C8B5] bg-[#1E314E] shadow-[0_8px_20px_-8px_rgba(36,200,181,0.5)]'
              : isMe
                ? 'border-[#24C8B5]/80 bg-[#6C4BEF]/30'
                : 'border-white/10 bg-[#1B133B]';

          return (
            <div
              key={team.id}
              data-team-id={team.id}
              data-rank={team.rank}
              data-previous-rank={team.previousRank}
              data-overtook={overtook ? 'true' : 'false'}
              className={`absolute flex items-center gap-3 rounded-2xl px-3 sm:px-4 border ${borderClass}`}
              style={{
                left: `${PAD_X}px`,
                right: `${PAD_X}px`,
                height: `${ROW_HEIGHT}px`,
                transform: `translate3d(0, ${translateY}px, 0)`,
                opacity,
                zIndex,
                transition: shouldAnimate
                  ? 'transform 720ms cubic-bezier(0.22, 1, 0.36, 1), opacity 480ms ease, border-color 420ms ease, background-color 420ms ease, box-shadow 420ms ease'
                  : 'none',
              }}
            >
              {/* Rank + overtake arrow */}
              <div className="flex flex-col items-center justify-center w-9 shrink-0">
                <span className={`font-mono text-xl font-extrabold tabular-nums leading-none ${medalColor}`}>
                  {displayRank}
                </span>
                {team.previousRank > 0 && phase === 'after' && (
                  <span className="mt-0.5 flex items-center text-[11px] font-extrabold leading-none">
                    {overtook ? (
                      <span className="text-[#24C8B5] inline-flex items-center">
                        <ArrowUp className="w-3 h-3" />
                        {delta}
                      </span>
                    ) : dropped ? (
                      <span className="text-[#F16B73] inline-flex items-center">
                        <ArrowDown className="w-3 h-3" />
                        {Math.abs(delta)}
                      </span>
                    ) : (
                      <Minus className="w-3 h-3 text-[#C5BEDF]/40" />
                    )}
                  </span>
                )}
              </div>

              <AvatarSvg
                avatar={team.avatar}
                clan={team.clan}
                size={44}
                showClanBadge
                label={`Avatar ${team.name}`}
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="font-display font-bold text-white truncate text-base sm:text-lg leading-tight">
                    {team.name}
                  </p>
                  {isMe && (
                    <span className="text-[11px] font-sans font-bold text-[#24C8B5] shrink-0">
                      (Vous)
                    </span>
                  )}
                </div>
                {overtook && phase === 'after' ? (
                  <p className="text-xs text-[#24C8B5] font-semibold truncate mt-0.5">
                    {isEntering ? 'Entre dans le Top 4' : `Passe ${formatRankFr(team.rank)}`}
                  </p>
                ) : team.members.length > 0 ? (
                  <p className="text-xs text-[#C5BEDF] truncate mt-0.5">
                    {team.members.join(' & ')}
                  </p>
                ) : null}
              </div>

              <div className="text-right shrink-0">
                <p className="font-mono text-lg sm:text-xl font-extrabold text-[#FFB547] tabular-nums leading-none">
                  {displayScore}
                  <span className="ml-1 text-xs font-sans font-semibold text-[#C5BEDF]">pts</span>
                </p>
                {scoreGain > 0 && phase === 'after' && (
                  <p className="font-mono text-[11px] font-bold text-[#24C8B5] tabular-nums mt-0.5">
                    +{scoreGain}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Separated own-rank row if player is outside Top 4 */}
      {myOutsideTeam && (
        <div className="pt-2.5 border-t border-white/10 space-y-2" data-testid="top4-outside-self">
          <p className="text-[11px] font-semibold text-[#C5BEDF] flex items-center justify-between gap-2">
            <span>Votre position</span>
            {fourthTeam && (
              <span className="tabular-nums text-[#FFB547]">
                {Math.max(1, fourthTeam.score - myOutsideTeam.score)} pt
                {fourthTeam.score - myOutsideTeam.score > 1 ? 's' : ''} du Top 4
              </span>
            )}
          </p>
          <div className="flex items-center gap-3 rounded-2xl px-3 sm:px-4 py-2.5 border border-[#24C8B5]/80 bg-[#6C4BEF]/25">
            <div className="flex flex-col items-center justify-center w-9 shrink-0">
              <span className="font-mono text-lg font-extrabold tabular-nums text-white leading-none">
                {myOutsideTeam.rank}
              </span>
              {myOutsideTeam.previousRank > 0 && (
                <span className="mt-0.5 flex items-center text-[11px] font-extrabold leading-none">
                  {myOutsideTeam.previousRank - myOutsideTeam.rank > 0 ? (
                    <span className="text-[#24C8B5] inline-flex items-center">
                      <ArrowUp className="w-3 h-3" />
                      {myOutsideTeam.previousRank - myOutsideTeam.rank}
                    </span>
                  ) : myOutsideTeam.previousRank - myOutsideTeam.rank < 0 ? (
                    <span className="text-[#F16B73] inline-flex items-center">
                      <ArrowDown className="w-3 h-3" />
                      {Math.abs(myOutsideTeam.previousRank - myOutsideTeam.rank)}
                    </span>
                  ) : (
                    <Minus className="w-3 h-3 text-[#C5BEDF]/40" />
                  )}
                </span>
              )}
            </div>
            <AvatarSvg
              avatar={myOutsideTeam.avatar}
              clan={myOutsideTeam.clan}
              size={40}
              showClanBadge
              label={`Avatar ${myOutsideTeam.name}`}
            />
            <div className="min-w-0 flex-1">
              <p className="font-display font-bold text-white truncate text-base leading-tight">
                {myOutsideTeam.name}
                <span className="ml-1.5 text-[11px] font-sans font-bold text-[#24C8B5]">
                  (Vous)
                </span>
              </p>
              {myOutsideTeam.members.length > 0 && (
                <p className="text-xs text-[#C5BEDF] truncate">
                  {myOutsideTeam.members.join(' & ')}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono text-lg font-extrabold text-[#FFB547] tabular-nums leading-none">
                {myOutsideTeam.score}
                <span className="ml-1 text-xs font-sans font-semibold text-[#C5BEDF]">pts</span>
              </p>
              {myOutsideTeam.score - myOutsideTeam.previousScore > 0 && (
                <p className="font-mono text-[11px] font-bold text-[#24C8B5] tabular-nums mt-0.5">
                  +{myOutsideTeam.score - myOutsideTeam.previousScore}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
