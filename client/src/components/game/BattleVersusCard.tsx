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
    <div className="rounded-2xl bg-[#1D2F28] p-5 sm:p-7 border border-[#FAF7F0]/14 space-y-5 overflow-hidden">
      <div className="text-center space-y-1">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E8A838] inline-flex items-center gap-1.5">
          <Swords className="w-4 h-4" />
          Duel · {battle.themeName}
        </p>
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FAF7F0]">
          {showWinner && battle.winnerTeamId
            ? `Victoire de ${winnerA ? teamA.name : teamB.name} !`
            : 'Battle des finalistes'}
        </h3>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        <div
          className={`flex flex-col items-center text-center gap-2.5 p-3 sm:p-4 rounded-xl border transition-opacity anim-vs-left ${
            winnerA
              ? 'bg-[#253B33] border-[#E8A838]'
              : showWinner && winnerB
                ? 'bg-[#14221D] border-[#FAF7F0]/8 opacity-60'
                : 'bg-[#14221D] border-[#FAF7F0]/10'
          }`}
        >
          {winnerA && <Trophy className="w-6 h-6 text-[#E8A838]" aria-label="Vainqueur" />}
          <AvatarSvg avatar={teamA.avatar} clan={teamA.clan} size={84} showClanBadge label={teamA.name} />
          <p className="font-display font-bold text-[#FAF7F0] text-base sm:text-lg leading-tight">
            {teamA.name}
          </p>
          <p className="font-mono text-sm font-bold text-[#2E9E75] tabular-nums">
            {statsA.correctCount} bonne{statsA.correctCount > 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex flex-col items-center justify-center shrink-0">
          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-[#E8A838] flex items-center justify-center">
            <span className="font-display font-extrabold text-xl sm:text-2xl text-[#14221D]">VS</span>
          </div>
        </div>

        <div
          className={`flex flex-col items-center text-center gap-2.5 p-3 sm:p-4 rounded-xl border transition-opacity anim-vs-right ${
            winnerB
              ? 'bg-[#253B33] border-[#E8A838]'
              : showWinner && winnerA
                ? 'bg-[#14221D] border-[#FAF7F0]/8 opacity-60'
                : 'bg-[#14221D] border-[#FAF7F0]/10'
          }`}
        >
          {winnerB && <Trophy className="w-6 h-6 text-[#E8A838]" aria-label="Vainqueur" />}
          <AvatarSvg avatar={teamB.avatar} clan={teamB.clan} size={84} showClanBadge label={teamB.name} />
          <p className="font-display font-bold text-[#FAF7F0] text-base sm:text-lg leading-tight">
            {teamB.name}
          </p>
          <p className="font-mono text-sm font-bold text-[#2E9E75] tabular-nums">
            {statsB.correctCount} bonne{statsB.correctCount > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {showWinner && battle.winnerTeamId && (
        <div className="text-center text-sm text-[#B7C2BC] space-y-1">
          <p>
            Bonus de Battle : <strong className="text-[#E8A838] tabular-nums">+{battle.battleBonusPoints} pts</strong>
            {battle.winningReason === 'speed' && ' (départagé à la rapidité)'}
            {battle.winningReason === 'master' && ' (décision de l’animateur)'}
          </p>
          {battle.correctPredictors.length > 0 && (
            <p>
              Bon pronostic (+{battle.predictionBonusPoints} pts) :{' '}
              <strong className="text-[#2E9E75]">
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
