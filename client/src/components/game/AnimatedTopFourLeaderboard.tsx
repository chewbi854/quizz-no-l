import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Flame, Minus, Trophy } from 'lucide-react';
import type { PublicTeam } from '../../../../shared/types.ts';
import { detectLeaderboardOvertake } from '../../utils/audioCues.ts';
import { formatRankFr } from '../../utils/rank.ts';
import { playSound } from '../../utils/sound.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';

interface AnimatedTopFourLeaderboardProps {
  teams: PublicTeam[];
  highlightTeamId?: string;
  title?: string;
  reducedMotion?: boolean;
  maxVisible?: number;
  soundEnabled?: boolean;
}

const ROW_HEIGHT = 74;
const ROW_GAP = 10;
const STRIDE = ROW_HEIGHT + ROW_GAP;
const BEAT_DELAY_MS = 280;
const COUNT_DURATION_MS = 560;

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
  const lastSoundKeyRef = useRef<string>('');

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
      setProgress(1);
      fireOvertakeSoundOnce();
      return;
    }

    setPhase('before');
    setProgress(0);

    const timer = window.setTimeout(() => {
      setPhase('after');
      fireOvertakeSoundOnce();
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
      <div className="rounded-2xl bg-[#1D2F28] p-6 text-center text-[#B7C2BC] border border-[#FAF7F0]/12">
        Aucune équipe inscrite pour le moment.
      </div>
    );
  }

  const PAD_X = 2;
  const PAD_Y = 6;
  const containerHeight = Math.max(ROW_HEIGHT, afterTop.length * STRIDE - ROW_GAP) + PAD_Y * 2;

  return (
    <section
      className="rounded-2xl bg-[#1D2F28] p-4 sm:p-5 border border-[#FAF7F0]/12 space-y-3"
      aria-label={title}
      data-testid="top4-leaderboard"
      data-anim-phase={phase}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#E8A838] shrink-0" aria-hidden="true" />
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#FAF7F0]">
            {title}
          </h3>
        </div>
        <p className="text-xs font-medium text-[#B7C2BC]">
          Départage à la rapidité
        </p>
      </div>

      <div
        className="relative overflow-hidden -mx-0.5"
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
              ? 'text-[#E8A838]'
              : displayRank === 2
                ? 'text-[#E2E8F0]'
                : displayRank === 3
                  ? 'text-[#D99164]'
                  : 'text-[#B7C2BC]';

          const zIndex = overtook && phase === 'after' ? 20 : isMe ? 15 : 10 - currentSlot;

          const borderClass =
            overtook && phase === 'after'
              ? 'border-[#E8A838] bg-[#253B33]'
              : isMe
                ? 'border-[#2E9E75] bg-[#1F3A31]'
                : 'border-[#FAF7F0]/10 bg-[#14221D]';

          return (
            <div
              key={team.id}
              data-team-id={team.id}
              data-rank={team.rank}
              data-previous-rank={team.previousRank}
              data-overtook={overtook ? 'true' : 'false'}
              className={`absolute flex items-center gap-3 rounded-xl px-3 sm:px-4 border ${borderClass}`}
              style={{
                left: `${PAD_X}px`,
                right: `${PAD_X}px`,
                height: `${ROW_HEIGHT}px`,
                transform: `translate3d(0, ${translateY}px, 0)`,
                opacity,
                zIndex,
                transition: shouldAnimate
                  ? 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease, border-color 240ms ease, background-color 240ms ease'
                  : 'none',
              }}
            >
              <div className="flex flex-col items-center justify-center w-9 shrink-0">
                <span className={`font-mono text-xl font-extrabold tabular-nums leading-none ${medalColor}`}>
                  {displayRank}
                </span>
                {team.previousRank > 0 && phase === 'after' && (
                  <span className="mt-0.5 flex items-center text-[11px] font-extrabold leading-none">
                    {overtook ? (
                      <span className="text-[#2E9E75] inline-flex items-center">
                        <ArrowUp className="w-3 h-3" />
                        {delta}
                      </span>
                    ) : dropped ? (
                      <span className="text-[#E07A7A] inline-flex items-center">
                        <ArrowDown className="w-3 h-3" />
                        {Math.abs(delta)}
                      </span>
                    ) : (
                      <Minus className="w-3 h-3 text-[#B7C2BC]/40" />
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
                  <p className="font-display font-bold text-[#FAF7F0] truncate text-base sm:text-lg leading-tight">
                    {team.name}
                  </p>
                  {isMe && (
                    <span className="text-[11px] font-sans font-bold text-[#2E9E75] shrink-0">
                      (Vous)
                    </span>
                  )}
                  {team.currentStreak >= 2 && (
                    <span
                      className="inline-flex items-center gap-0.5 text-[11px] font-mono font-extrabold text-[#E8A838] shrink-0"
                      title={`Série de ${team.currentStreak} bonnes réponses`}
                    >
                      <Flame className="w-3.5 h-3.5 fill-current" />
                      ×{team.currentStreak}
                    </span>
                  )}
                </div>
                {overtook && phase === 'after' && (
                  <p className="text-xs text-[#E8A838] font-semibold truncate mt-0.5">
                    {isEntering ? 'Entre dans le Top 4' : `Passe ${formatRankFr(team.rank)}`}
                  </p>
                )}
              </div>

              <div className="text-right shrink-0">
                <p className="font-mono text-lg sm:text-xl font-extrabold text-[#E8A838] tabular-nums leading-none">
                  {displayScore}
                  <span className="ml-1 text-xs font-sans font-semibold text-[#B7C2BC]">pts</span>
                </p>
                {scoreGain > 0 && phase === 'after' && (
                  <p className="font-mono text-[11px] font-bold text-[#2E9E75] tabular-nums mt-0.5">
                    +{scoreGain}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {myOutsideTeam && (
        <div className="pt-2.5 border-t border-[#FAF7F0]/12 space-y-2" data-testid="top4-outside-self">
          <p className="text-xs font-semibold text-[#B7C2BC] flex items-center justify-between gap-2">
            <span>Votre position</span>
            {fourthTeam && (
              <span className="tabular-nums text-[#E8A838]">
                {Math.max(1, fourthTeam.score - myOutsideTeam.score)} pt
                {fourthTeam.score - myOutsideTeam.score > 1 ? 's' : ''} du Top 4
              </span>
            )}
          </p>
          <div className="flex items-center gap-3 rounded-xl px-3 sm:px-4 py-2.5 border border-[#2E9E75] bg-[#1F3A31]">
            <span className="font-mono text-lg font-extrabold tabular-nums text-[#FAF7F0] w-9 text-center shrink-0">
              {myOutsideTeam.rank}
            </span>
            <AvatarSvg
              avatar={myOutsideTeam.avatar}
              clan={myOutsideTeam.clan}
              size={40}
              showClanBadge
              label={`Avatar ${myOutsideTeam.name}`}
            />
            <p className="font-display font-bold text-[#FAF7F0] truncate text-base flex-1 min-w-0">
              {myOutsideTeam.name}
            </p>
            <p className="font-mono text-lg font-extrabold text-[#E8A838] tabular-nums shrink-0">
              {myOutsideTeam.score}
              <span className="ml-1 text-xs font-sans font-semibold text-[#B7C2BC]">pts</span>
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
