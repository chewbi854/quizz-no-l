import React from 'react';
import { Volume2, VolumeX, Wind } from 'lucide-react';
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
      ? 'bg-[#2E9E75]'
      : connectionStatus === 'reconnecting'
        ? 'bg-[#E8A838]'
        : 'bg-[#D14B4B]';

  return (
    <header className="sticky top-0 z-30 border-b border-[#FAF7F0]/12 bg-[#0F1A16]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 h-14">
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#FAF7F0] hover:text-[#E8A838] transition-colors whitespace-nowrap shrink-0"
        >
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8A838] text-[#14221D] text-sm font-black"
            aria-hidden="true"
          >
            Q
          </span>
          <span>Quiz Battle</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {connectionStatus !== 'connected' && (
            <div
              className="flex items-center gap-1.5 text-xs font-semibold text-[#FAF7F0] whitespace-nowrap shrink-0 px-2 py-1 rounded-lg bg-[#1D2F28] border border-[#FAF7F0]/12"
              aria-live="polite"
            >
              <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
              <span>{connectionLabel}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-label={reducedMotion ? 'Activer les animations' : 'Réduire les animations'}
            title={reducedMotion ? 'Activer les animations' : 'Réduire les animations'}
            className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border transition whitespace-nowrap shrink-0 ${
              reducedMotion
                ? 'bg-[#E8A838] border-[#E8A838] text-[#14221D]'
                : 'bg-[#1D2F28] border-[#FAF7F0]/12 text-[#FAF7F0] hover:bg-[#253B33]'
            }`}
          >
            <Wind className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Couper les sons' : 'Activer les sons'}
            title={soundEnabled ? 'Couper les sons' : 'Activer les sons'}
            className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border transition whitespace-nowrap shrink-0 ${
              soundEnabled
                ? 'bg-[#1D2F28] border-[#FAF7F0]/12 text-[#FAF7F0] hover:bg-[#253B33]'
                : 'bg-[#D14B4B] border-[#D14B4B] text-[#FAF7F0]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
