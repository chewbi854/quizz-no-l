import React from 'react';
import { Flame, Target } from 'lucide-react';
import type { SpecialAward } from '../../../../shared/types.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';

interface SpecialAwardsPanelProps {
  awards: SpecialAward[];
  compact?: boolean;
}

export const SpecialAwardsPanel: React.FC<SpecialAwardsPanelProps> = ({
  awards,
  compact = false,
}) => {
  if (!awards || awards.length === 0) return null;

  return (
    <section
      aria-label="Prix spéciaux de la soirée"
      data-testid="special-awards-panel"
      className="space-y-3"
    >
      <p className="text-center text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-[#F5B82E]">
        Prix spéciaux de la soirée
      </p>

      <div
        className={`grid grid-cols-1 gap-3 ${
          awards.length > 1 && !compact ? 'sm:grid-cols-2' : ''
        }`}
      >
        {awards.map((award) => {
          const isStreak = award.id === 'best_streak';
          return (
            <div
              key={award.id}
              data-award-id={award.id}
              className={`rounded-2xl border p-4 flex items-center gap-3.5 anim-pop-in bg-[#0F1E3A] ${
                isStreak ? 'border-[#F5B82E]/60' : 'border-[#10B981]/60'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  isStreak
                    ? 'bg-[#F5B82E]/18 text-[#F5B82E]'
                    : 'bg-[#10B981]/18 text-[#10B981]'
                }`}
              >
                {isStreak ? <Flame className="w-6 h-6" /> : <Target className="w-6 h-6" />}
              </div>

              <AvatarSvg
                avatar={award.avatar}
                clan={award.clan}
                size={46}
                showClanBadge
                label={award.teamName}
              />

              <div className="min-w-0 flex-1 text-left">
                <p
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isStreak ? 'text-[#F5B82E]' : 'text-[#10B981]'
                  }`}
                >
                  {award.title}
                </p>
                <p className="font-display text-lg font-extrabold text-[#F8FAFC] truncate leading-tight">
                  {award.teamName}
                </p>
                <p className="text-xs font-semibold text-[#B8C7E0] truncate">
                  {award.valueLabel}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
