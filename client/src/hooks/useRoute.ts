import { useCallback, useEffect, useState } from 'react';

export type AppRoute = '/' | '/maitre' | '/inviter';

function normalizePath(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/maitre' || clean.startsWith('/maitre/')) return '/maitre';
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

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
      setSearch(window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    const url = new URL(to, window.location.origin);
    if (replace) {
      window.history.replaceState({}, '', url.pathname + url.search);
    } else {
      window.history.pushState({}, '', url.pathname + url.search);
    }
    setRoute(normalizePath(url.pathname));
    setSearch(url.search);
    window.scrollTo({ top: 0 });
  }, []);

  const queryParams = new URLSearchParams(search);

  return { route, navigate, queryParams, search };
}
