import { io, type Socket } from 'socket.io-client';
import type { AckResponse } from '../../../shared/types.ts';

function isValidServerUrl(raw: string): string | null {
  if (!/^https?:\/\//i.test(raw)) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname;
    if (!host) return null;
    if (host !== 'localhost' && !host.includes('.')) return null;
    if (/^0\.\d+\.\d+\.\d+$/.test(host)) return null;
    return raw.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function resolveServerUrl(): string {
  const configured = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim() || '';
  const valid = isValidServerUrl(configured);
  if (valid) {
    return valid;
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return 'http://localhost:3001';
}

export const SERVER_URL = resolveServerUrl();

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SERVER_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
      timeout: 12000,
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}

export function emitWithAck<T = unknown>(
  event: string,
  payload?: unknown,
  timeoutMs = 10000
): Promise<AckResponse<T>> {
  const socket = getSocket();
  return new Promise((resolve) => {
    if (!socket.connected) {
      resolve({
        ok: false,
        code: 'DISCONNECTED',
        error: 'Connexion au serveur interrompue. Nouvelle tentative en cours...',
      });
      return;
    }

    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({
          ok: false,
          code: 'TIMEOUT',
          error: 'Le serveur met trop de temps à répondre. Veuillez réessayer.',
        });
      }
    }, timeoutMs);

    socket.emit(event, payload, (response: AckResponse<T>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (response && typeof response.ok === 'boolean') {
        resolve(response);
      } else {
        resolve({ ok: false, code: 'INVALID_RESPONSE', error: 'Réponse serveur invalide.' });
      }
    });
  });
}
