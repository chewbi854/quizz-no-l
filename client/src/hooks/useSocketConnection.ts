import { useEffect, useState } from 'react';
import { getSocket } from '../services/socket.ts';

export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export function useSocketConnection() {
  const [status, setStatus] = useState<ConnectionState>(() =>
    getSocket().connected ? 'connected' : 'reconnecting'
  );
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => setStatus('connected');
    const onDisconnect = () => setStatus('disconnected');
    const onReconnectAttempt = () => setStatus('reconnecting');
    const onConnectError = () => setStatus('reconnecting');

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.on('connect_error', onConnectError);

    // Sync immediately in case the singleton socket connected between initial render and effect mount
    setStatus(socket.connected ? 'connected' : 'reconnecting');

    const ping = () => {
      if (!socket.connected) return;
      const startPerf = performance.now();
      const startWall = Date.now();
      socket.emit('heartbeat:ping', null, (res?: { ok?: boolean; data?: { serverTime?: number } }) => {
        const rtt = performance.now() - startPerf;
        setLatencyMs(Math.round(rtt));
        const serverTime = res?.data?.serverTime;
        if (typeof serverTime === 'number') {
          setServerOffsetMs(serverTime - (startWall + rtt / 2));
        }
      });
    };

    ping();
    const interval = window.setInterval(ping, 15000);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.off('connect_error', onConnectError);
      window.clearInterval(interval);
    };
  }, []);

  return { status, latencyMs, serverOffsetMs };
}
