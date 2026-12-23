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
    let followupTimer: number | undefined;

    if ((step === 'FIRST' || step === 'COMPLETE') && firedStepRef.current !== step) {
      firedStepRef.current = step;
      confetti({
        particleCount: 95,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#E8A838', '#FAF7F0', '#2E9E75', '#D14B4B'],
      });
      followupTimer = window.setTimeout(() => {
        confetti({
          particleCount: 50,
          angle: 60,
          spread: 50,
          origin: { x: 0, y: 0.7 },
          colors: ['#E8A838', '#FAF7F0', '#2E9E75'],
        });
        confetti({
          particleCount: 50,
          angle: 120,
          spread: 50,
          origin: { x: 1, y: 0.7 },
          colors: ['#D14B4B', '#E8A838', '#FAF7F0'],
        });
      }, 320);
    }

    return () => {
      if (followupTimer !== undefined) {
        window.clearTimeout(followupTimer);
      }
    };
  }, [step, reducedMotion]);

  const showThird = step === 'THIRD' || step === 'SECOND' || step === 'FIRST' || step === 'COMPLETE';
  const showSecond = step === 'SECOND' || step === 'FIRST' || step === 'COMPLETE';
  const showFirst = step === 'FIRST' || step === 'COMPLETE';

  return (
    <div className="rounded-2xl bg-[#1D2F28] p-5 sm:p-8 border border-[#FAF7F0]/14 space-y-8 text-center">
      <div className="space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E8A838]">
          Grande finale · Quiz Battle
        </p>
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#FAF7F0]">
          {step === 'INTRO' && 'Place au podium final'}
          {step === 'THIRD' && 'Médaille de bronze'}
          {step === 'SECOND' && 'Médaille d’argent'}
          {(step === 'FIRST' || step === 'COMPLETE') && 'Les grands champions !'}
        </h2>
      </div>

      {step === 'INTRO' && (
        <div className="py-10 space-y-3 anim-pop-in">
          <div className="w-18 h-18 mx-auto rounded-2xl bg-[#E8A838]/18 flex items-center justify-center">
            <Crown className="w-9 h-9 text-[#E8A838]" />
          </div>
          <p className="text-[#B7C2BC] max-w-md mx-auto">
            Toutes les manches sont terminées. Roulement de tambour avant la révélation !
          </p>
        </div>
      )}

      {step !== 'INTRO' && (
        <div className="grid grid-cols-3 items-end gap-2 sm:gap-5 max-w-2xl mx-auto pt-4">
          <div className="flex flex-col items-center justify-end min-h-[210px] sm:min-h-[240px]">
            {showSecond && second ? (
              <div className="flex flex-col items-center gap-2 anim-fade-up w-full">
                <AvatarSvg avatar={second.avatar} clan={second.clan} size={72} showClanBadge label={second.name} />
                <p className="font-display font-bold text-[#FAF7F0] text-sm sm:text-base leading-tight truncate max-w-full">
                  {second.name}
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#E2E8F0] tabular-nums">
                  {second.score} pts
                </p>
                <div className="w-full h-24 sm:h-28 rounded-t-xl bg-[#CBD5E1] flex flex-col items-center justify-center text-[#14221D]">
                  <Medal className="w-5 h-5" />
                  <span className="font-display font-extrabold text-2xl sm:text-3xl">2</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-24 rounded-t-xl bg-[#14221D] border border-dashed border-[#FAF7F0]/15 flex items-center justify-center text-[#FAF7F0]/30 font-display text-2xl">
                2
              </div>
            )}
          </div>

          <div className="flex flex-col items-center justify-end min-h-[250px] sm:min-h-[290px]">
            {showFirst && first ? (
              <div className="flex flex-col items-center gap-2 anim-pop-in w-full">
                <Crown className="w-8 h-8 text-[#E8A838]" aria-hidden="true" />
                <AvatarSvg avatar={first.avatar} clan={first.clan} size={92} showClanBadge label={first.name} />
                <p className="font-display font-extrabold text-[#FAF7F0] text-base sm:text-xl leading-tight truncate max-w-full">
                  {first.name}
                </p>
                <p className="font-mono text-sm sm:text-base font-bold text-[#E8A838] tabular-nums">
                  {first.score} pts
                </p>
                <div className="w-full h-32 sm:h-40 rounded-t-xl bg-[#E8A838] flex flex-col items-center justify-center text-[#14221D]">
                  <span className="font-display font-extrabold text-3xl sm:text-4xl">1</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-32 rounded-t-xl bg-[#14221D] border border-dashed border-[#FAF7F0]/15 flex items-center justify-center text-[#FAF7F0]/30 font-display text-3xl">
                1
              </div>
            )}
          </div>

          <div className="flex flex-col items-center justify-end min-h-[185px] sm:min-h-[210px]">
            {showThird && third ? (
              <div className="flex flex-col items-center gap-2 anim-fade-up w-full">
                <AvatarSvg avatar={third.avatar} clan={third.clan} size={62} showClanBadge label={third.name} />
                <p className="font-display font-bold text-[#FAF7F0] text-sm sm:text-base leading-tight truncate max-w-full">
                  {third.name}
                </p>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#D99164] tabular-nums">
                  {third.score} pts
                </p>
                <div className="w-full h-18 sm:h-22 rounded-t-xl bg-[#C27848] flex flex-col items-center justify-center text-[#FAF7F0]">
                  <Award className="w-5 h-5" />
                  <span className="font-display font-extrabold text-2xl">3</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-18 rounded-t-xl bg-[#14221D] border border-dashed border-[#FAF7F0]/15 flex items-center justify-center text-[#FAF7F0]/30 font-display text-2xl">
                3
              </div>
            )}
          </div>
        </div>
      )}

      {step === 'COMPLETE' && ranked.length > 3 && (
        <div className="max-w-lg mx-auto pt-4 border-t border-[#FAF7F0]/12 space-y-2 text-left">
          <h4 className="text-sm font-bold text-[#B7C2BC] text-center">Autres équipes</h4>
          {ranked.slice(3).map((team) => (
            <div key={team.id} className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-[#14221D] border border-[#FAF7F0]/8">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono font-bold text-[#B7C2BC] tabular-nums w-6">{team.rank}.</span>
                <AvatarSvg avatar={team.avatar} clan={team.clan} size={32} label={team.name} />
                <span className="font-semibold text-[#FAF7F0] truncate">{team.name}</span>
              </div>
              <span className="font-mono font-bold text-[#E8A838] tabular-nums shrink-0">{team.score} pts</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
