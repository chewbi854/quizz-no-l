import React from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Clock, Crown, Trophy, XCircle } from 'lucide-react';
import type { PublicTeam, TeamQuestionResult } from '../../../../shared/types.ts';
import { describeRankStanding, formatRankFr } from '../../utils/rank.ts';

interface KahootRankCardProps {
  me: PublicTeam;
  teams: PublicTeam[];
  result: TeamQuestionResult | null;
  isBattle: boolean;
  closedReason: 'manual' | 'timeout' | 'all_answered' | null;
}

export const KahootRankCard: React.FC<KahootRankCardProps> = ({
  me,
  teams,
  result,
  isBattle,
  closedReason,
}) => {
  const standing = describeRankStanding(me, teams);
  const rankDelta = me.previousRank > 0 ? me.previousRank - me.rank : 0;

  const isCorrect = Boolean(result?.isCorrect);
  const didNotAnswer = result ? result.selectedIndex === null : false;
  const headline = !result
    ? 'Révélation de la Battle'
    : isCorrect
      ? 'Bonne réponse !'
      : didNotAnswer
        ? closedReason === 'timeout'
          ? 'Temps écoulé !'
          : 'Aucune réponse'
        : 'Mauvaise réponse';

  const toneClass = !result
    ? 'bg-[#251B4D] border-white/15'
    : isCorrect
      ? 'bg-gradient-to-br from-[#24C8B5]/30 via-[#251B4D] to-[#251B4D] border-[#24C8B5]'
      : 'bg-gradient-to-br from-[#F16B73]/30 via-[#251B4D] to-[#251B4D] border-[#F16B73]';

  return (
    <div className={`rounded-3xl p-5 sm:p-6 border-2 shadow-xl space-y-4 text-center anim-reveal-enter ${toneClass}`}>
      <div className="space-y-1.5">
        {result ? (
          isCorrect ? (
            <CheckCircle2 className="w-12 h-12 mx-auto text-[#24C8B5]" />
          ) : didNotAnswer && closedReason === 'timeout' ? (
            <Clock className="w-12 h-12 mx-auto text-[#FFB547]" />
          ) : (
            <XCircle className="w-12 h-12 mx-auto text-[#F16B73]" />
          )
        ) : (
          <Trophy className="w-11 h-11 mx-auto text-[#FFB547]" />
        )}

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
          {headline}
        </h2>

        {result && !isBattle && (
          <div className="inline-flex flex-wrap items-center justify-center gap-2 pt-0.5">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-[#FFB547] tabular-nums">
              {result.totalEarned > 0 ? `+${result.totalEarned} pts` : '0 pt'}
            </span>
            {result.speedBonus > 0 && (
              <span className="text-xs font-bold text-[#24C8B5]">
                (dont +{result.speedBonus} rapidité)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Kahoot-style live position & gap card */}
      <div className="rounded-2xl bg-[#1A1238]/85 border border-white/10 p-4 space-y-1.5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {me.rank === 1 ? (
            <Crown className="w-5 h-5 text-[#FFB547]" />
          ) : (
            <Trophy className="w-5 h-5 text-[#FFB547]" />
          )}
          <p className="font-display text-lg sm:text-xl font-extrabold text-white">
            Tu es à la{' '}
            <span className="text-[#FFB547]">{formatRankFr(me.rank)} place</span>
          </p>
          {rankDelta !== 0 && (
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                rankDelta > 0 ? 'text-[#24C8B5]' : 'text-[#F16B73]'
              }`}
            >
              {rankDelta > 0 ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
              {rankDelta > 0 ? `+${rankDelta}` : rankDelta}
            </span>
          )}
        </div>

        <p className="text-sm font-semibold text-[#E8E3FA] tabular-nums">
          avec <strong className="font-mono text-[#24C8B5]">{me.score} pts</strong>
        </p>
        {standing.label && (
          <p className="text-xs sm:text-sm font-semibold text-[#C5BEDF] leading-snug">
            {standing.label}
          </p>
        )}
      </div>
    </div>
  );
};
