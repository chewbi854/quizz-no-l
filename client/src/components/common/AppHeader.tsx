import React from 'react';
import { Sparkles, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import type { ConnectionState } from '../../hooks/useSocketConnection.ts';

interface AppHeaderProps {
  connectionStatus: ConnectionState;
  soundEnabled: boolean;
  reducedMotion: boolean;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onNavigateHome: () => void;
  subtitle?: string;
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
      ? 'Connecté'
      : connectionStatus === 'reconnecting'
        ? 'Reconnexion...'
        : 'Hors ligne';

  const dotColor =
    connectionStatus === 'connected'
      ? 'bg-[#24C8B5]'
      : connectionStatus === 'reconnecting'
        ? 'bg-[#FFB547] animate-pulse'
        : 'bg-[#F16B73]';

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#251B4D]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 h-14">
        {/* Brand mark */}
        <button
          type="button"
          onClick={onNavigateHome}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white hover:text-[#24C8B5] transition-colors whitespace-nowrap shrink-0"
        >
          Quiz Battle
        </button>

        {/* Controls */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Genuine live Socket.IO connection indicator */}
          <div
            className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#C5BEDF] whitespace-nowrap shrink-0"
            aria-live="polite"
          >
            <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
            {connectionStatus === 'disconnected' ? (
              <WifiOff className="w-3.5 h-3.5 text-[#F16B73]" aria-hidden="true" />
            ) : (
              <Wifi className="w-3.5 h-3.5 text-[#C5BEDF]" aria-hidden="true" />
            )}
            <span>{connectionLabel}</span>
          </div>

          <span
            className={`sm:hidden w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`}
            role="status"
            aria-label={connectionLabel}
            title={connectionLabel}
          />

          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-label={reducedMotion ? 'Activer les animations' : 'Réduire les animations'}
            title={reducedMotion ? 'Activer les animations' : 'Réduire les animations'}
            className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl transition whitespace-nowrap shrink-0 ${
              reducedMotion
                ? 'bg-[#FFB547] text-[#23194A]'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Couper les sons' : 'Activer les sons'}
            title={soundEnabled ? 'Couper les sons' : 'Activer les sons'}
            className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl transition whitespace-nowrap shrink-0 ${
              soundEnabled
                ? 'bg-white/10 text-white hover:bg-white/20'
                : 'bg-[#F16B73] text-white'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
