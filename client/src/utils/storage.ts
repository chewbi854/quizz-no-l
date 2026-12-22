const MASTER_SESSION_KEY = 'qb_master_session_v1';
const PLAYER_SESSION_KEY = 'qb_player_session_v1';
const PREFS_KEY = 'qb_prefs_v1';
const PUBLIC_APP_URL_KEY = 'qb_public_app_url_v1';

export interface StoredMasterSession {
  code: string;
  masterToken: string;
}

export interface StoredPlayerSession {
  code: string;
  teamId: string;
  teamToken: string;
}

export interface StoredPrefs {
  soundEnabled: boolean;
  reducedMotion: boolean;
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function normalizePublicBaseUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      if (parsed.hostname !== 'localhost') return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function isAiStudioPreviewOrigin(origin: string): boolean {
  return /^https?:\/\/ais-(dev|pre)-/i.test(origin);
}

export function savePublicAppUrl(url: string | null): void {
  try {
    const normalized = url ? normalizePublicBaseUrl(url) : null;
    if (!normalized) {
      localStorage.removeItem(PUBLIC_APP_URL_KEY);
    } else {
      localStorage.setItem(PUBLIC_APP_URL_KEY, normalized);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadPublicAppUrl(): string {
  try {
    const raw = localStorage.getItem(PUBLIC_APP_URL_KEY) || '';
    return normalizePublicBaseUrl(raw) || '';
  } catch {
    return '';
  }
}

export function saveMasterSession(session: StoredMasterSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(MASTER_SESSION_KEY);
    } else {
      localStorage.setItem(MASTER_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadMasterSession(): StoredMasterSession | null {
  try {
    const parsed = safeParse<StoredMasterSession>(localStorage.getItem(MASTER_SESSION_KEY));
    if (parsed?.code && parsed?.masterToken) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function savePlayerSession(session: StoredPlayerSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(PLAYER_SESSION_KEY);
    } else {
      localStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadPlayerSession(): StoredPlayerSession | null {
  try {
    const parsed = safeParse<StoredPlayerSession>(localStorage.getItem(PLAYER_SESSION_KEY));
    if (parsed?.code && parsed?.teamId && parsed?.teamToken) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function savePrefs(prefs: StoredPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export function loadPrefs(): StoredPrefs {
  try {
    const parsed = safeParse<StoredPrefs>(localStorage.getItem(PREFS_KEY));
    return {
      soundEnabled: typeof parsed?.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      reducedMotion:
        typeof parsed?.reducedMotion === 'boolean'
          ? parsed.reducedMotion
          : typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    };
  } catch {
    return { soundEnabled: true, reducedMotion: false };
  }
}
