import React, { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Award, Crown, Medal } from 'lucide-react';
import type { PodiumStep, PublicTeam } from '../../../../shared/types.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';

interface PodiumViewProps {
  teams: PublicTeam[];
  step: PodiumStep;
  reducedMotion: boolean;
}

export const PodiumView: React.FC<PodiumViewProps> = ({ teams, step, reducedMotion }) => {
  const ranked = [...teams].sort((a, b) => a.rank - b.rank);
  const first = ranked[0];
  const second = ranked[1];
  const third = ranked[2];

  const firedStepRef = useRef<string>('');

  useEffect(() => {
    if (reducedMotion) return;
    if ((step === 'FIRST' || step === 'COMPLETE') && firedStepRef.current !== step) {
      firedStepRef.current = step;
      confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.55 },
        colors: ['#FFB547', '#24C8B5', '#6C4BEF', '#F16B73', '#FFFFFF'],
      });
      window.setTimeout(() => {
        confetti({
          particleCount: 65,
          angle: 60,
          spread: 55,
          origin: { x: 0, y: 0.7 },
          colors: ['#FFB547', '#24C8B5', '#FFFFFF'],
        });
        confetti({
          particleCount: 65,
          angle: 120,
          spread: 55,
          origin: { x: 1, y: 0.7 },
          colors: ['#6C4BEF', '#F16B73', '#FFB547'],
        });
      }, 350);
    }
  }, [step, reducedMotion]);

  const showThird = step === 'THIRD' || step === 'SECOND' || step === 'FIRST' || step === 'COMPLETE';
  const showSecond = step === 'SECOND' || step === 'FIRST' || step === 'COMPLETE';
  const showFirst = step === 'FIRST' || step === 'COMPLETE';

  return (
    <div className="rounded-3xl bg-[#251B4D] p-5 sm:p-8 border border-white/15 space-y-8 text-center">
      <div className="space-y-2">
        <p className="text-sm font-semibold text-[#FFB547]">Grande finale · Quiz Battle</p>
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
          {step === 'INTRO' && 'Place au podium final !'}
          {step === 'THIRD' && 'Médaille de bronze'}
          {step === 'SECOND' && 'Médaille d’argent'}
          {(step === 'FIRST' || step === 'COMPLETE') && 'Les grands champions !'}
        </h2>
      </div>

      {step === 'INTRO' && (
        <div className="py-10 space-y-3 anim-pop-in">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-[#FFB547]/20 flex items-center justify-center">
            <Crown className="w-10 h-10 text-[#FFB547]" />
          </div>
          <p className="text-[#C5BEDF] max-w-md mx-auto">
            Toutes les manches sont terminées. Roulement de tambour avant la révélation du classement final !
          </p>
        </div>
      )}

      {step !== 'INTRO' && (
        <div className="grid grid-cols-3 items-end gap-2 sm:gap-5 max-w-2xl mx-auto pt-4">
          {/* 2nd place */}
          <div className="flex flex-col items-center justify-end min-h-[220px] sm:min-h-[250px]">
            {showSecond && second ? (
              <div className="flex flex-col items-center gap-2 anim-fade-up w-full">
                <AvatarSvg avatar={second.avatar} clan={second.clan} size={74} showClanBadge label={second.name} />
                <p className="font-display font-bold text-white text-sm sm:text-base leading-tight truncate max-w-full">
                  {second.name}
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#E5E7EB] tabular-nums">
                  {second.score} pts
                </p>
                <div className="w-full h-24 sm:h-28 rounded-t-2xl bg-gradient-to-b from-[#CBD5E1] to-[#64748B] flex flex-col items-center justify-center text-[#1F1B2E] shadow-lg">
                  <Medal className="w-5 h-5" />
                  <span className="font-display font-extrabold text-2xl sm:text-3xl">2</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-24 rounded-t-2xl bg-white/5 border border-dashed border-white/15 flex items-center justify-center text-white/30 font-display text-2xl">
                2
              </div>
            )}
          </div>

          {/* 1st place */}
          <div className="flex flex-col items-center justify-end min-h-[260px] sm:min-h-[300px]">
            {showFirst && first ? (
              <div className="flex flex-col items-center gap-2 anim-pop-in w-full">
                <Crown className="w-8 h-8 text-[#FFB547]" aria-hidden="true" />
                <AvatarSvg avatar={first.avatar} clan={first.clan} size={96} showClanBadge label={first.name} />
                <p className="font-display font-extrabold text-white text-base sm:text-xl leading-tight truncate max-w-full">
                  {first.name}
                </p>
                <p className="font-mono text-sm sm:text-base font-bold text-[#FFB547] tabular-nums">
                  {first.score} pts
                </p>
                <div className="w-full h-32 sm:h-40 rounded-t-2xl bg-gradient-to-b from-[#FFD27D] to-[#E59829] flex flex-col items-center justify-center text-[#23194A] shadow-xl">
                  <span className="font-display font-extrabold text-3xl sm:text-4xl">1</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-32 rounded-t-2xl bg-white/5 border border-dashed border-white/15 flex items-center justify-center text-white/30 font-display text-3xl">
                1
              </div>
            )}
          </div>

          {/* 3rd place */}
          <div className="flex flex-col items-center justify-end min-h-[190px] sm:min-h-[220px]">
            {showThird && third ? (
              <div className="flex flex-col items-center gap-2 anim-fade-up w-full">
                <AvatarSvg avatar={third.avatar} clan={third.clan} size={64} showClanBadge label={third.name} />
                <p className="font-display font-bold text-white text-sm sm:text-base leading-tight truncate max-w-full">
                  {third.name}
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#E09B6B] tabular-nums">
                  {third.score} pts
                </p>
                <div className="w-full h-18 sm:h-22 rounded-t-2xl bg-gradient-to-b from-[#E5A372] to-[#9E5B32] flex flex-col items-center justify-center text-white shadow-lg">
                  <Award className="w-5 h-5" />
                  <span className="font-display font-extrabold text-2xl">3</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-18 rounded-t-2xl bg-white/5 border border-dashed border-white/15 flex items-center justify-center text-white/30 font-display text-2xl">
                3
              </div>
            )}
          </div>
        </div>
      )}

      {step === 'COMPLETE' && ranked.length > 3 && (
        <div className="max-w-lg mx-auto pt-4 border-t border-white/10 space-y-2 text-left">
          <h4 className="text-sm font-bold text-[#C5BEDF] text-center">Autres équipes</h4>
          {ranked.slice(3).map((team) => (
            <div key={team.id} className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-white/5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono font-bold text-[#C5BEDF] tabular-nums w-6">{team.rank}.</span>
                <AvatarSvg avatar={team.avatar} clan={team.clan} size={32} label={team.name} />
                <span className="font-semibold text-white truncate">{team.name}</span>
              </div>
              <span className="font-mono font-bold text-[#FFB547] tabular-nums shrink-0">{team.score} pts</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
