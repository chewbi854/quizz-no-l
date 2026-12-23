import React from 'react';
import { ArrowDown, ArrowUp, Check, Flame, Minus, Swords, Trophy } from 'lucide-react';
import type { PublicTeam } from '../../../../shared/types.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';

interface LeaderboardViewProps {
  teams: PublicTeam[];
  mode: 'overall' | 'theme';
  highlightTeamId?: string;
  compact?: boolean;
  title?: string;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  teams,
  mode,
  highlightTeamId,
  compact = false,
  title,
}) => {
  const ordered =
    mode === 'theme'
      ? [...teams].sort((a, b) => a.themeRank - b.themeRank)
      : [...teams].sort((a, b) => a.rank - b.rank);

  if (ordered.length === 0) {
    return (
      <div className="rounded-2xl bg-[#16294F] p-6 text-center text-[#B8C7E0] border border-[#F8FAFC]/12">
        Aucune équipe inscrite pour le moment.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {title && <h3 className="font-display text-xl font-bold text-[#F8FAFC]">{title}</h3>}
      <ul className="space-y-2">
        {ordered.map((team, index) => {
          const rank = mode === 'theme' ? team.themeRank : team.rank;
          const isMe = highlightTeamId === team.id;
          const delta = mode === 'overall' ? team.previousRank - team.rank : 0;
          const medalColor =
            rank === 1
              ? 'text-[#F5B82E]'
              : rank === 2
                ? 'text-[#E2E8F0]'
                : rank === 3
                  ? 'text-[#F0A06A]'
                  : 'text-[#B8C7E0]';

          return (
            <li
              key={team.id}
              style={
                {
                  // Part de l'ancienne place (78 px par ligne) puis rejoint la nouvelle.
                  '--qb-from': `${delta * 78}px`,
                  animationDelay: `${(ordered.length - 1 - index) * 140}ms`,
                } as React.CSSProperties
              }
              className={`qb-rank-row ${delta > 0 ? 'qb-climb' : ''} flex items-center gap-3 rounded-xl px-3.5 sm:px-4 ${
                compact ? 'py-2.5' : 'py-3'
              } border ${
                isMe
                  ? 'bg-[#133852] border-[#10B981]'
                  : 'bg-[#16294F] border-[#F8FAFC]/10'
              }`}
            >
              <div className="flex flex-col items-center justify-center w-8 shrink-0">
                <span className={`font-mono text-lg font-bold tabular-nums ${medalColor}`}>
                  {rank}
                </span>
                {mode === 'overall' && team.previousRank > 0 && (
                  <span className="flex items-center text-[11px] font-bold">
                    {delta > 0 ? (
                      <span className="text-[#10B981] inline-flex items-center">
                        <ArrowUp className="w-3 h-3" />
                        {delta}
                      </span>
                    ) : delta < 0 ? (
                      <span className="text-[#FB7185] inline-flex items-center">
                        <ArrowDown className="w-3 h-3" />
                        {Math.abs(delta)}
                      </span>
                    ) : (
                      <Minus className="w-3 h-3 text-[#B8C7E0]/40" />
                    )}
                  </span>
                )}
              </div>

              <AvatarSvg
                avatar={team.avatar}
                clan={team.clan}
                size={compact ? 40 : 48}
                showClanBadge
                label={`Avatar ${team.name}`}
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="font-display font-bold text-[#F8FAFC] truncate text-base sm:text-lg">
                    {team.name}
                  </p>
                  {isMe && <span className="text-xs font-sans font-semibold text-[#10B981] shrink-0">(Vous)</span>}
                  {team.currentStreak >= 2 && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-mono font-extrabold text-[#F5B82E] shrink-0">
                      <Flame className="w-3 h-3 fill-current" />×{team.currentStreak}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#B8C7E0] truncate">
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3 inline text-[#10B981]" />
                    {mode === 'theme' ? team.themeCorrectCount : team.totalCorrectCount} bonne
                    {(mode === 'theme' ? team.themeCorrectCount : team.totalCorrectCount) > 1 ? 's' : ''}
                  </span>
                  {mode === 'overall' && team.battleWins > 0 && (
                    <>
                      {' · '}
                      <span className="inline-flex items-center gap-1 text-[#F5B82E]">
                        <Swords className="w-3 h-3 inline" />
                        {team.battleWins}
                      </span>
                    </>
                  )}
                  {!team.connected && (
                    <>
                      {' · '}
                      <span className="text-[#FB7185]">hors ligne</span>
                    </>
                  )}
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="font-mono text-lg sm:text-xl font-bold text-[#F5B82E] tabular-nums">
                  {mode === 'theme' ? team.themeScore : team.score}
                  <span className="ml-1 text-xs font-sans font-semibold text-[#B8C7E0]">pts</span>
                </p>
                {mode === 'theme' && (
                  <p className="text-xs text-[#B8C7E0] tabular-nums">
                    Total : {team.score}
                  </p>
                )}
              </div>

              {rank === 1 && !compact && (
                <Trophy className="hidden sm:block w-5 h-5 text-[#F5B82E] shrink-0" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
