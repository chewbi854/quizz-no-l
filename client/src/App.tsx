import React from 'react';
import { AppHeader } from './components/common/AppHeader.tsx';
import { useBuildVersionSync } from './hooks/useBuildVersionSync.ts';
import { usePreferences } from './hooks/usePreferences.ts';
import { useRoute } from './hooks/useRoute.ts';
import { useSocketConnection } from './hooks/useSocketConnection.ts';
import { HomePage } from './pages/HomePage.tsx';
import { MasterPage } from './pages/MasterPage.tsx';
import { PlayerPage } from './pages/PlayerPage.tsx';
import { RemotePage } from './pages/RemotePage.tsx';

export default function App() {
  useBuildVersionSync();
  const { route, navigate, queryParams, hashParams } = useRoute();
  const { status, serverOffsetMs } = useSocketConnection();
  const { soundEnabled, reducedMotion, toggleSound, toggleReducedMotion } = usePreferences();

  const initialCode = (
    hashParams.get('code') ||
    queryParams.get('code') ||
    ''
  )
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const initialKey = (hashParams.get('key') || queryParams.get('key') || '').trim();
  const autoCreate = queryParams.get('create') === '1';

  const isTvDisplay = route === '/maitre';

  return (
    <div className="min-h-screen studio-backdrop text-[#F8FAFC] flex flex-col">
      {!isTvDisplay && (
        <AppHeader
          connectionStatus={status}
          soundEnabled={soundEnabled}
          reducedMotion={reducedMotion}
          onToggleSound={toggleSound}
          onToggleReducedMotion={toggleReducedMotion}
          onNavigateHome={() => navigate('/')}
        />
      )}

      <div className="flex-1">
        {route === '/maitre' ? (
          <MasterPage
            autoCreate={autoCreate}
            connectionStatus={status}
            soundEnabled={soundEnabled}
            reducedMotion={reducedMotion}
            serverOffsetMs={serverOffsetMs}
          />
        ) : route === '/telecommande' ? (
          <RemotePage
            initialCode={initialCode}
            initialKey={initialKey}
            soundEnabled={soundEnabled}
            serverOffsetMs={serverOffsetMs}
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
