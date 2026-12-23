import React from 'react';
import { ArrowDown, ArrowUp, Check, Minus, Swords, Trophy } from 'lucide-react';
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
      <div className="rounded-2xl bg-[#251B4D] p-6 text-center text-[#C5BEDF] border border-white/10">
        Aucune équipe inscrite pour le moment.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {title && <h3 className="font-display text-xl font-bold text-white">{title}</h3>}
      <ul className="space-y-2.5">
        {ordered.map((team) => {
          const rank = mode === 'theme' ? team.themeRank : team.rank;
          const isMe = highlightTeamId === team.id;
          const delta = mode === 'overall' ? team.previousRank - team.rank : 0;
          const medalColor =
            rank === 1
              ? 'text-[#FFB547]'
              : rank === 2
                ? 'text-[#E5E7EB]'
                : rank === 3
                  ? 'text-[#E09B6B]'
                  : 'text-[#C5BEDF]';

          return (
            <li
              key={team.id}
              className={`flex items-center gap-3 rounded-2xl px-3.5 sm:px-4 ${
                compact ? 'py-2.5' : 'py-3.5'
              } transition-all duration-300 border ${
                isMe
                  ? 'bg-[#6C4BEF]/30 border-[#24C8B5]'
                  : 'bg-[#251B4D] border-white/10'
              }`}
            >
              <div className="flex flex-col items-center justify-center w-9 shrink-0">
                <span className={`font-mono text-lg font-bold tabular-nums ${medalColor}`}>
                  {rank}
                </span>
                {mode === 'overall' && team.previousRank > 0 && (
                  <span className="flex items-center text-[11px] font-bold">
                    {delta > 0 ? (
                      <span className="text-[#24C8B5] inline-flex items-center">
                        <ArrowUp className="w-3 h-3" />
                        {delta}
                      </span>
                    ) : delta < 0 ? (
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
                size={compact ? 42 : 52}
                showClanBadge
                label={`Avatar ${team.name}`}
              />

              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-white truncate text-base sm:text-lg">
                  {team.name}
                  {isMe && <span className="ml-2 text-xs font-sans font-semibold text-[#24C8B5]">(Vous)</span>}
                </p>
                <p className="text-xs text-[#C5BEDF] truncate">
                  {team.members.length > 0 && <>{team.members.join(' & ')}{' · '}</>}
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3 inline text-[#24C8B5]" />
                    {mode === 'theme' ? team.themeCorrectCount : team.totalCorrectCount} bonne
                    {(mode === 'theme' ? team.themeCorrectCount : team.totalCorrectCount) > 1 ? 's' : ''}
                  </span>
                  {mode === 'overall' && team.battleWins > 0 && (
                    <>
                      {' · '}
                      <span className="inline-flex items-center gap-1 text-[#FFB547]">
                        <Swords className="w-3 h-3 inline" />
                        {team.battleWins}
                      </span>
                    </>
                  )}
                  {!team.connected && (
                    <>
                      {' · '}
                      <span className="text-[#F16B73]">hors ligne</span>
                    </>
                  )}
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="font-mono text-lg sm:text-xl font-bold text-[#FFB547] tabular-nums">
                  {mode === 'theme' ? team.themeScore : team.score}
                  <span className="ml-1 text-xs font-sans font-semibold text-[#C5BEDF]">pts</span>
                </p>
                {mode === 'theme' && (
                  <p className="text-xs text-[#C5BEDF] tabular-nums">
                    Total : {team.score}
                  </p>
                )}
              </div>

              {rank === 1 && !compact && (
                <Trophy className="hidden sm:block w-5 h-5 text-[#FFB547] shrink-0" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
