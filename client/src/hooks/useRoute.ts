import { useCallback, useEffect, useState } from 'react';

export type AppRoute = '/' | '/maitre' | '/inviter' | '/telecommande';

function normalizePath(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/maitre' || clean.startsWith('/maitre/')) return '/maitre';
  if (clean === '/telecommande' || clean.startsWith('/telecommande/')) return '/telecommande';
  if (clean === '/inviter' || clean.startsWith('/inviter/')) return '/inviter';
  return '/';
}

export function useRoute() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [search, setSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const [hash, setHash] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash : ''
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
      setSearch(window.location.search);
      setHash(window.location.hash);
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    const url = new URL(to, window.location.origin);
    if (replace) {
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    } else {
      window.history.pushState({}, '', url.pathname + url.search + url.hash);
    }
    setRoute(normalizePath(url.pathname));
    setSearch(url.search);
    setHash(url.hash);
    window.scrollTo({ top: 0 });
  }, []);

  const queryParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));

  return { route, navigate, queryParams, hashParams, search, hash };
}
