import { useEffect } from 'react';

const RELOAD_GUARD_KEY = 'qb_last_auto_reload_build_v1';
const CHECK_INTERVAL_MS = 45_000;

function safeGetSessionItem(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetSessionItem(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in strict privacy modes
  }
}

function unregisterLegacyServiceWorkers(): void {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          registrations.forEach((reg) => {
            reg.unregister().catch(() => {});
          });
        })
        .catch(() => {});
    }
  } catch {
    // Ignore browsers without service worker access
  }
}

function forceFreshReload(targetBuildId: string): void {
  const alreadyReloadedFor = safeGetSessionItem(RELOAD_GUARD_KEY);
  if (alreadyReloadedFor === targetBuildId) {
    return;
  }
  safeSetSessionItem(RELOAD_GUARD_KEY, targetBuildId);
  window.location.reload();
}

/**
 * Ensures every browser (Chrome, Edge, Opera, Firefox, Safari/iOS) automatically
 * leaves stale cached bundles behind after a deployment without manual refresh.
 */
export function useBuildVersionSync(): void {
  useEffect(() => {
    unregisterLegacyServiceWorkers();

    const currentBuildId =
      typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.trim()
        ? __APP_BUILD_ID__.trim()
        : 'dev';

    // Handle Vite chunk-load failures when an old tab tries to fetch a deleted hashed asset
    const handlePreloadError = (event: Event) => {
      event.preventDefault();
      forceFreshReload(`preload-${Date.now()}`);
    };
    window.addEventListener('vite:preloadError', handlePreloadError);

    // Handle Safari/Firefox/Chrome back-forward cache (bfcache) restoration
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        if (currentBuildId !== 'dev') {
          void checkRemoteVersion();
        }
      }
    };
    window.addEventListener('pageshow', handlePageShow);

    let disposed = false;
    let inFlight = false;

    const checkRemoteVersion = async () => {
      if (disposed || inFlight || currentBuildId === 'dev') return;
      inFlight = true;
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: unknown };
        const remoteBuildId = typeof data?.buildId === 'string' ? data.buildId.trim() : '';
        if (remoteBuildId && remoteBuildId !== 'dev' && remoteBuildId !== currentBuildId) {
          forceFreshReload(remoteBuildId);
        }
      } catch {
        // Ignore transient offline errors
      } finally {
        inFlight = false;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteVersion();
      }
    };

    const handleOnline = () => {
      void checkRemoteVersion();
    };

    let intervalId = 0;
    if (currentBuildId !== 'dev') {
      void checkRemoteVersion();
      document.addEventListener('visibilitychange', handleVisibility);
      window.addEventListener('online', handleOnline);
      intervalId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void checkRemoteVersion();
        }
      }, CHECK_INTERVAL_MS);
    }

    return () => {
      disposed = true;
      window.removeEventListener('vite:preloadError', handlePreloadError);
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, []);
}
