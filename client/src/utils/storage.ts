const MASTER_SESSION_KEY = 'qb_master_session_v1';
const REMOTE_SESSION_KEY = 'qb_remote_session_v1';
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

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (!lower) return true;
  if (lower === 'localhost') return false;
  if (!lower.includes('.')) return true;
  // Reject IPv6 literals or unroutable 0.x.x.x / loopback 127.x.x.x numeric hosts
  if (lower.startsWith('[') || lower.endsWith(']')) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    const octets = lower.split('.').map(Number);
    if (octets.some((n) => n > 255)) return true;
    // Block 0.0.0.0/8 (includes octal-coerced inputs like 060626 -> 0.0.97.150)
    if (octets[0] === 0) return true;
    // Allow private LAN IPv4 (192.168.x.x, 10.x.x.x, 172.16-31.x.x) only if typed explicitly
    const isPrivateLan =
      octets[0] === 10 ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168);
    return !isPrivateLan;
  }
  // Real domain names must end with an alphabetic TLD of at least 2 letters
  return !/\.[a-z]{2,}$/i.test(lower);
}

export function normalizePublicBaseUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Reject bare numeric strings (e.g. "060626") before URL() can coerce them to octal IPv4 ("0.0.97.150")
  const withoutProtocol = trimmed.replace(/^https?:\/\//i, '');
  const rawHostPort = withoutProtocol.split(/[/?#]/)[0] || '';
  const rawHost = rawHostPort.split(':')[0] || '';
  if (!rawHost) return null;
  if (rawHost.toLowerCase() !== 'localhost' && !rawHost.includes('.')) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isDisallowedHostname(parsed.hostname)) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function isAiStudioPreviewOrigin(origin: string): boolean {
  return /^https?:\/\/ais-(dev|pre)-/i.test(origin);
}

export function isLocalDevOrigin(origin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

export function resolveShareBaseUrl(options: {
  browserOrigin: string;
  customPublicUrl?: string;
  envPublicUrl?: string;
}): string {
  const validCustom = normalizePublicBaseUrl(options.customPublicUrl || '');
  const safeCustom = validCustom && !isAiStudioPreviewOrigin(validCustom) ? validCustom : '';

  const validEnv = normalizePublicBaseUrl(options.envPublicUrl || '');
  const safeEnv = validEnv && !isAiStudioPreviewOrigin(validEnv) ? validEnv : '';

  const browser = options.browserOrigin.trim();
  const browserIsPreview = Boolean(browser && isAiStudioPreviewOrigin(browser));
  const browserIsLocal = Boolean(browser && isLocalDevOrigin(browser));
  const validBrowser = browser && !browserIsPreview ? normalizePublicBaseUrl(browser) : null;

  // On a real deployed site (e.g. quizz-noell.netlify.app), trust the actual site origin unless
  // the host explicitly saved a valid custom domain override. Never let a broken env var override it.
  if (safeCustom) return safeCustom;
  if (validBrowser && !browserIsLocal) return validBrowser;
  if (safeEnv) return safeEnv;
  if (browser && browserIsLocal) return browser;
  return '';
}

export function savePublicAppUrl(url: string | null): void {
  try {
    const normalized = url ? normalizePublicBaseUrl(url) : null;
    if (!normalized || isAiStudioPreviewOrigin(normalized)) {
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
    if (!raw) return '';
    const normalized = normalizePublicBaseUrl(raw);
    if (!normalized || isAiStudioPreviewOrigin(normalized)) {
      // Purge any stale/corrupted saved URL (e.g. https://0.0.97.150)
      localStorage.removeItem(PUBLIC_APP_URL_KEY);
      return '';
    }
    return normalized;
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

export function saveRemoteSession(session: StoredMasterSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(REMOTE_SESSION_KEY);
    } else {
      localStorage.setItem(REMOTE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadRemoteSession(): StoredMasterSession | null {
  try {
    const parsed = safeParse<StoredMasterSession>(localStorage.getItem(REMOTE_SESSION_KEY));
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
