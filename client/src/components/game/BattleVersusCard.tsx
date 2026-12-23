import React from 'react';
import { Swords, Trophy } from 'lucide-react';
import type { BattleState, PublicTeam } from '../../../../shared/types.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';

interface BattleVersusCardProps {
  battle: BattleState;
  teams: PublicTeam[];
  showWinner?: boolean;
}

export const BattleVersusCard: React.FC<BattleVersusCardProps> = ({
  battle,
  teams,
  showWinner = false,
}) => {
  const teamA = teams.find((t) => t.id === battle.finalistIds[0]);
  const teamB = teams.find((t) => t.id === battle.finalistIds[1]);
  if (!teamA || !teamB) return null;

  const statsA = battle.stats[0];
  const statsB = battle.stats[1];
  const winnerA = showWinner && battle.winnerTeamId === teamA.id;
  const winnerB = showWinner && battle.winnerTeamId === teamB.id;

  return (
    <div className="rounded-3xl bg-[#251B4D] p-5 sm:p-7 border border-white/15 space-y-5 overflow-hidden">
      <div className="text-center space-y-1">
        <p className="text-xs font-semibold text-[#FFB547] inline-flex items-center gap-1.5">
          <Swords className="w-4 h-4" />
          Duel · Thème {battle.themeName}
        </p>
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
          {showWinner && battle.winnerTeamId
            ? `Victoire de ${winnerA ? teamA.name : teamB.name} !`
            : 'Battle des finalistes'}
        </h3>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        {/* Finalist A */}
        <div
          className={`flex flex-col items-center text-center gap-2.5 p-3 sm:p-4 rounded-2xl transition-all anim-vs-left ${
            winnerA
              ? 'bg-[#FFB547]/20 ring-2 ring-[#FFB547] scale-[1.03]'
              : showWinner && winnerB
                ? 'opacity-60'
                : 'bg-white/5'
          }`}
        >
          {winnerA && <Trophy className="w-6 h-6 text-[#FFB547]" aria-label="Vainqueur" />}
          <AvatarSvg avatar={teamA.avatar} clan={teamA.clan} size={86} showClanBadge label={teamA.name} />
          <div>
            <p className="font-display font-bold text-white text-base sm:text-lg leading-tight">
              {teamA.name}
            </p>
            {teamA.members.length > 0 && (
              <p className="text-xs text-[#C5BEDF]">{teamA.members.join(' & ')}</p>
            )}
          </div>
          <p className="font-mono text-sm font-bold text-[#24C8B5] tabular-nums">
            {statsA.correctCount} bonne{statsA.correctCount > 1 ? 's' : ''}
          </p>
        </div>

        {/* VS Emblem */}
        <div className="flex flex-col items-center justify-center shrink-0">
          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#F16B73] to-[#FFB547] flex items-center justify-center shadow-lg rotate-[-4deg]">
            <span className="font-display font-extrabold text-xl sm:text-2xl text-[#23194A]">VS</span>
          </div>
        </div>

        {/* Finalist B */}
        <div
          className={`flex flex-col items-center text-center gap-2.5 p-3 sm:p-4 rounded-2xl transition-all anim-vs-right ${
            winnerB
              ? 'bg-[#FFB547]/20 ring-2 ring-[#FFB547] scale-[1.03]'
              : showWinner && winnerA
                ? 'opacity-60'
                : 'bg-white/5'
          }`}
        >
          {winnerB && <Trophy className="w-6 h-6 text-[#FFB547]" aria-label="Vainqueur" />}
          <AvatarSvg avatar={teamB.avatar} clan={teamB.clan} size={86} showClanBadge label={teamB.name} />
          <div>
            <p className="font-display font-bold text-white text-base sm:text-lg leading-tight">
              {teamB.name}
            </p>
            {teamB.members.length > 0 && (
              <p className="text-xs text-[#C5BEDF]">{teamB.members.join(' & ')}</p>
            )}
          </div>
          <p className="font-mono text-sm font-bold text-[#24C8B5] tabular-nums">
            {statsB.correctCount} bonne{statsB.correctCount > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {showWinner && battle.winnerTeamId && (
        <div className="text-center text-sm text-[#C5BEDF] space-y-1">
          <p>
            Bonus de Battle : <strong className="text-[#FFB547] tabular-nums">+{battle.battleBonusPoints} pts</strong>
            {battle.winningReason === 'speed' && ' (départagé à la rapidité)'}
            {battle.winningReason === 'master' && ' (décision du maître de jeu)'}
          </p>
          {battle.correctPredictors.length > 0 && (
            <p>
              Bon pronostic (+{battle.predictionBonusPoints} pts) :{' '}
              <strong className="text-[#24C8B5]">
                {battle.correctPredictors
                  .map((id) => teams.find((t) => t.id === id)?.name)
                  .filter(Boolean)
                  .join(', ')}
              </strong>
            </p>
          )}
        </div>
      )}
    </div>
  );
};
