import http from 'node:http';
import cors from 'cors';
import express, { type Express } from 'express';
import { Server } from 'socket.io';
import { GameManager } from './gameManager.ts';
import { registerSocketHandlers } from './socketHandlers.ts';

function buildAllowedOrigins(): string[] {
  const configured = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);

  if (process.env.APP_URL) {
    configured.push(process.env.APP_URL.trim().replace(/\/+$/, '').toLowerCase());
  }

  return Array.from(new Set(configured));
}

export function createQuizBattleServer(): {
  app: Express;
  httpServer: http.Server;
  io: Server;
  manager: GameManager;
  dispose: () => void;
} {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  const allowedOrigins = buildAllowedOrigins();
  const isProd = process.env.NODE_ENV === 'production';

  const originChecker = (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) => {
    // Allow non-browser requests (health checks, curl) or same-origin requests
    if (!origin) return callback(null, true);
    const clean = origin.replace(/\/+$/, '').toLowerCase();
    if (allowedOrigins.includes('*') || allowedOrigins.includes(clean)) {
      return callback(null, true);
    }
    if (!isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(clean)) {
      return callback(null, true);
    }
    if (isProd && allowedOrigins.length === 0) {
      // Allow same-origin deployments when FRONTEND_URL is not configured separately
      return callback(null, true);
    }
    if (!isProd) {
      return callback(null, true);
    }
    return callback(new Error('Origine non autorisée par la politique CORS.'));
  };

  app.use(
    cors({
      origin: originChecker,
      methods: ['GET', 'POST'],
      credentials: false,
    })
  );

  const manager = new GameManager();

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'quiz-battle-server',
      uptimeSeconds: Math.round(process.uptime()),
      activeGames: manager.getActiveGameCount(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/version.json', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const buildId =
      process.env.COMMIT_REF ||
      process.env.BUILD_ID ||
      process.env.DEPLOY_ID ||
      'dev';
    res.status(200).json({ buildId });
  });

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: originChecker,
      methods: ['GET', 'POST'],
    },
    pingInterval: 15000,
    pingTimeout: 20000,
    transports: ['websocket', 'polling'],
  });

  const handlers = registerSocketHandlers(io, manager);

  const dispose = () => {
    handlers.dispose();
    manager.dispose();
  };

  return { app, httpServer, io, manager, dispose };
}
