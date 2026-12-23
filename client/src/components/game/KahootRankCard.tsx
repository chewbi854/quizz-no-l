import React from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Clock, Crown, SkipForward, Trophy, XCircle } from 'lucide-react';
import type { PublicTeam, TeamQuestionResult } from '../../../../shared/types.ts';
import { describeRankStanding, formatRankFr } from '../../utils/rank.ts';

interface KahootRankCardProps {
  me: PublicTeam;
  teams: PublicTeam[];
  result: TeamQuestionResult | null;
  isBattle: boolean;
  closedReason: 'manual' | 'timeout' | 'all_answered' | 'skipped' | null;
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

  const isSkipped = Boolean(result?.skipped || closedReason === 'skipped');
  const isCorrect = !isSkipped && Boolean(result?.isCorrect);
  const didNotAnswer = !isSkipped && (result ? result.selectedIndex === null : false);

  const headline = isSkipped
    ? 'Question passée'
    : !result
      ? 'Révélation de la Battle'
      : isCorrect
        ? 'Bonne réponse !'
        : didNotAnswer
          ? closedReason === 'timeout'
            ? 'Temps écoulé'
            : 'Aucune réponse'
          : 'Mauvaise réponse';

  const toneClass = isSkipped || !result
    ? 'bg-[#16294F] border-[#F8FAFC]/18'
    : isCorrect
      ? 'bg-[#1A352B] border-[#10B981]'
      : 'bg-[#3A1926] border-[#E1495E]';

  return (
    <div className={`rounded-2xl p-5 border-2 space-y-4 text-center anim-reveal-enter ${toneClass}`}>
      <div className="space-y-1.5">
        {isSkipped ? (
          <SkipForward className="w-10 h-10 mx-auto text-[#F5B82E]" />
        ) : result ? (
          isCorrect ? (
            <CheckCircle2 className="w-11 h-11 mx-auto text-[#10B981]" />
          ) : didNotAnswer && closedReason === 'timeout' ? (
            <Clock className="w-11 h-11 mx-auto text-[#F5B82E]" />
          ) : (
            <XCircle className="w-11 h-11 mx-auto text-[#FB7185]" />
          )
        ) : (
          <Trophy className="w-10 h-10 mx-auto text-[#F5B82E]" />
        )}

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F8FAFC]">
          {headline}
        </h2>

        {result && !isBattle && !isSkipped && (
          <div className="inline-flex flex-wrap items-center justify-center gap-2 pt-0.5">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-[#F5B82E] tabular-nums">
              {result.totalEarned > 0 ? `+${result.totalEarned} pts` : '0 pt'}
            </span>
            {result.speedBonus > 0 && (
              <span className="text-xs font-bold text-[#10B981]">
                (dont +{result.speedBonus} rapidité)
              </span>
            )}
          </div>
        )}
      </div>

      <div className="rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/10 p-3.5 space-y-1">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {me.rank === 1 ? (
            <Crown className="w-5 h-5 text-[#F5B82E]" />
          ) : (
            <Trophy className="w-5 h-5 text-[#F5B82E]" />
          )}
          <p className="font-display text-lg sm:text-xl font-extrabold text-[#F8FAFC]">
            Tu es <span className="text-[#F5B82E]">{formatRankFr(me.rank)}</span>
          </p>
          {rankDelta !== 0 && (
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                rankDelta > 0 ? 'text-[#10B981]' : 'text-[#FB7185]'
              }`}
            >
              {rankDelta > 0 ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
              {rankDelta > 0 ? `+${rankDelta}` : rankDelta}
            </span>
          )}
        </div>

        <p className="text-sm font-semibold text-[#F8FAFC] tabular-nums">
          <strong className="font-mono text-[#F5B82E]">{me.score} pts</strong>
        </p>
        {standing.label && (
          <p className="text-xs sm:text-sm font-medium text-[#B8C7E0] leading-snug">
            {standing.label}
          </p>
        )}
      </div>
    </div>
  );
};
