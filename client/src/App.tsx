import React from 'react';
import { AppHeader } from './components/common/AppHeader.tsx';
import { usePreferences } from './hooks/usePreferences.ts';
import { useRoute } from './hooks/useRoute.ts';
import { useSocketConnection } from './hooks/useSocketConnection.ts';
import { HomePage } from './pages/HomePage.tsx';
import { MasterPage } from './pages/MasterPage.tsx';
import { PlayerPage } from './pages/PlayerPage.tsx';

export default function App() {
  const { route, navigate, queryParams } = useRoute();
  const { status, serverOffsetMs } = useSocketConnection();
  const { soundEnabled, reducedMotion, toggleSound, toggleReducedMotion } = usePreferences();

  const initialCode = (queryParams.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  return (
    <div className="min-h-screen studio-backdrop text-[#F8F7FC] flex flex-col">
      <AppHeader
        connectionStatus={status}
        soundEnabled={soundEnabled}
        reducedMotion={reducedMotion}
        onToggleSound={toggleSound}
        onToggleReducedMotion={toggleReducedMotion}
        onNavigateHome={() => navigate('/')}
      />

      <div className="flex-1">
        {route === '/maitre' ? (
          <MasterPage
            soundEnabled={soundEnabled}
            reducedMotion={reducedMotion}
            serverOffsetMs={serverOffsetMs}
            onNavigateHome={() => navigate('/')}
          />
        ) : route === '/inviter' ? (
          <PlayerPage
            initialCode={initialCode}
            soundEnabled={soundEnabled}
            reducedMotion={reducedMotion}
            serverOffsetMs={serverOffsetMs}
            onNavigateHome={() => navigate('/')}
          />
        ) : (
          <HomePage onNavigate={(to) => navigate(to)} />
        )}
      </div>
    </div>
  );
}
