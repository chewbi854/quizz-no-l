import React from 'react';
import { Volume2, VolumeX, Zap, ZapOff } from 'lucide-react';
import type { ConnectionState } from '../../hooks/useSocketConnection.ts';

interface AppHeaderProps {
  connectionStatus: ConnectionState;
  soundEnabled: boolean;
  reducedMotion: boolean;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onNavigateHome: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  connectionStatus,
  soundEnabled,
  reducedMotion,
  onToggleSound,
  onToggleReducedMotion,
  onNavigateHome,
}) => {
  const connectionLabel =
    connectionStatus === 'connected'
      ? 'En ligne'
      : connectionStatus === 'reconnecting'
        ? 'Reconnexion…'
        : 'Hors ligne';

  const dotColor =
    connectionStatus === 'connected'
      ? 'bg-[#10B981]'
      : connectionStatus === 'reconnecting'
        ? 'bg-[#F5B82E]'
        : 'bg-[#E1495E]';

  return (
    <header className="sticky top-0 z-30 border-b border-[#F8FAFC]/12 bg-[#0B1426]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 h-14">
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#F8FAFC] hover:text-[#F5B82E] transition-colors whitespace-nowrap shrink-0"
        >
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5B82E] text-[#0F1E3A] text-sm font-black"
            aria-hidden="true"
          >
            Q
          </span>
          <span>Quiz Battle</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {connectionStatus !== 'connected' && (
            <div
              className="flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 px-2 py-1 rounded-lg bg-[#16294F] border border-[#F8FAFC]/12"
              aria-live="polite"
            >
              <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
              <span>{connectionLabel}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-label={reducedMotion ? 'Activer les animations' : 'Couper les animations'}
            title={reducedMotion ? 'Animations coupées (cliquer pour activer)' : 'Animations actives (cliquer pour couper)'}
            className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border transition whitespace-nowrap shrink-0 ${
              reducedMotion
                ? 'bg-[#E1495E] border-[#E1495E] text-[#F8FAFC]'
                : 'bg-[#16294F] border-[#F8FAFC]/12 text-[#F8FAFC] hover:bg-[#1E3563]'
            }`}
          >
            {reducedMotion ? <ZapOff className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Couper les sons' : 'Activer les sons'}
            title={soundEnabled ? 'Couper les sons' : 'Activer les sons'}
            className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border transition whitespace-nowrap shrink-0 ${
              soundEnabled
                ? 'bg-[#16294F] border-[#F8FAFC]/12 text-[#F8FAFC] hover:bg-[#1E3563]'
                : 'bg-[#E1495E] border-[#E1495E] text-[#F8FAFC]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
