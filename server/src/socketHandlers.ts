import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import type { AckResponse, PodiumStep } from '../../shared/types.ts';
import { GameError, GameManager } from './gameManager.ts';
import { SlidingRateLimiter } from './rateLimiter.ts';
import {
  adjustScoreSchema,
  joinTeamSchema,
  masterAuthSchema,
  roomCodeSchema,
  settingsUpdateSchema,
  submitAnswerSchema,
  submitPredictionSchema,
  teamAuthSchema,
} from './validation.ts';

function getClientIpKey(socket: Socket): string {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return socket.handshake.address || socket.id;
}

function formatError(err: unknown): AckResponse {
  if (err instanceof GameError) {
    return { ok: false, code: err.code, error: err.message };
  }
  if (err instanceof z.ZodError) {
    const first = err.issues[0];
    return { ok: false, code: 'VALIDATION_ERROR', error: first?.message || 'Données invalides.' };
  }
  console.error('[QuizBattle Socket Error]', err);
  return { ok: false, code: 'SERVER_ERROR', error: 'Erreur interne du serveur.' };
}

function safeAck<T>(ack: unknown, response: AckResponse<T>): void {
  if (typeof ack === 'function') {
    ack(response);
  }
}

export function registerSocketHandlers(io: Server, manager: GameManager): { dispose: () => void } {
  const lookupLimiter = new SlidingRateLimiter(20, 60_000);
  const actionLimiter = new SlidingRateLimiter(90, 10_000);

  const pruneTimer = setInterval(() => {
    lookupLimiter.prune();
    actionLimiter.prune();
    manager.pruneExpiredGames();
  }, 5 * 60_000);
  pruneTimer.unref?.();

  function emitGameUpdate(code: string): void {
    if (!manager.hasGame(code)) return;

    const remoteIds = new Set(manager.getRemoteSocketIds(code));
    const displayIds = new Set(manager.getDisplaySocketIds(code));
    const masterState = manager.getMasterState(code);
    const displayState = manager.getPublicState(code);

    for (const sid of remoteIds) {
      io.to(sid).emit('game:masterState', masterState);
    }

    for (const sid of displayIds) {
      io.to(sid).emit('game:displayState', displayState);
    }

    const legacyMasterSocketId = manager.getMasterSocketId(code);
    if (legacyMasterSocketId && !remoteIds.has(legacyMasterSocketId) && !displayIds.has(legacyMasterSocketId)) {
      io.to(legacyMasterSocketId).emit('game:masterState', masterState);
    }

    for (const { teamId, socketId } of manager.getTeamSockets(code)) {
      io.to(socketId).emit('game:state', manager.getPublicState(code, teamId));
    }
  }

  manager.setAutoTransitionHandler((code) => {
    if (manager.hasGame(code)) {
      emitGameUpdate(code);
    }
  });

  io.on('connection', (socket: Socket) => {
    const clientKey = getClientIpKey(socket);

    socket.on('game:checkCode', (payload: unknown, ack?: unknown) => {
      try {
        if (!lookupLimiter.allow(`check:${clientKey}`)) {
          return safeAck(ack, {
            ok: false,
            code: 'RATE_LIMIT',
            error: 'Trop de tentatives. Patientez une minute avant de réessayer.',
          });
        }
        const parsed = z.object({ code: roomCodeSchema }).parse(payload);
        if (!manager.hasGame(parsed.code)) {
          return safeAck(ack, {
            ok: false,
            code: 'GAME_NOT_FOUND',
            error: 'Aucune partie trouvée avec ce code.',
          });
        }
        const state = manager.getPublicState(parsed.code);
        return safeAck(ack, {
          ok: true,
          data: {
            code: state.code,
            registrationOpen: state.registrationOpen,
            started: state.started,
            teamCount: state.teams.length,
          },
        });
      } catch (err) {
        return safeAck(ack, formatError(err));
      }
    });

    socket.on('master:createGame', (_payload: unknown, ack?: unknown) => {
      try {
        if (!actionLimiter.allow(`create:${clientKey}`)) {
          return safeAck(ack, { ok: false, code: 'RATE_LIMIT', error: 'Trop de créations rapides.' });
        }
        const result = manager.createGame(socket.id);
        socket.join(`master:${result.code}`);
        safeAck(ack, { ok: true, data: result });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:reconnect', (payload: unknown, ack?: unknown) => {
      try {
        if (!lookupLimiter.allow(`mrec:${clientKey}`)) {
          return safeAck(ack, { ok: false, code: 'RATE_LIMIT', error: 'Trop de tentatives.' });
        }
        const parsed = masterAuthSchema.parse(payload);
        const state = manager.reconnectMaster(parsed.code, parsed.masterToken, socket.id);
        socket.join(`master:${parsed.code}`);
        safeAck(ack, { ok: true, data: state });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:connectDisplay', (payload: unknown, ack?: unknown) => {
      try {
        if (!lookupLimiter.allow(`drec:${clientKey}`)) {
          return safeAck(ack, { ok: false, code: 'RATE_LIMIT', error: 'Trop de tentatives.' });
        }
        const parsed = masterAuthSchema.parse(payload);
        const state = manager.connectDisplay(parsed.code, parsed.masterToken, socket.id);
        socket.join(`display:${parsed.code}`);
        safeAck(ack, { ok: true, data: state });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:connectRemote', (payload: unknown, ack?: unknown) => {
      try {
        if (!lookupLimiter.allow(`rrec:${clientKey}`)) {
          return safeAck(ack, { ok: false, code: 'RATE_LIMIT', error: 'Trop de tentatives.' });
        }
        const parsed = masterAuthSchema.parse(payload);
        const state = manager.connectRemote(parsed.code, parsed.masterToken, socket.id);
        socket.join(`master:${parsed.code}`);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: state });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:setRegistration', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.extend({ open: z.boolean() }).parse(payload);
        manager.setRegistrationOpen(parsed.code, parsed.masterToken, parsed.open);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:updateSettings', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.extend({ settings: settingsUpdateSchema }).parse(payload);
        manager.updateSettings(parsed.code, parsed.masterToken, parsed.settings);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:removeTeam', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.extend({ teamId: z.string().min(4).max(64) }).parse(payload);
        const kickedSocketId = manager.removeTeam(parsed.code, parsed.masterToken, parsed.teamId);
        if (kickedSocketId) {
          io.to(kickedSocketId).emit('team:removed', {
            message: 'Votre équipe a été retirée de la partie par le maître de jeu.',
          });
        }
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:startGame', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.startGame(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:launchQuestion', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.launchNextQuestion(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:setDoublePoints', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.extend({ enabled: z.boolean() }).parse(payload);
        manager.setNextQuestionDoublePoints(parsed.code, parsed.masterToken, parsed.enabled);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:closeAnswers', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.closeAnswers(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:togglePause', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.togglePause(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:skipQuestion', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.skipQuestion(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:adjustScore', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = adjustScoreSchema.parse(payload);
        manager.adjustTeamScore(parsed.code, parsed.masterToken, parsed.teamId, parsed.delta);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:revealAnswer', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.revealAnswer(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:showThemeLeaderboard', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.showThemeLeaderboard(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:startPredictions', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.startBattlePredictions(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:overrideFinalists', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema
          .extend({ finalistIds: z.tuple([z.string().min(4), z.string().min(4)]) })
          .parse(payload);
        manager.overrideBattleFinalists(parsed.code, parsed.masterToken, parsed.finalistIds);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:lockPredictions', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.lockPredictions(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:startBattleIntro', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.startBattleIntro(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:launchBattleQuestion', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.launchNextBattleQuestion(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:launchTiebreaker', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.launchBattleTiebreaker(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:revealBattleResult', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema
          .extend({ manualWinnerId: z.string().min(4).max(64).optional() })
          .parse(payload);
        manager.revealBattleResult(parsed.code, parsed.masterToken, parsed.manualWinnerId);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:nextTheme', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.advanceToNextTheme(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:showFinalLeaderboard', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.showFinalLeaderboard(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:finishGame', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        manager.finishGame(parsed.code, parsed.masterToken);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:setPodiumStep', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema
          .extend({ step: z.enum(['INTRO', 'THIRD', 'SECOND', 'FIRST', 'COMPLETE']) })
          .parse(payload);
        manager.setPodiumStep(parsed.code, parsed.masterToken, parsed.step as PodiumStep);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: manager.getMasterState(parsed.code) });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:exportResults', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        const exported = manager.exportResults(parsed.code, parsed.masterToken);
        safeAck(ack, { ok: true, data: exported });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('master:closeGame', (payload: unknown, ack?: unknown) => {
      try {
        const parsed = masterAuthSchema.parse(payload);
        const displayIds = manager.getDisplaySocketIds(parsed.code);
        const remoteIds = manager.getRemoteSocketIds(parsed.code);
        const teamSockets = manager.closeGame(parsed.code, parsed.masterToken);
        const closedPayload = {
          message: 'Le maître de jeu a clôturé la partie. Merci d’avoir joué !',
        };
        for (const sid of [...teamSockets, ...displayIds, ...remoteIds]) {
          if (sid !== socket.id) {
            io.to(sid).emit('game:closed', closedPayload);
          }
        }
        safeAck(ack, { ok: true });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    // === PLAYER EVENTS ===
    socket.on('team:join', (payload: unknown, ack?: unknown) => {
      try {
        if (!lookupLimiter.allow(`join:${clientKey}`)) {
          return safeAck(ack, {
            ok: false,
            code: 'RATE_LIMIT',
            error: 'Trop de tentatives d’inscription. Patientez quelques instants.',
          });
        }
        const parsed = joinTeamSchema.parse(payload);
        const joined = manager.joinTeam(parsed, socket.id);
        socket.join(`game:${parsed.code}`);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: joined });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('team:reconnect', (payload: unknown, ack?: unknown) => {
      try {
        if (!lookupLimiter.allow(`trec:${clientKey}`)) {
          return safeAck(ack, { ok: false, code: 'RATE_LIMIT', error: 'Trop de tentatives.' });
        }
        const parsed = teamAuthSchema.parse(payload);
        const restored = manager.reconnectTeam(parsed.code, parsed.teamToken, socket.id);
        socket.join(`game:${parsed.code}`);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: restored });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('team:setReady', (payload: unknown, ack?: unknown) => {
      try {
        if (!actionLimiter.allow(`act:${socket.id}`)) return;
        const parsed = teamAuthSchema.extend({ ready: z.boolean() }).parse(payload);
        manager.setTeamReady(parsed.code, parsed.teamToken, parsed.ready);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('team:submitAnswer', (payload: unknown, ack?: unknown) => {
      try {
        if (!actionLimiter.allow(`ans:${socket.id}`)) {
          return safeAck(ack, { ok: false, code: 'RATE_LIMIT', error: 'Trop de requêtes.' });
        }
        const parsed = submitAnswerSchema.parse(payload);
        const result = manager.submitAnswer(
          parsed.code,
          parsed.teamToken,
          parsed.questionId,
          parsed.selectedIndex
        );
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: result });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('team:submitPrediction', (payload: unknown, ack?: unknown) => {
      try {
        if (!actionLimiter.allow(`pred:${socket.id}`)) {
          return safeAck(ack, { ok: false, code: 'RATE_LIMIT', error: 'Trop de requêtes.' });
        }
        const parsed = submitPredictionSchema.parse(payload);
        const result = manager.submitPrediction(parsed.code, parsed.teamToken, parsed.targetTeamId);
        emitGameUpdate(parsed.code);
        safeAck(ack, { ok: true, data: result });
      } catch (err) {
        safeAck(ack, formatError(err));
      }
    });

    socket.on('heartbeat:ping', (_payload: unknown, ack?: unknown) => {
      safeAck(ack, { ok: true, data: { serverTime: Date.now() } });
    });

    socket.on('disconnect', () => {
      const affected = manager.handleSocketDisconnect(socket.id);
      for (const item of affected) {
        if ((item.role === 'team' || item.role === 'remote') && manager.hasGame(item.code)) {
          emitGameUpdate(item.code);
        }
      }
    });
  });

  return {
    dispose: () => {
      clearInterval(pruneTimer);
    },
  };
}
