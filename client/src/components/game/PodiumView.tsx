import React, { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Award, Crown, Medal } from 'lucide-react';
import type { PodiumStep, PublicTeam } from '../../../../shared/types.ts';
import { AvatarSvg } from '../avatar/AvatarSvg.tsx';
import { AnimatedScore } from './AnimatedScore.tsx';

interface PodiumViewProps {
  teams: PublicTeam[];
  step: PodiumStep;
  reducedMotion: boolean;
}

const MemoAvatar = React.memo(AvatarSvg);

export const PodiumView: React.FC<PodiumViewProps> = ({ teams, step, reducedMotion }) => {
  const ranked = [...teams].sort((a, b) => a.rank - b.rank);
  const first = ranked[0];
  const second = ranked[1];
  const third = ranked[2];

  const firedStepRef = useRef<string>('');
  const prevStepRef = useRef<PodiumStep>(step);

  // Stagger pillars smoothly when jumping straight to COMPLETE, otherwise animate newly revealed step immediately
  const jumpedToComplete = step === 'COMPLETE' && prevStepRef.current === 'INTRO';
  const isInitialComplete = step === 'COMPLETE' && firedStepRef.current === '';

  useEffect(() => {
    prevStepRef.current = step;
  }, [step]);

  useEffect(() => {
    if (reducedMotion) return;
    const timers: number[] = [];

    if ((step === 'FIRST' || step === 'COMPLETE') && firedStepRef.current !== step) {
      firedStepRef.current = step;
      const launchDelay = step === 'COMPLETE' ? 1400 : 300;

      timers.push(
        window.setTimeout(() => {
          confetti({
            particleCount: 110,
            spread: 85,
            startVelocity: 42,
            origin: { y: 0.52 },
            colors: ['#F5B82E', '#FFFFFF', '#2563EB', '#E1495E', '#10B981'],
          });
        }, launchDelay)
      );

      timers.push(
        window.setTimeout(() => {
          confetti({
            particleCount: 60,
            angle: 60,
            spread: 55,
            startVelocity: 46,
            origin: { x: 0, y: 0.72 },
            colors: ['#F5B82E', '#F8FAFC', '#10B981'],
          });
          confetti({
            particleCount: 60,
            angle: 120,
            spread: 55,
            startVelocity: 46,
            origin: { x: 1, y: 0.72 },
            colors: ['#E1495E', '#F5B82E', '#2563EB'],
          });
        }, launchDelay + 360)
      );
    }

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [step, reducedMotion]);

  const showThird = step === 'THIRD' || step === 'SECOND' || step === 'FIRST' || step === 'COMPLETE';
  const showSecond = step === 'SECOND' || step === 'FIRST' || step === 'COMPLETE';
  const showFirst = step === 'FIRST' || step === 'COMPLETE';

  const shouldCascade = jumpedToComplete || isInitialComplete;
  const thirdDelayMs = shouldCascade ? 0 : 0;
  const secondDelayMs = shouldCascade ? 550 : 0;
  const firstDelayMs = shouldCascade ? 1100 : 0;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#16294F] p-5 sm:p-8 border border-[#F8FAFC]/14 min-h-[430px] sm:min-h-[490px] flex flex-col justify-center space-y-8 text-center shadow-[0_18px_48px_rgba(6,12,28,0.45)]">
      {/* Studio spotlight glow behind the podium */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[340px] rounded-full ${
          showFirst || step === 'INTRO' ? 'anim-spotlight' : ''
        }`}
        style={{
          background: showFirst
            ? 'radial-gradient(circle, rgba(245,184,46,0.34) 0%, rgba(245,184,46,0.08) 45%, rgba(22,41,79,0) 72%)'
            : 'radial-gradient(circle, rgba(59,130,246,0.28) 0%, rgba(22,41,79,0) 70%)',
        }}
      />

      <div className="relative z-10 space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#F5B82E]">
          Grande finale · Quiz Battle
        </p>
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F8FAFC] anim-pop-in" key={step}>
          {step === 'INTRO' && 'Place au podium final'}
          {step === 'THIRD' && 'Médaille de bronze'}
          {step === 'SECOND' && 'Médaille d’argent'}
          {(step === 'FIRST' || step === 'COMPLETE') && 'Les grands champions !'}
        </h2>
      </div>

      {step === 'INTRO' && (
        <div className="relative z-10 py-10 space-y-4 anim-pop-in">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-[#F5B82E]/18 border border-[#F5B82E]/40 flex items-center justify-center anim-crown-land">
            <div className="anim-crown-float" style={{ animationDelay: '1200ms' }}>
              <Crown className="w-10 h-10 text-[#F5B82E]" />
            </div>
          </div>
          <p className="text-[#B8C7E0] max-w-md mx-auto text-base sm:text-lg">
            Toutes les manches sont terminées. Roulement de tambour avant la révélation !
          </p>
        </div>
      )}

      {step !== 'INTRO' && (
        <div className="relative z-10 grid grid-cols-3 items-end gap-2 sm:gap-5 max-w-2xl mx-auto pt-4">
          {/* 2nd Place (Silver) */}
          <div className="flex flex-col items-center justify-end min-h-[225px] sm:min-h-[260px]">
            {showSecond && second ? (
              <div className="flex flex-col items-center gap-2 w-full">
                <div
                  className="flex flex-col items-center gap-1.5 w-full anim-podium-avatar"
                  style={{ animationDelay: `${secondDelayMs + 180}ms` }}
                >
                  <MemoAvatar avatar={second.avatar} clan={second.clan} size={74} showClanBadge label={second.name} />
                  <p className="font-display font-bold text-[#F8FAFC] text-sm sm:text-base leading-tight truncate max-w-full">
                    {second.name}
                  </p>
                  <p className="font-mono text-xs sm:text-sm font-extrabold text-[#E2E8F0] tabular-nums">
                    <AnimatedScore
                      from={0}
                      to={second.score}
                      durationMs={1500}
                      delayMs={secondDelayMs + 220}
                      active={!reducedMotion}
                    />{' '}
                    pts
                  </p>
                </div>
                <div
                  className="relative overflow-hidden gpu-clip w-full h-24 sm:h-30 rounded-t-xl flex flex-col items-center justify-center text-[#0B1426] anim-podium-rise shadow-[0_-8px_24px_rgba(203,213,225,0.22)]"
                  style={{
                    background: 'linear-gradient(180deg, #E2E8F0 0%, #94A3B8 100%)',
                    animationDelay: `${secondDelayMs}ms`,
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 anim-sheen"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%)',
                      animationDelay: `${secondDelayMs + 600}ms`,
                    }}
                  />
                  <Medal className="relative z-10 w-5 h-5" />
                  <span className="relative z-10 font-display font-extrabold text-2xl sm:text-3xl">2</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-24 sm:h-30 rounded-t-xl bg-[#0F1E3A] border border-dashed border-[#F8FAFC]/18 flex items-center justify-center text-[#F8FAFC]/30 font-display text-2xl">
                2
              </div>
            )}
          </div>

          {/* 1st Place (Gold Champion) */}
          <div className="flex flex-col items-center justify-end min-h-[270px] sm:min-h-[325px]">
            {showFirst && first ? (
              <div className="flex flex-col items-center gap-2 w-full">
                <div
                  className="anim-crown-land"
                  style={{ animationDelay: `${firstDelayMs + 500}ms` }}
                >
                  <div
                    className="anim-crown-float"
                    style={{ animationDelay: `${firstDelayMs + 1700}ms` }}
                  >
                    <Crown className="w-9 h-9 text-[#F5B82E] drop-shadow-[0_4px_12px_rgba(245,184,46,0.55)]" aria-hidden="true" />
                  </div>
                </div>
                <div
                  className="flex flex-col items-center gap-1.5 w-full anim-podium-avatar"
                  style={{ animationDelay: `${firstDelayMs + 180}ms` }}
                >
                  <MemoAvatar avatar={first.avatar} clan={first.clan} size={94} showClanBadge label={first.name} />
                  <p className="font-display font-extrabold text-[#F8FAFC] text-base sm:text-xl leading-tight truncate max-w-full">
                    {first.name}
                  </p>
                  <p className="font-mono text-sm sm:text-lg font-extrabold text-[#F5B82E] tabular-nums">
                    <AnimatedScore
                      from={0}
                      to={first.score}
                      durationMs={1750}
                      delayMs={firstDelayMs + 260}
                      active={!reducedMotion}
                    />{' '}
                    pts
                  </p>
                </div>
                <div
                  className="relative overflow-hidden gpu-clip w-full h-34 sm:h-44 rounded-t-xl flex flex-col items-center justify-center text-[#0B1426] anim-podium-rise shadow-[0_-10px_34px_rgba(245,184,46,0.38)]"
                  style={{
                    background: 'linear-gradient(180deg, #FCD34D 0%, #F59E0B 100%)',
                    animationDelay: `${firstDelayMs}ms`,
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 anim-sheen"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.68) 50%, transparent 100%)',
                      animationDelay: `${firstDelayMs + 500}ms`,
                    }}
                  />
                  <span className="relative z-10 font-display font-extrabold text-4xl sm:text-5xl">1</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-34 sm:h-44 rounded-t-xl bg-[#0F1E3A] border border-dashed border-[#F8FAFC]/18 flex items-center justify-center text-[#F8FAFC]/30 font-display text-3xl">
                1
              </div>
            )}
          </div>

          {/* 3rd Place (Bronze) */}
          <div className="flex flex-col items-center justify-end min-h-[195px] sm:min-h-[225px]">
            {showThird && third ? (
              <div className="flex flex-col items-center gap-2 w-full">
                <div
                  className="flex flex-col items-center gap-1.5 w-full anim-podium-avatar"
                  style={{ animationDelay: `${thirdDelayMs + 180}ms` }}
                >
                  <MemoAvatar avatar={third.avatar} clan={third.clan} size={64} showClanBadge label={third.name} />
                  <p className="font-display font-bold text-[#F8FAFC] text-sm sm:text-base leading-tight truncate max-w-full">
                    {third.name}
                  </p>
                  <p className="font-mono text-xs sm:text-sm font-extrabold text-[#F0A06A] tabular-nums">
                    <AnimatedScore
                      from={0}
                      to={third.score}
                      durationMs={1350}
                      delayMs={thirdDelayMs + 200}
                      active={!reducedMotion}
                    />{' '}
                    pts
                  </p>
                </div>
                <div
                  className="relative overflow-hidden gpu-clip w-full h-18 sm:h-22 rounded-t-xl flex flex-col items-center justify-center text-[#F8FAFC] anim-podium-rise shadow-[0_-6px_18px_rgba(217,119,6,0.28)]"
                  style={{
                    background: 'linear-gradient(180deg, #E2945D 0%, #B45309 100%)',
                    animationDelay: `${thirdDelayMs}ms`,
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 anim-sheen"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.45) 50%, transparent 100%)',
                      animationDelay: `${thirdDelayMs + 650}ms`,
                    }}
                  />
                  <Award className="relative z-10 w-5 h-5" />
                  <span className="relative z-10 font-display font-extrabold text-2xl">3</span>
                </div>
              </div>
            ) : (
              <div className="w-full h-18 sm:h-22 rounded-t-xl bg-[#0F1E3A] border border-dashed border-[#F8FAFC]/18 flex items-center justify-center text-[#F8FAFC]/30 font-display text-2xl">
                3
              </div>
            )}
          </div>
        </div>
      )}

      {step === 'COMPLETE' && ranked.length > 3 && (
        <div
          className="relative z-10 max-w-lg mx-auto pt-4 border-t border-[#F8FAFC]/12 space-y-2 text-left anim-fade-up"
          style={{ animationDelay: '1650ms' }}
        >
          <h4 className="text-sm font-bold text-[#B8C7E0] text-center">Autres équipes</h4>
          {ranked.slice(3).map((team) => (
            <div key={team.id} className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono font-bold text-[#B8C7E0] tabular-nums w-6">{team.rank}.</span>
                <MemoAvatar avatar={team.avatar} clan={team.clan} size={32} label={team.name} />
                <span className="font-semibold text-[#F8FAFC] truncate">{team.name}</span>
              </div>
              <span className="font-mono font-bold text-[#F5B82E] tabular-nums shrink-0">{team.score} pts</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
