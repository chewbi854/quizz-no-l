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
    ? 'bg-[#1D2F28] border-[#FAF7F0]/18'
    : isCorrect
      ? 'bg-[#1A352B] border-[#2E9E75]'
      : 'bg-[#362022] border-[#D14B4B]';

  return (
    <div className={`rounded-2xl p-5 border-2 space-y-4 text-center anim-reveal-enter ${toneClass}`}>
      <div className="space-y-1.5">
        {isSkipped ? (
          <SkipForward className="w-10 h-10 mx-auto text-[#E8A838]" />
        ) : result ? (
          isCorrect ? (
            <CheckCircle2 className="w-11 h-11 mx-auto text-[#2E9E75]" />
          ) : didNotAnswer && closedReason === 'timeout' ? (
            <Clock className="w-11 h-11 mx-auto text-[#E8A838]" />
          ) : (
            <XCircle className="w-11 h-11 mx-auto text-[#E07A7A]" />
          )
        ) : (
          <Trophy className="w-10 h-10 mx-auto text-[#E8A838]" />
        )}

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FAF7F0]">
          {headline}
        </h2>

        {result && !isBattle && !isSkipped && (
          <div className="inline-flex flex-wrap items-center justify-center gap-2 pt-0.5">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-[#E8A838] tabular-nums">
              {result.totalEarned > 0 ? `+${result.totalEarned} pts` : '0 pt'}
            </span>
            {result.speedBonus > 0 && (
              <span className="text-xs font-bold text-[#2E9E75]">
                (dont +{result.speedBonus} rapidité)
              </span>
            )}
          </div>
        )}
      </div>

      <div className="rounded-xl bg-[#14221D] border border-[#FAF7F0]/10 p-3.5 space-y-1">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {me.rank === 1 ? (
            <Crown className="w-5 h-5 text-[#E8A838]" />
          ) : (
            <Trophy className="w-5 h-5 text-[#E8A838]" />
          )}
          <p className="font-display text-lg sm:text-xl font-extrabold text-[#FAF7F0]">
            Tu es <span className="text-[#E8A838]">{formatRankFr(me.rank)}</span>
          </p>
          {rankDelta !== 0 && (
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-bold ${
                rankDelta > 0 ? 'text-[#2E9E75]' : 'text-[#E07A7A]'
              }`}
            >
              {rankDelta > 0 ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
              {rankDelta > 0 ? `+${rankDelta}` : rankDelta}
            </span>
          )}
        </div>

        <p className="text-sm font-semibold text-[#FAF7F0] tabular-nums">
          <strong className="font-mono text-[#E8A838]">{me.score} pts</strong>
        </p>
        {standing.label && (
          <p className="text-xs sm:text-sm font-medium text-[#B7C2BC] leading-snug">
            {standing.label}
          </p>
        )}
      </div>
    </div>
  );
};
