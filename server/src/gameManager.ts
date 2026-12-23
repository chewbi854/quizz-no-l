import fs from 'node:fs';
import path from 'node:path';
import {
  computeAutoQuestionsPerTheme,
  DEFAULT_BATTLE_BONUS,
  DEFAULT_BATTLE_QUESTIONS,
  DEFAULT_PREDICTION_BONUS,
  DEFAULT_QUESTION_TIMER_SECONDS,
  DEFAULT_QUESTIONS_PER_THEME,
  MAX_TEAMS_PER_GAME,
  MIN_TEAMS_TO_START,
} from '../../shared/constants.ts';
import type {
  AvatarConfig,
  BattleState,
  ClanConfig,
  ExportedGameResult,
  GameHistoryEntry,
  GamePhase,
  GameSettings,
  MasterGameState,
  PodiumStep,
  PublicGameState,
  PublicQuestion,
  PublicTeam,
  QuestionData,
  RevealedQuestion,
  ScoreAdjustmentRecord,
  TeamQuestionResult,
  ThemeMeta,
} from '../../shared/types.ts';
import {
  computePredictionWinners,
  computeSpecialAwards,
  determineBattleWinner,
  generateRoomCode,
  generateSecureToken,
  getBasePoints,
  pickBattleQuestions,
  pickThemeQuestions,
  safeTokenEquals,
  scoreQuestion,
  selectBattleFinalists,
  sortTeamsByOverallRank,
  sortTeamsByThemePerformance,
  type BattleScoreEntry,
  type SubmittedAnswer,
} from './gameLogic.ts';
import { getAvailableThemes, getQuestionsByTheme } from './questionBank.ts';
import { normalizeTeamNameKey } from './validation.ts';

interface InternalTeam {
  id: string;
  token: string;
  socketId: string | null;
  name: string;
  nameKey: string;
  members: string[];
  avatar: AvatarConfig;
  clan: ClanConfig;
  ready: boolean;
  connected: boolean;
  score: number;
  previousScore: number;
  themeScore: number;
  themeCorrectCount: number;
  themeTotalResponseMs: number;
  totalResponseMs: number;
  totalCorrectCount: number;
  battleWins: number;
  predictionHits: number;
  currentStreak: number;
  bestStreak: number;
  rank: number;
  previousRank: number;
  themeRank: number;
  joinedAt: number;
  joinedLate?: boolean;
}

interface InternalBattle {
  themeId: string;
  themeName: string;
  finalistIds: [string, string];
  tiedCandidateIds: string[];
  predictionsOpen: boolean;
  predictionsByTeam: Map<string, string>;
  questionQueue: QuestionData[];
  currentBattleQuestionNumber: number;
  totalBattleQuestions: number;
  isTiebreaker: boolean;
  needsTiebreaker: boolean;
  stats: [BattleScoreEntry, BattleScoreEntry];
  winnerTeamId: string | null;
  winningReason: 'correct' | 'speed' | 'master' | null;
  correctPredictors: string[];
  resolved: boolean;
}

interface InternalGame {
  code: string;
  masterToken: string;
  masterSocketId: string | null;
  displaySocketIds: Set<string>;
  remoteSocketIds: Set<string>;
  phase: GamePhase;
  registrationOpen: boolean;
  started: boolean;
  paused: boolean;
  pausedRemainingMs: number | null;
  settings: GameSettings;
  availableThemes: ThemeMeta[];
  currentThemeIndex: number;
  themeQuestionQueue: QuestionData[];
  currentThemeQuestionNumber: number;
  currentQuestionData: QuestionData | null;
  currentQuestionOpenedAt: number;
  currentQuestionDurationSeconds: number;
  currentQuestionEndsAt: number | null;
  currentQuestionIsBattle: boolean;
  currentQuestionIsTiebreaker: boolean;
  currentQuestionPointMultiplier: 1 | 2;
  nextQuestionDoublePoints: boolean;
  currentQuestionScored: boolean;
  lastClosedReason: 'manual' | 'timeout' | 'all_answered' | 'skipped' | null;
  lastScoreAdjustment: ScoreAdjustmentRecord | null;
  answersByTeam: Map<string, SubmittedAnswer>;
  lastQuestionResults: TeamQuestionResult[] | null;
  lastRevealedQuestion: RevealedQuestion | null;
  usedQuestionIds: Set<string>;
  teams: Map<string, InternalTeam>;
  battle: InternalBattle | null;
  podiumStep: PodiumStep;
  history: GameHistoryEntry[];
  createdAt: number;
  updatedAt: number;
}

// Délai laissé pour revenir après une coupure ou un téléphone en veille.
const EMPTY_GAME_GRACE_MS = 30 * 60 * 1000;

export class GameError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const DEFAULT_SELECTED_THEMES = ['geographie', 'cinema', 'sciences', 'gastronomie', 'culture'];
const TIMER_GRACE_MS = 350;

interface SerializedGame {
  code: string;
  masterToken: string;
  phase: GamePhase;
  registrationOpen: boolean;
  started: boolean;
  paused: boolean;
  pausedRemainingMs: number | null;
  settings: GameSettings;
  currentThemeIndex: number;
  themeQuestionQueue: QuestionData[];
  currentThemeQuestionNumber: number;
  currentQuestionData: QuestionData | null;
  currentQuestionOpenedAt: number;
  currentQuestionDurationSeconds: number;
  currentQuestionEndsAt: number | null;
  currentQuestionIsBattle: boolean;
  currentQuestionIsTiebreaker: boolean;
  currentQuestionPointMultiplier: 1 | 2;
  nextQuestionDoublePoints: boolean;
  currentQuestionScored: boolean;
  lastClosedReason: 'manual' | 'timeout' | 'all_answered' | 'skipped' | null;
  lastScoreAdjustment: ScoreAdjustmentRecord | null;
  answersByTeam: Array<[string, SubmittedAnswer]>;
  lastQuestionResults: TeamQuestionResult[] | null;
  lastRevealedQuestion: RevealedQuestion | null;
  usedQuestionIds: string[];
  teams: InternalTeam[];
  battle: (Omit<InternalBattle, 'predictionsByTeam'> & { predictionsByTeam: Array<[string, string]> }) | null;
  podiumStep: PodiumStep;
  history: GameHistoryEntry[];
  createdAt: number;
  updatedAt: number;
}

export class GameManager {
  private games = new Map<string, InternalGame>();
  private emptySince = new Map<string, number>();
  private availableThemes = getAvailableThemes();
  private questionTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private autoRevealTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private autoTransitionHandler: ((code: string) => void) | null = null;
  private readonly autoRevealDelayMs: number;
  private readonly snapshotPath: string | null;
  private snapshotTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: { autoRevealDelayMs?: number; snapshotPath?: string | null } = {}) {
    this.autoRevealDelayMs = options.autoRevealDelayMs ?? 450;
    this.snapshotPath =
      options.snapshotPath === undefined
        ? process.env.QUIZ_SNAPSHOT_PATH ||
          path.resolve(process.cwd(), 'server', 'data', 'games-snapshot.json')
        : options.snapshotPath;
    this.loadSnapshot();
  }

  public setAutoTransitionHandler(handler: (code: string) => void): void {
    this.autoTransitionHandler = handler;
  }

  private scheduleSnapshot(): void {
    if (!this.snapshotPath || this.snapshotTimer) return;
    this.snapshotTimer = setTimeout(() => {
      this.snapshotTimer = null;
      this.flushSnapshot();
    }, 300);
    this.snapshotTimer.unref?.();
  }

  public flushSnapshot(): void {
    if (!this.snapshotPath) return;
    if (this.snapshotTimer) {
      clearTimeout(this.snapshotTimer);
      this.snapshotTimer = null;
    }
    try {
      const dir = path.dirname(this.snapshotPath);
      fs.mkdirSync(dir, { recursive: true });
      const games: SerializedGame[] = [];
      for (const game of this.games.values()) {
        games.push({
          code: game.code,
          masterToken: game.masterToken,
          phase: game.phase,
          registrationOpen: game.registrationOpen,
          started: game.started,
          paused: game.paused,
          pausedRemainingMs: game.pausedRemainingMs,
          settings: game.settings,
          currentThemeIndex: game.currentThemeIndex,
          themeQuestionQueue: game.themeQuestionQueue,
          currentThemeQuestionNumber: game.currentThemeQuestionNumber,
          currentQuestionData: game.currentQuestionData,
          currentQuestionOpenedAt: game.currentQuestionOpenedAt,
          currentQuestionDurationSeconds: game.currentQuestionDurationSeconds,
          currentQuestionEndsAt: game.currentQuestionEndsAt,
          currentQuestionIsBattle: game.currentQuestionIsBattle,
          currentQuestionIsTiebreaker: game.currentQuestionIsTiebreaker,
          currentQuestionPointMultiplier: game.currentQuestionPointMultiplier,
          nextQuestionDoublePoints: game.nextQuestionDoublePoints,
          currentQuestionScored: game.currentQuestionScored,
          lastClosedReason: game.lastClosedReason,
          lastScoreAdjustment: game.lastScoreAdjustment,
          answersByTeam: Array.from(game.answersByTeam.entries()),
          lastQuestionResults: game.lastQuestionResults,
          lastRevealedQuestion: game.lastRevealedQuestion,
          usedQuestionIds: Array.from(game.usedQuestionIds),
          teams: Array.from(game.teams.values()).map((t) => ({
            ...t,
            socketId: null,
            connected: false,
          })),
          battle: game.battle
            ? {
                ...game.battle,
                predictionsByTeam: Array.from(game.battle.predictionsByTeam.entries()),
              }
            : null,
          podiumStep: game.podiumStep,
          history: game.history,
          createdAt: game.createdAt,
          updatedAt: game.updatedAt,
        });
      }
      const payload = JSON.stringify({ version: 1, savedAt: Date.now(), games });
      const tmpPath = `${this.snapshotPath}.tmp`;
      fs.writeFileSync(tmpPath, payload, 'utf8');
      fs.renameSync(tmpPath, this.snapshotPath);
    } catch (err) {
      console.warn('[QuizBattle] Échec de sauvegarde du snapshot :', err);
    }
  }

  private loadSnapshot(): void {
    if (!this.snapshotPath) return;
    try {
      if (!fs.existsSync(this.snapshotPath)) return;
      const raw = fs.readFileSync(this.snapshotPath, 'utf8');
      const parsed = JSON.parse(raw) as { version?: number; games?: SerializedGame[] };
      if (!parsed || !Array.isArray(parsed.games)) return;
      const now = Date.now();
      const maxAgeMs = 12 * 60 * 60 * 1000;

      for (const item of parsed.games) {
        if (!item?.code || !item?.masterToken || now - (item.updatedAt || 0) > maxAgeMs) continue;
        const teams = new Map<string, InternalTeam>();
        for (const t of item.teams || []) {
          teams.set(t.id, { ...t, socketId: null, connected: false });
        }
        const game: InternalGame = {
          code: item.code,
          masterToken: item.masterToken,
          masterSocketId: null,
          displaySocketIds: new Set(),
          remoteSocketIds: new Set(),
          phase: item.phase,
          registrationOpen: Boolean(item.registrationOpen),
          started: Boolean(item.started),
          paused: Boolean(item.paused),
          pausedRemainingMs: item.pausedRemainingMs ?? null,
          settings: item.settings,
          availableThemes: this.availableThemes,
          currentThemeIndex: item.currentThemeIndex,
          themeQuestionQueue: item.themeQuestionQueue || [],
          currentThemeQuestionNumber: item.currentThemeQuestionNumber || 0,
          currentQuestionData: item.currentQuestionData ?? null,
          currentQuestionOpenedAt: item.currentQuestionOpenedAt || 0,
          currentQuestionDurationSeconds: item.currentQuestionDurationSeconds || DEFAULT_QUESTION_TIMER_SECONDS,
          currentQuestionEndsAt: item.currentQuestionEndsAt ?? null,
          currentQuestionIsBattle: Boolean(item.currentQuestionIsBattle),
          currentQuestionIsTiebreaker: Boolean(item.currentQuestionIsTiebreaker),
          currentQuestionPointMultiplier: item.currentQuestionPointMultiplier === 2 ? 2 : 1,
          nextQuestionDoublePoints: Boolean(item.nextQuestionDoublePoints),
          currentQuestionScored: Boolean(item.currentQuestionScored),
          lastClosedReason: item.lastClosedReason ?? null,
          lastScoreAdjustment: item.lastScoreAdjustment ?? null,
          answersByTeam: new Map(item.answersByTeam || []),
          lastQuestionResults: item.lastQuestionResults ?? null,
          lastRevealedQuestion: item.lastRevealedQuestion ?? null,
          usedQuestionIds: new Set(item.usedQuestionIds || []),
          teams,
          battle: item.battle
            ? {
                ...item.battle,
                predictionsByTeam: new Map(item.battle.predictionsByTeam || []),
              }
            : null,
          podiumStep: item.podiumStep || 'INTRO',
          history: item.history || [],
          createdAt: item.createdAt || now,
          updatedAt: item.updatedAt || now,
        };

        // Safely recover active questions: if server restarted mid-question, pause cleanly so no one loses unfairly.
        const isActive =
          game.phase === 'QUESTION_ACTIVE' || game.phase === 'BATTLE_QUESTION_ACTIVE';
        if (isActive && !game.paused && game.currentQuestionEndsAt) {
          const remaining = game.currentQuestionEndsAt - now;
          if (remaining > 3000) {
            game.paused = true;
            game.pausedRemainingMs = remaining;
            game.currentQuestionEndsAt = null;
          } else {
            game.paused = true;
            game.pausedRemainingMs = Math.max(5000, game.currentQuestionDurationSeconds * 1000);
            game.currentQuestionEndsAt = null;
          }
        } else if (game.phase === 'QUESTION_CLOSED' || game.phase === 'BATTLE_QUESTION_CLOSED') {
          game.currentQuestionEndsAt = null;
        }

        this.games.set(game.code, game);
      }
      if (this.games.size > 0) {
        console.log(`[QuizBattle] ${this.games.size} partie(s) restaurée(s) depuis le snapshot.`);
      }
    } catch (err) {
      console.warn('[QuizBattle] Impossible de charger le snapshot :', err);
    }
  }

  public dispose(): void {
    for (const code of Array.from(this.questionTimers.keys())) {
      this.clearGameTimers(code);
    }
    this.flushSnapshot();
  }

  private clearGameTimers(code: string): void {
    const qTimer = this.questionTimers.get(code);
    if (qTimer) {
      clearTimeout(qTimer);
      this.questionTimers.delete(code);
    }
    const rTimer = this.autoRevealTimers.get(code);
    if (rTimer) {
      clearTimeout(rTimer);
      this.autoRevealTimers.delete(code);
    }
  }

  private getExpectedAnswerTeamIds(game: InternalGame): string[] {
    if (game.currentQuestionIsBattle && game.battle) {
      return game.battle.finalistIds.filter((id) => game.teams.has(id));
    }
    return Array.from(game.teams.keys());
  }

  private getAnswerProgress(game: InternalGame): { expected: number; remaining: number } {
    const isQuestionPhase =
      game.phase === 'QUESTION_ACTIVE' ||
      game.phase === 'QUESTION_CLOSED' ||
      game.phase === 'BATTLE_QUESTION_ACTIVE' ||
      game.phase === 'BATTLE_QUESTION_CLOSED';
    if (!isQuestionPhase) {
      return { expected: 0, remaining: 0 };
    }
    const expectedIds = this.getExpectedAnswerTeamIds(game);
    const remaining = expectedIds.filter((id) => !game.answersByTeam.has(id)).length;
    return { expected: expectedIds.length, remaining };
  }

  private scheduleQuestionTimer(game: InternalGame, remainingMsOverride?: number): void {
    this.clearGameTimers(game.code);
    const q = game.currentQuestionData;
    const duration = game.settings.questionTimerSeconds;
    if (remainingMsOverride === undefined) {
      game.currentQuestionDurationSeconds = duration;
    }
    if (!q || (remainingMsOverride === undefined && duration <= 0)) {
      game.currentQuestionEndsAt = null;
      return;
    }

    const remainingMs =
      remainingMsOverride !== undefined
        ? Math.max(1000, remainingMsOverride)
        : duration * 1000;
    const questionId = q.id;
    const code = game.code;
    game.currentQuestionEndsAt =
      remainingMsOverride !== undefined
        ? Date.now() + remainingMs
        : game.currentQuestionOpenedAt + remainingMs;

    const timer = setTimeout(() => {
      this.questionTimers.delete(code);
      const current = this.games.get(code);
      if (!current || current.paused) return;
      const activePhase =
        current.phase === 'QUESTION_ACTIVE' || current.phase === 'BATTLE_QUESTION_ACTIVE';
      if (!activePhase || current.currentQuestionData?.id !== questionId) return;

      current.lastClosedReason = 'timeout';
      this.revealQuestionInternal(current);
      this.autoTransitionHandler?.(code);
    }, remainingMs + TIMER_GRACE_MS);
    timer.unref?.();
    this.questionTimers.set(code, timer);
  }

  private triggerAllAnsweredAutoReveal(game: InternalGame): void {
    const code = game.code;
    const qId = game.currentQuestionData?.id;
    if (!qId) return;
    this.clearGameTimers(code);
    game.lastClosedReason = 'all_answered';
    game.currentQuestionEndsAt = null;
    game.phase = game.currentQuestionIsBattle ? 'BATTLE_QUESTION_CLOSED' : 'QUESTION_CLOSED';
    game.updatedAt = Date.now();

    if (this.autoRevealDelayMs <= 0) {
      this.revealQuestionInternal(game);
      return;
    }

    const timer = setTimeout(() => {
      this.autoRevealTimers.delete(code);
      const current = this.games.get(code);
      if (!current) return;
      const closedPhase =
        current.phase === 'QUESTION_CLOSED' || current.phase === 'BATTLE_QUESTION_CLOSED';
      if (!closedPhase || current.currentQuestionData?.id !== qId) return;

      this.revealQuestionInternal(current);
      this.autoTransitionHandler?.(code);
    }, this.autoRevealDelayMs);
    timer.unref?.();
    this.autoRevealTimers.set(code, timer);
  }

  private requireGame(code: string): InternalGame {
    const normalized = code.trim().toUpperCase();
    const game = this.games.get(normalized);
    if (!game) {
      throw new GameError(
        'GAME_NOT_FOUND',
        'Partie introuvable. Elle a peut-être expiré suite à un redémarrage du serveur.'
      );
    }
    return game;
  }

  private assertMaster(game: InternalGame, masterToken: string): void {
    if (!safeTokenEquals(masterToken, game.masterToken)) {
      throw new GameError('UNAUTHORIZED', 'Action réservée au maître de jeu.');
    }
  }

  private requireTeamByToken(game: InternalGame, teamToken: string): InternalTeam {
    for (const team of game.teams.values()) {
      if (safeTokenEquals(teamToken, team.token)) {
        return team;
      }
    }
    throw new GameError('UNAUTHORIZED_TEAM', 'Session équipe invalide ou supprimée.');
  }

  private refreshRanks(game: InternalGame, capturePrevious = false): void {
    const teamList = Array.from(game.teams.values());
    if (capturePrevious) {
      for (const team of teamList) {
        team.previousRank = team.rank;
        team.previousScore = team.score;
      }
    }
    const overall = sortTeamsByOverallRank(teamList);
    overall.forEach((team, idx) => {
      team.rank = idx + 1;
      if (!capturePrevious && team.previousRank === 0) {
        team.previousRank = idx + 1;
      }
    });

    const byTheme = sortTeamsByThemePerformance(teamList);
    byTheme.forEach((team, idx) => {
      team.themeRank = idx + 1;
    });
  }

  private getCurrentThemeMeta(game: InternalGame): ThemeMeta | null {
    const themeId = game.settings.selectedThemeIds[game.currentThemeIndex];
    if (!themeId) return null;
    return game.availableThemes.find((t) => t.id === themeId) ?? null;
  }

  private toPublicTeam(game: InternalGame, team: InternalTeam): PublicTeam {
    return {
      id: team.id,
      name: team.name,
      members: [...team.members],
      avatar: team.avatar,
      clan: team.clan,
      ready: team.ready,
      connected: team.connected,
      score: team.score,
      previousScore: team.previousScore,
      themeScore: team.themeScore,
      themeCorrectCount: team.themeCorrectCount,
      themeTotalResponseMs: team.themeTotalResponseMs,
      totalResponseMs: team.totalResponseMs,
      totalCorrectCount: team.totalCorrectCount,
      battleWins: team.battleWins,
      predictionHits: team.predictionHits,
      currentStreak: team.currentStreak,
      bestStreak: team.bestStreak,
      rank: team.rank,
      previousRank: team.previousRank,
      themeRank: team.themeRank,
      hasAnsweredCurrent: game.answersByTeam.has(team.id),
      joinedAt: team.joinedAt,
      joinedLate: Boolean(team.joinedLate),
    };
  }

  private toPublicQuestion(game: InternalGame): PublicQuestion | null {
    const q = game.currentQuestionData;
    if (!q) return null;
    const theme = game.availableThemes.find((t) => t.id === q.themeId);
    const total = game.currentQuestionIsBattle
      ? game.battle?.totalBattleQuestions ?? game.settings.battleQuestionsCount
      : Math.min(game.settings.questionsPerTheme, game.themeQuestionQueue.length + game.currentThemeQuestionNumber);
    const num = game.currentQuestionIsBattle
      ? game.battle?.currentBattleQuestionNumber ?? 1
      : game.currentThemeQuestionNumber;
    const mult: 1 | 2 = game.currentQuestionIsBattle ? 1 : game.currentQuestionPointMultiplier;
    return {
      id: q.id,
      themeId: q.themeId,
      themeName: theme?.name ?? q.themeId,
      difficulty: q.difficulty,
      basePoints: game.currentQuestionIsBattle ? 0 : getBasePoints(q.difficulty) * mult,
      prompt: q.prompt,
      choices: [...q.choices] as [string, string, string, string],
      questionNumber: num,
      totalQuestions: total,
      isBattle: game.currentQuestionIsBattle,
      isTiebreaker: game.currentQuestionIsTiebreaker,
      pointMultiplier: mult,
      openedAt: game.currentQuestionOpenedAt,
      durationSeconds: game.currentQuestionDurationSeconds,
      endsAt: game.currentQuestionEndsAt,
    };
  }

  private toPublicBattle(game: InternalGame, forTeamId?: string): BattleState | null {
    const b = game.battle;
    if (!b) return null;
    return {
      themeId: b.themeId,
      themeName: b.themeName,
      finalistIds: [...b.finalistIds] as [string, string],
      tiedCandidateIds: [...b.tiedCandidateIds],
      predictionsOpen: b.predictionsOpen,
      predictionCount: b.predictionsByTeam.size,
      predictedTeamIds: Array.from(b.predictionsByTeam.keys()),
      myPredictionTargetId: forTeamId ? b.predictionsByTeam.get(forTeamId) ?? null : undefined,
      currentBattleQuestionNumber: b.currentBattleQuestionNumber,
      totalBattleQuestions: b.totalBattleQuestions,
      isTiebreaker: b.isTiebreaker,
      needsTiebreaker: b.needsTiebreaker,
      stats: [{ ...b.stats[0] }, { ...b.stats[1] }],
      winnerTeamId: b.winnerTeamId,
      winningReason: b.winningReason,
      correctPredictors: [...b.correctPredictors],
      predictionBonusPoints: game.settings.predictionBonusPoints,
      battleBonusPoints: game.settings.battleBonusPoints,
    };
  }

  public getPublicState(code: string, forTeamId?: string): PublicGameState {
    const game = this.requireGame(code);
    const orderedTeams = sortTeamsByOverallRank(Array.from(game.teams.values())).map((t) =>
      this.toPublicTeam(game, t)
    );
    const currentTheme = this.getCurrentThemeMeta(game);
    const showActiveQuestion =
      game.phase === 'QUESTION_ACTIVE' ||
      game.phase === 'QUESTION_CLOSED' ||
      game.phase === 'BATTLE_QUESTION_ACTIVE' ||
      game.phase === 'BATTLE_QUESTION_CLOSED';
    const showRevealed =
      game.phase === 'QUESTION_REVEALED' || game.phase === 'BATTLE_QUESTION_REVEALED';

    const myAnswer = forTeamId ? game.answersByTeam.get(forTeamId) : undefined;
    const myLastResult =
      forTeamId && game.lastQuestionResults
        ? game.lastQuestionResults.find((r) => r.teamId === forTeamId) ?? null
        : null;

    const progress = this.getAnswerProgress(game);

    return {
      code: game.code,
      phase: game.phase,
      registrationOpen: game.registrationOpen,
      started: game.started,
      paused: game.paused,
      pausedRemainingMs: game.pausedRemainingMs,
      settings: {
        ...game.settings,
        selectedThemeIds: [...game.settings.selectedThemeIds],
      },
      availableThemes: game.availableThemes,
      currentThemeIndex: game.currentThemeIndex,
      currentTheme,
      currentQuestion: showActiveQuestion ? this.toPublicQuestion(game) : null,
      revealedQuestion: showRevealed ? game.lastRevealedQuestion : null,
      lastQuestionResults:
        showRevealed && game.lastQuestionResults ? game.lastQuestionResults.map((r) => ({ ...r })) : null,
      nextQuestionDoublePoints: game.nextQuestionDoublePoints,
      answeredTeamIds: Array.from(game.answersByTeam.keys()),
      expectedAnswerCount: progress.expected,
      remainingAnswerCount: progress.remaining,
      closedReason: game.lastClosedReason,
      lastScoreAdjustment: game.lastScoreAdjustment ? { ...game.lastScoreAdjustment } : null,
      teams: orderedTeams,
      battle: this.toPublicBattle(game, forTeamId),
      specialAwards: computeSpecialAwards(Array.from(game.teams.values())),
      podiumStep: game.podiumStep,
      history: game.history.map((h) => ({ ...h })),
      updatedAt: game.updatedAt,
      remoteConnected: game.remoteSocketIds.size > 0,
      myTeamId: forTeamId,
      myAnswerIndex: myAnswer ? myAnswer.selectedIndex : null,
      myLastResult,
    };
  }

  public getMasterState(code: string): MasterGameState {
    const game = this.requireGame(code);
    const base = this.getPublicState(code);
    const answeredDetails = Array.from(game.answersByTeam.values())
      .sort((a, b) => a.receivedAt - b.receivedAt)
      .map((a) => ({
        teamId: a.teamId,
        teamName: a.teamName,
        responseMs: a.responseMs,
      }));

    return {
      ...base,
      masterQuestionAnswerIndex: game.currentQuestionData?.correctIndex ?? null,
      masterQuestionExplanation: game.currentQuestionData?.explanation ?? null,
      answeredDetails,
      masterBattleExtras: game.battle
        ? {
            predictionsByTeam: Object.fromEntries(game.battle.predictionsByTeam.entries()),
          }
        : null,
      usedQuestionCount: game.usedQuestionIds.size,
    };
  }

  public hasGame(code: string): boolean {
    return this.games.has(code.trim().toUpperCase());
  }

  public getActiveGameCount(): number {
    return this.games.size;
  }

  public getGameCodes(): string[] {
    return Array.from(this.games.keys());
  }

  public getTeamSockets(code: string): Array<{ teamId: string; socketId: string }> {
    const game = this.games.get(code.trim().toUpperCase());
    if (!game) return [];
    const list: Array<{ teamId: string; socketId: string }> = [];
    for (const team of game.teams.values()) {
      if (team.socketId) {
        list.push({ teamId: team.id, socketId: team.socketId });
      }
    }
    return list;
  }

  public getMasterSocketId(code: string): string | null {
    return this.games.get(code.trim().toUpperCase())?.masterSocketId ?? null;
  }

  public getDisplaySocketIds(code: string): string[] {
    const game = this.games.get(code.trim().toUpperCase());
    return game ? Array.from(game.displaySocketIds) : [];
  }

  public getRemoteSocketIds(code: string): string[] {
    const game = this.games.get(code.trim().toUpperCase());
    return game ? Array.from(game.remoteSocketIds) : [];
  }

  public createGame(masterSocketId: string): { code: string; masterToken: string; state: MasterGameState } {
    const code = generateRoomCode(new Set(this.games.keys()));
    const masterToken = generateSecureToken();
    const now = Date.now();

    const game: InternalGame = {
      code,
      masterToken,
      masterSocketId,
      displaySocketIds: new Set(),
      remoteSocketIds: new Set(),
      phase: 'LOBBY',
      registrationOpen: true,
      started: false,
      paused: false,
      pausedRemainingMs: null,
      settings: {
        speedBonusEnabled: true,
        questionsPerTheme: DEFAULT_QUESTIONS_PER_THEME,
        battleQuestionsCount: DEFAULT_BATTLE_QUESTIONS,
        battleBonusPoints: DEFAULT_BATTLE_BONUS,
        predictionBonusPoints: DEFAULT_PREDICTION_BONUS,
        questionTimerSeconds: DEFAULT_QUESTION_TIMER_SECONDS,
        selectedThemeIds: DEFAULT_SELECTED_THEMES.filter((id) =>
          this.availableThemes.some((t) => t.id === id)
        ),
      },
      availableThemes: this.availableThemes,
      currentThemeIndex: -1,
      themeQuestionQueue: [],
      currentThemeQuestionNumber: 0,
      currentQuestionData: null,
      currentQuestionOpenedAt: 0,
      currentQuestionDurationSeconds: DEFAULT_QUESTION_TIMER_SECONDS,
      currentQuestionEndsAt: null,
      currentQuestionIsBattle: false,
      currentQuestionIsTiebreaker: false,
      currentQuestionPointMultiplier: 1,
      nextQuestionDoublePoints: false,
      currentQuestionScored: false,
      lastClosedReason: null,
      lastScoreAdjustment: null,
      answersByTeam: new Map(),
      lastQuestionResults: null,
      lastRevealedQuestion: null,
      usedQuestionIds: new Set(),
      teams: new Map(),
      battle: null,
      podiumStep: 'INTRO',
      history: [],
      createdAt: now,
      updatedAt: now,
    };

    this.games.set(code, game);
    this.scheduleSnapshot();
    return { code, masterToken, state: this.getMasterState(code) };
  }

  public reconnectMaster(code: string, masterToken: string, socketId: string): MasterGameState {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    game.masterSocketId = socketId;
    game.updatedAt = Date.now();
    return this.getMasterState(game.code);
  }

  public connectDisplay(code: string, masterToken: string, socketId: string): PublicGameState {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    game.remoteSocketIds.delete(socketId);
    game.displaySocketIds.add(socketId);
    game.updatedAt = Date.now();
    return this.getPublicState(game.code);
  }

  public connectRemote(code: string, masterToken: string, socketId: string): MasterGameState {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    game.displaySocketIds.delete(socketId);
    game.remoteSocketIds.add(socketId);
    game.masterSocketId = socketId;
    game.updatedAt = Date.now();
    return this.getMasterState(game.code);
  }

  public joinTeam(
    params: {
      code: string;
      teamName: string;
      member1?: string;
      member2?: string;
      avatar: AvatarConfig;
      clan: ClanConfig;
    },
    socketId: string
  ): { teamId: string; teamToken: string; state: PublicGameState } {
    const game = this.requireGame(params.code);
    if (!game.registrationOpen) {
      throw new GameError('REGISTRATION_CLOSED', 'Les inscriptions sont fermées pour cette partie.');
    }
    if (game.teams.size >= MAX_TEAMS_PER_GAME) {
      throw new GameError('GAME_FULL', `Le nombre maximum d’équipes (${MAX_TEAMS_PER_GAME}) est atteint.`);
    }

    const nameKey = normalizeTeamNameKey(params.teamName);
    for (const existing of game.teams.values()) {
      if (existing.nameKey === nameKey) {
        throw new GameError('DUPLICATE_NAME', 'Ce nom d’équipe est déjà utilisé dans cette partie.');
      }
    }

    const teamId = `team_${generateSecureToken().slice(0, 12)}`;
    const teamToken = generateSecureToken();
    const members: string[] = [];
    if (params.member1 && params.member1.trim().length > 0) {
      members.push(params.member1.trim());
    }
    if (params.member2 && params.member2.trim().length > 0) {
      members.push(params.member2.trim());
    }

    const team: InternalTeam = {
      id: teamId,
      token: teamToken,
      socketId,
      name: params.teamName.trim(),
      nameKey,
      members,
      avatar: params.avatar,
      clan: params.clan,
      ready: false,
      connected: true,
      score: 0,
      previousScore: 0,
      themeScore: 0,
      themeCorrectCount: 0,
      themeTotalResponseMs: 0,
      totalResponseMs: 0,
      totalCorrectCount: 0,
      battleWins: 0,
      predictionHits: 0,
      currentStreak: 0,
      bestStreak: 0,
      rank: game.teams.size + 1,
      previousRank: game.teams.size + 1,
      themeRank: game.teams.size + 1,
      joinedAt: Date.now(),
      joinedLate: game.started,
    };

    game.teams.set(teamId, team);
    if (!game.started) {
      game.settings.questionsPerTheme = computeAutoQuestionsPerTheme(game.teams.size);
    }
    this.refreshRanks(game);
    game.updatedAt = Date.now();
    this.scheduleSnapshot();

    return {
      teamId,
      teamToken,
      state: this.getPublicState(game.code, teamId),
    };
  }

  public reconnectTeam(
    code: string,
    teamToken: string,
    socketId: string
  ): { teamId: string; state: PublicGameState } {
    const game = this.requireGame(code);
    const team = this.requireTeamByToken(game, teamToken);
    team.socketId = socketId;
    team.connected = true;
    game.updatedAt = Date.now();
    return {
      teamId: team.id,
      state: this.getPublicState(game.code, team.id),
    };
  }

  public handleSocketDisconnect(socketId: string): Array<{ code: string; role: 'master' | 'remote' | 'display' | 'team'; teamId?: string }> {
    const affected: Array<{ code: string; role: 'master' | 'remote' | 'display' | 'team'; teamId?: string }> = [];
    for (const game of this.games.values()) {
      if (game.remoteSocketIds.delete(socketId)) {
        affected.push({ code: game.code, role: 'remote' });
      }
      if (game.displaySocketIds.delete(socketId)) {
        affected.push({ code: game.code, role: 'display' });
      }
      if (game.masterSocketId === socketId) {
        game.masterSocketId = null;
        affected.push({ code: game.code, role: 'master' });
      }
      for (const team of game.teams.values()) {
        if (team.socketId === socketId) {
          team.socketId = null;
          team.connected = false;
          game.updatedAt = Date.now();
          affected.push({ code: game.code, role: 'team', teamId: team.id });
        }
      }
    }
    return affected;
  }

  public setTeamReady(code: string, teamToken: string, ready: boolean): { teamId: string } {
    const game = this.requireGame(code);
    const team = this.requireTeamByToken(game, teamToken);
    if (game.phase !== 'LOBBY') {
      throw new GameError('INVALID_PHASE', 'Le statut prêt ne peut être modifié que dans la salle d’attente.');
    }
    team.ready = Boolean(ready);
    game.updatedAt = Date.now();
    return { teamId: team.id };
  }

  public removeTeam(code: string, masterToken: string, teamId: string): string | null {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    const team = game.teams.get(teamId);
    if (!team) {
      throw new GameError('TEAM_NOT_FOUND', 'Équipe introuvable.');
    }
    const kickedSocketId = team.socketId;
    const wasBattleFinalist = Boolean(game.battle && game.battle.finalistIds.includes(teamId));
    game.teams.delete(teamId);
    game.answersByTeam.delete(teamId);
    if (game.battle) {
      game.battle.predictionsByTeam.delete(teamId);
      game.battle.tiedCandidateIds = game.battle.tiedCandidateIds.filter((id) => id !== teamId);
      if (wasBattleFinalist) {
        this.clearGameTimers(game.code);
        game.battle = null;
        game.currentQuestionData = null;
        game.currentQuestionEndsAt = null;
        game.currentQuestionIsBattle = false;
        game.paused = false;
        game.pausedRemainingMs = null;
        const inBattlePhase =
          game.phase === 'PREDICTION_OPEN' ||
          game.phase === 'PREDICTION_LOCKED' ||
          game.phase === 'BATTLE_INTRO' ||
          game.phase === 'BATTLE_QUESTION_ACTIVE' ||
          game.phase === 'BATTLE_QUESTION_CLOSED' ||
          game.phase === 'BATTLE_QUESTION_REVEALED' ||
          game.phase === 'BATTLE_RESULT';
        if (inBattlePhase) {
          game.phase = 'THEME_LEADERBOARD';
        }
      }
    }
    if (!game.started) {
      game.settings.questionsPerTheme = computeAutoQuestionsPerTheme(game.teams.size);
    }
    this.refreshRanks(game);
    const activePhase =
      game.phase === 'QUESTION_ACTIVE' || game.phase === 'BATTLE_QUESTION_ACTIVE';
    if (activePhase && !game.paused) {
      const expected = this.getExpectedAnswerTeamIds(game);
      if (expected.length > 0 && expected.every((id) => game.answersByTeam.has(id))) {
        this.triggerAllAnsweredAutoReveal(game);
      }
    }
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
    return kickedSocketId;
  }

  public setRegistrationOpen(code: string, masterToken: string, open: boolean): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    game.registrationOpen = Boolean(open);
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public togglePause(code: string, masterToken: string): { paused: boolean } {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    const isActive =
      game.phase === 'QUESTION_ACTIVE' || game.phase === 'BATTLE_QUESTION_ACTIVE';
    if (!game.paused) {
      this.clearGameTimers(game.code);
      game.paused = true;
      if (isActive && game.currentQuestionEndsAt) {
        game.pausedRemainingMs = Math.max(1000, game.currentQuestionEndsAt - Date.now());
      } else {
        game.pausedRemainingMs = null;
      }
      game.currentQuestionEndsAt = null;
    } else {
      game.paused = false;
      const resumeMs = game.pausedRemainingMs;
      game.pausedRemainingMs = null;
      if (isActive && resumeMs !== null) {
        this.scheduleQuestionTimer(game, resumeMs);
      }
      if (isActive) {
        const expected = this.getExpectedAnswerTeamIds(game);
        if (expected.length > 0 && expected.every((id) => game.answersByTeam.has(id))) {
          this.triggerAllAnsweredAutoReveal(game);
        }
      }
    }
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
    return { paused: game.paused };
  }

  public skipQuestion(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    const isNormal = game.phase === 'QUESTION_ACTIVE' || game.phase === 'QUESTION_CLOSED';
    const isBattle =
      game.phase === 'BATTLE_QUESTION_ACTIVE' || game.phase === 'BATTLE_QUESTION_CLOSED';
    if (!isNormal && !isBattle) {
      throw new GameError('INVALID_PHASE', 'Aucune question active à passer.');
    }
    if (!game.currentQuestionData) {
      throw new GameError('NO_QUESTION', 'Aucune question chargée.');
    }

    this.clearGameTimers(game.code);
    game.paused = false;
    game.pausedRemainingMs = null;
    game.currentQuestionEndsAt = null;
    game.lastClosedReason = 'skipped';
    game.currentQuestionScored = true;

    const targetTeams = isBattle && game.battle
      ? game.battle.finalistIds
          .map((id) => game.teams.get(id))
          .filter((t): t is InternalTeam => Boolean(t))
      : Array.from(game.teams.values());

    game.lastQuestionResults = targetTeams.map((t) => ({
      teamId: t.id,
      teamName: t.name,
      selectedIndex: null,
      isCorrect: false,
      basePoints: 0,
      speedBonus: 0,
      speedRank: null,
      totalEarned: 0,
      pointMultiplier: isBattle ? 1 : game.currentQuestionPointMultiplier,
      responseMs: null,
      skipped: true,
    }));

    const publicQ = this.toPublicQuestion(game)!;
    game.lastRevealedQuestion = {
      ...publicQ,
      correctIndex: game.currentQuestionData.correctIndex,
      explanation: `Question annulée / passée. ${game.currentQuestionData.explanation}`,
    };
    game.phase = isBattle ? 'BATTLE_QUESTION_REVEALED' : 'QUESTION_REVEALED';
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public adjustTeamScore(
    code: string,
    masterToken: string,
    teamId: string,
    delta: number
  ): ScoreAdjustmentRecord {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    const team = game.teams.get(teamId);
    if (!team) {
      throw new GameError('TEAM_NOT_FOUND', 'Équipe introuvable.');
    }
    this.refreshRanks(game, true);
    const nextScore = Math.max(0, Math.round(team.score + delta));
    const appliedDelta = nextScore - team.score;
    team.score = nextScore;
    team.themeScore = Math.max(0, Math.round(team.themeScore + appliedDelta));
    this.refreshRanks(game, false);
    const record: ScoreAdjustmentRecord = {
      teamId: team.id,
      teamName: team.name,
      delta: appliedDelta,
      newScore: nextScore,
      at: Date.now(),
    };
    game.lastScoreAdjustment = record;
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
    return record;
  }

  public updateSettings(code: string, masterToken: string, patch: Partial<GameSettings>): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    if (patch.speedBonusEnabled !== undefined) {
      game.settings.speedBonusEnabled = patch.speedBonusEnabled;
    }
    if (patch.questionsPerTheme !== undefined) {
      game.settings.questionsPerTheme = patch.questionsPerTheme;
    }
    if (patch.battleQuestionsCount !== undefined) {
      game.settings.battleQuestionsCount = patch.battleQuestionsCount;
    }
    if (patch.battleBonusPoints !== undefined) {
      game.settings.battleBonusPoints = patch.battleBonusPoints;
    }
    if (patch.predictionBonusPoints !== undefined) {
      game.settings.predictionBonusPoints = patch.predictionBonusPoints;
    }
    if (patch.questionTimerSeconds !== undefined) {
      game.settings.questionTimerSeconds = patch.questionTimerSeconds;
    }
    if (patch.selectedThemeIds !== undefined && !game.started) {
      game.settings.selectedThemeIds = Array.from(new Set(patch.selectedThemeIds));
    }
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public startGame(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    if (game.started) {
      return; // Idempotent
    }
    if (game.teams.size < MIN_TEAMS_TO_START) {
      throw new GameError(
        'NOT_ENOUGH_TEAMS',
        `Il faut au moins ${MIN_TEAMS_TO_START} équipes inscrites pour lancer la partie.`
      );
    }
    if (game.settings.selectedThemeIds.length === 0) {
      throw new GameError('NO_THEMES', 'Sélectionnez au moins un thème.');
    }

    game.registrationOpen = false;
    game.started = true;
    game.settings.questionsPerTheme = computeAutoQuestionsPerTheme(game.teams.size);
    this.prepareTheme(game, 0);
  }

  private prepareTheme(game: InternalGame, themeIndex: number): void {
    const themeId = game.settings.selectedThemeIds[themeIndex];
    if (!themeId) {
      throw new GameError('NO_MORE_THEMES', 'Aucun thème suivant disponible.');
    }
    this.clearGameTimers(game.code);
    game.currentThemeIndex = themeIndex;
    game.currentThemeQuestionNumber = 0;
    game.currentQuestionData = null;
    game.currentQuestionEndsAt = null;
    game.currentQuestionIsBattle = false;
    game.currentQuestionIsTiebreaker = false;
    game.currentQuestionScored = false;
    game.lastClosedReason = null;
    game.answersByTeam.clear();
    game.lastQuestionResults = null;
    game.lastRevealedQuestion = null;
    game.battle = null;

    for (const team of game.teams.values()) {
      team.themeScore = 0;
      team.themeCorrectCount = 0;
      team.themeTotalResponseMs = 0;
    }

    const pool = getQuestionsByTheme(themeId);
    const chosen = pickThemeQuestions(pool, game.usedQuestionIds, game.settings.questionsPerTheme);
    game.themeQuestionQueue = chosen;
    this.refreshRanks(game);
    game.phase = 'THEME_INTRO';
    game.updatedAt = Date.now();
  }

  public launchNextQuestion(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    const allowedPhases: GamePhase[] = ['THEME_INTRO', 'QUESTION_REVEALED'];
    if (!allowedPhases.includes(game.phase)) {
      throw new GameError('INVALID_PHASE', 'Impossible de lancer une question à cette étape.');
    }
    const nextQ = game.themeQuestionQueue.shift();
    if (!nextQ) {
      throw new GameError('NO_MORE_QUESTIONS', 'Toutes les questions de ce thème ont été posées.');
    }

    game.usedQuestionIds.add(nextQ.id);
    game.currentThemeQuestionNumber += 1;
    game.currentQuestionData = nextQ;
    game.currentQuestionOpenedAt = Date.now();
    game.currentQuestionIsBattle = false;
    game.currentQuestionIsTiebreaker = false;
    game.currentQuestionPointMultiplier = game.nextQuestionDoublePoints ? 2 : 1;
    game.nextQuestionDoublePoints = false;
    game.currentQuestionScored = false;
    game.lastClosedReason = null;
    game.paused = false;
    game.pausedRemainingMs = null;
    game.answersByTeam.clear();
    game.lastQuestionResults = null;
    game.lastRevealedQuestion = null;
    game.phase = 'QUESTION_ACTIVE';
    this.scheduleQuestionTimer(game);
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public setNextQuestionDoublePoints(code: string, masterToken: string, enabled: boolean): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    game.nextQuestionDoublePoints = Boolean(enabled);
    game.updatedAt = Date.now();
  }

  public submitAnswer(
    code: string,
    teamToken: string,
    questionId: string,
    selectedIndex: number
  ): { teamId: string; receivedAt: number; allAnswered: boolean } {
    const game = this.requireGame(code);
    const team = this.requireTeamByToken(game, teamToken);

    if (game.paused) {
      throw new GameError('GAME_PAUSED', 'La partie est en pause. Patientez un instant.');
    }
    const isQuestionOpen =
      game.phase === 'QUESTION_ACTIVE' || game.phase === 'BATTLE_QUESTION_ACTIVE';
    if (!isQuestionOpen || !game.currentQuestionData) {
      throw new GameError('QUESTION_CLOSED', 'Les réponses ne sont pas ouvertes actuellement.');
    }
    if (game.currentQuestionData.id !== questionId) {
      throw new GameError('STALE_QUESTION', 'Cette question n’est plus active.');
    }
    const receivedAt = Date.now();
    if (game.currentQuestionEndsAt && receivedAt > game.currentQuestionEndsAt + TIMER_GRACE_MS) {
      throw new GameError('QUESTION_CLOSED', 'Le temps imparti est écoulé.');
    }
    if (game.currentQuestionIsBattle) {
      if (!game.battle || !game.battle.finalistIds.includes(team.id)) {
        throw new GameError('NOT_FINALIST', 'Seules les deux équipes en Battle peuvent répondre.');
      }
    }
    if (game.answersByTeam.has(team.id)) {
      throw new GameError('ALREADY_ANSWERED', 'Votre équipe a déjà validé sa réponse.');
    }

    const responseMs = Math.max(0, receivedAt - game.currentQuestionOpenedAt);
    game.answersByTeam.set(team.id, {
      teamId: team.id,
      teamName: team.name,
      selectedIndex,
      receivedAt,
      responseMs,
    });
    game.updatedAt = Date.now();

    const expectedIds = this.getExpectedAnswerTeamIds(game);
    const allAnswered =
      expectedIds.length > 0 && expectedIds.every((id) => game.answersByTeam.has(id));
    if (allAnswered) {
      this.triggerAllAnsweredAutoReveal(game);
    }
    this.scheduleSnapshot();

    return { teamId: team.id, receivedAt, allAnswered };
  }

  public closeAnswers(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    if (game.phase === 'QUESTION_ACTIVE') {
      this.clearGameTimers(game.code);
      game.currentQuestionEndsAt = null;
      game.lastClosedReason = 'manual';
      game.phase = 'QUESTION_CLOSED';
      game.updatedAt = Date.now();
      return;
    }
    if (game.phase === 'BATTLE_QUESTION_ACTIVE') {
      this.clearGameTimers(game.code);
      game.currentQuestionEndsAt = null;
      game.lastClosedReason = 'manual';
      game.phase = 'BATTLE_QUESTION_CLOSED';
      game.updatedAt = Date.now();
      return;
    }
    if (game.phase === 'QUESTION_CLOSED' || game.phase === 'BATTLE_QUESTION_CLOSED') {
      return; // Idempotent
    }
    throw new GameError('INVALID_PHASE', 'Aucune question active à fermer.');
  }

  private revealQuestionInternal(game: InternalGame): void {
    const isNormalReveal = game.phase === 'QUESTION_CLOSED' || game.phase === 'QUESTION_ACTIVE';
    const isBattleReveal =
      game.phase === 'BATTLE_QUESTION_CLOSED' || game.phase === 'BATTLE_QUESTION_ACTIVE';

    if (!isNormalReveal && !isBattleReveal) {
      if (game.phase === 'QUESTION_REVEALED' || game.phase === 'BATTLE_QUESTION_REVEALED') {
        return; // Idempotent
      }
      throw new GameError('INVALID_PHASE', 'Aucune réponse à révéler.');
    }
    if (!game.currentQuestionData) {
      throw new GameError('NO_QUESTION', 'Aucune question chargée.');
    }

    this.clearGameTimers(game.code);
    game.paused = false;
    game.pausedRemainingMs = null;
    game.currentQuestionEndsAt = null;

    if (!game.currentQuestionScored) {
      const targetTeams = isBattleReveal && game.battle
        ? game.battle.finalistIds
            .map((id) => game.teams.get(id))
            .filter((t): t is InternalTeam => Boolean(t))
        : Array.from(game.teams.values());

      const results = scoreQuestion(
        game.currentQuestionData,
        targetTeams.map((t) => ({ id: t.id, name: t.name })),
        game.answersByTeam,
        {
          speedBonusEnabled: game.settings.speedBonusEnabled,
          isBattle: isBattleReveal,
          pointMultiplier: isBattleReveal ? 1 : game.currentQuestionPointMultiplier,
          questionDurationMs:
            game.currentQuestionDurationSeconds > 0
              ? game.currentQuestionDurationSeconds * 1000
              : 30_000,
        }
      );

      this.refreshRanks(game, true);

      const unansweredPenaltyMs = Math.max(
        60_000,
        (game.currentQuestionDurationSeconds > 0 ? game.currentQuestionDurationSeconds * 1000 : 30_000) +
          10_000
      );

      if (isBattleReveal && game.battle) {
        for (const res of results) {
          const team = game.teams.get(res.teamId);
          const statIdx = game.battle.finalistIds.indexOf(res.teamId);
          if (statIdx === 0 || statIdx === 1) {
            if (res.isCorrect) {
              game.battle.stats[statIdx].correctCount += 1;
              game.battle.stats[statIdx].totalResponseMs += res.responseMs ?? 0;
              if (team) {
                team.totalCorrectCount += 1;
                team.currentStreak += 1;
                if (team.currentStreak > team.bestStreak) team.bestStreak = team.currentStreak;
              }
            } else {
              if (team) team.currentStreak = 0;
              if (res.responseMs !== null) {
                game.battle.stats[statIdx].totalResponseMs += res.responseMs;
              } else {
                // No answer counts as heavy time penalty for tie-break fairness
                game.battle.stats[statIdx].totalResponseMs += unansweredPenaltyMs;
              }
            }
          }
        }
      } else {
        for (const res of results) {
          const team = game.teams.get(res.teamId);
          if (!team) continue;
          team.score += res.totalEarned;
          team.themeScore += res.totalEarned;
          if (res.isCorrect) {
            team.themeCorrectCount += 1;
            team.totalCorrectCount += 1;
            team.currentStreak += 1;
            if (team.currentStreak > team.bestStreak) team.bestStreak = team.currentStreak;
          } else {
            team.currentStreak = 0;
          }
          const elapsed = res.responseMs !== null ? res.responseMs : unansweredPenaltyMs;
          team.themeTotalResponseMs += elapsed;
          team.totalResponseMs += elapsed;
        }
      }

      const publicQ = this.toPublicQuestion(game)!;
      game.lastRevealedQuestion = {
        ...publicQ,
        correctIndex: game.currentQuestionData.correctIndex,
        explanation: game.currentQuestionData.explanation,
      };
      game.lastQuestionResults = results;
      game.currentQuestionScored = true;
      this.refreshRanks(game, false);
    }

    if (!game.lastClosedReason) {
      game.lastClosedReason = 'manual';
    }
    game.phase = isBattleReveal ? 'BATTLE_QUESTION_REVEALED' : 'QUESTION_REVEALED';
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public revealAnswer(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    this.revealQuestionInternal(game);
  }

  public showThemeLeaderboard(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    if (game.phase !== 'QUESTION_REVEALED') {
      throw new GameError('INVALID_PHASE', 'Révélez la question avant d’afficher le classement du thème.');
    }
    this.refreshRanks(game);
    game.phase = 'THEME_LEADERBOARD';
    game.updatedAt = Date.now();
  }

  public startBattlePredictions(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    if (game.phase !== 'THEME_LEADERBOARD') {
      throw new GameError('INVALID_PHASE', 'Affichez le classement du thème avant la Battle.');
    }
    const theme = this.getCurrentThemeMeta(game);
    if (!theme) {
      throw new GameError('NO_THEME', 'Thème actif introuvable.');
    }

    const selection = selectBattleFinalists(Array.from(game.teams.values()));
    if (!selection.finalists) {
      throw new GameError('NOT_ENOUGH_TEAMS', 'Il faut au moins deux équipes pour lancer une Battle.');
    }

    const [f1, f2] = selection.finalists;
    const t1 = game.teams.get(f1)!;
    const t2 = game.teams.get(f2)!;

    const pool = getQuestionsByTheme(theme.id);
    const battleQuestions = pickBattleQuestions(
      pool,
      game.usedQuestionIds,
      game.settings.battleQuestionsCount
    );

    // If bank ever runs low on unused questions, allow picking from full theme pool as fallback
    const queue =
      battleQuestions.length > 0
        ? battleQuestions
        : pickBattleQuestions(pool, new Set(), game.settings.battleQuestionsCount);

    game.battle = {
      themeId: theme.id,
      themeName: theme.name,
      finalistIds: [t1.id, t2.id],
      tiedCandidateIds: selection.tiedCandidateIds,
      predictionsOpen: true,
      predictionsByTeam: new Map(),
      questionQueue: queue,
      currentBattleQuestionNumber: 0,
      totalBattleQuestions: queue.length,
      isTiebreaker: false,
      needsTiebreaker: false,
      stats: [
        { teamId: t1.id, teamName: t1.name, correctCount: 0, totalResponseMs: 0 },
        { teamId: t2.id, teamName: t2.name, correctCount: 0, totalResponseMs: 0 },
      ],
      winnerTeamId: null,
      winningReason: null,
      correctPredictors: [],
      resolved: false,
    };

    game.nextQuestionDoublePoints = false;
    game.phase = 'PREDICTION_OPEN';
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public overrideBattleFinalists(
    code: string,
    masterToken: string,
    finalistIds: [string, string]
  ): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    if (!game.battle || (game.phase !== 'PREDICTION_OPEN' && game.phase !== 'PREDICTION_LOCKED')) {
      throw new GameError('INVALID_PHASE', 'Impossible de modifier les finalistes à cette étape.');
    }
    const [id1, id2] = finalistIds;
    if (id1 === id2) {
      throw new GameError('INVALID_FINALISTS', 'Sélectionnez deux équipes différentes.');
    }
    const t1 = game.teams.get(id1);
    const t2 = game.teams.get(id2);
    if (!t1 || !t2) {
      throw new GameError('TEAM_NOT_FOUND', 'Finaliste introuvable.');
    }

    game.battle.finalistIds = [id1, id2];
    game.battle.tiedCandidateIds = [];
    game.battle.predictionsByTeam.delete(id1);
    game.battle.predictionsByTeam.delete(id2);
    game.battle.stats = [
      { teamId: t1.id, teamName: t1.name, correctCount: 0, totalResponseMs: 0 },
      { teamId: t2.id, teamName: t2.name, correctCount: 0, totalResponseMs: 0 },
    ];
    game.updatedAt = Date.now();
  }

  public submitPrediction(
    code: string,
    teamToken: string,
    targetTeamId: string
  ): { teamId: string; targetTeamId: string } {
    const game = this.requireGame(code);
    const team = this.requireTeamByToken(game, teamToken);

    if (game.phase !== 'PREDICTION_OPEN' || !game.battle || !game.battle.predictionsOpen) {
      throw new GameError('PREDICTIONS_CLOSED', 'Les pronostics ne sont pas ouverts.');
    }
    if (game.battle.finalistIds.includes(team.id)) {
      throw new GameError('FINALIST_CANNOT_PREDICT', 'Les équipes en Battle ne peuvent pas pronostiquer.');
    }
    if (!game.battle.finalistIds.includes(targetTeamId)) {
      throw new GameError('INVALID_TARGET', 'Pronostic invalide.');
    }

    game.battle.predictionsByTeam.set(team.id, targetTeamId);
    game.updatedAt = Date.now();
    return { teamId: team.id, targetTeamId };
  }

  public lockPredictions(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    if (!game.battle || (game.phase !== 'PREDICTION_OPEN' && game.phase !== 'PREDICTION_LOCKED')) {
      throw new GameError('INVALID_PHASE', 'Aucune phase de pronostic active.');
    }
    game.battle.predictionsOpen = false;
    game.phase = 'PREDICTION_LOCKED';
    game.updatedAt = Date.now();
  }

  public startBattleIntro(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    if (!game.battle || (game.phase !== 'PREDICTION_LOCKED' && game.phase !== 'PREDICTION_OPEN')) {
      throw new GameError('INVALID_PHASE', 'Verrouillez les pronostics avant de lancer le duel.');
    }
    game.battle.predictionsOpen = false;
    game.phase = 'BATTLE_INTRO';
    game.updatedAt = Date.now();
  }

  public launchNextBattleQuestion(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    if (!game.battle) {
      throw new GameError('NO_BATTLE', 'Aucune Battle active.');
    }
    const allowed: GamePhase[] = ['BATTLE_INTRO', 'BATTLE_QUESTION_REVEALED', 'BATTLE_RESULT'];
    if (!allowed.includes(game.phase)) {
      throw new GameError('INVALID_PHASE', 'Impossible de lancer la question de Battle maintenant.');
    }

    const nextQ = game.battle.questionQueue.shift();
    if (!nextQ) {
      throw new GameError('NO_MORE_BATTLE_QUESTIONS', 'Toutes les questions prévues pour cette Battle sont terminées.');
    }

    game.usedQuestionIds.add(nextQ.id);
    game.battle.currentBattleQuestionNumber += 1;
    game.battle.isTiebreaker = false;
    game.battle.needsTiebreaker = false;
    game.currentQuestionData = nextQ;
    game.currentQuestionOpenedAt = Date.now();
    game.currentQuestionIsBattle = true;
    game.currentQuestionIsTiebreaker = false;
    game.currentQuestionPointMultiplier = 1;
    game.currentQuestionScored = false;
    game.lastClosedReason = null;
    game.answersByTeam.clear();
    game.lastQuestionResults = null;
    game.lastRevealedQuestion = null;
    game.phase = 'BATTLE_QUESTION_ACTIVE';
    this.scheduleQuestionTimer(game);
    game.updatedAt = Date.now();
  }

  public launchBattleTiebreaker(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    if (!game.battle) {
      throw new GameError('NO_BATTLE', 'Aucune Battle active.');
    }
    const pool = getQuestionsByTheme(game.battle.themeId);
    const picked = pickBattleQuestions(pool, game.usedQuestionIds, 1);
    const question = picked[0] ?? pickBattleQuestions(pool, new Set(), 1)[0];
    if (!question) {
      throw new GameError('NO_QUESTION', 'Aucune question de départage disponible.');
    }

    game.usedQuestionIds.add(question.id);
    game.battle.currentBattleQuestionNumber += 1;
    game.battle.totalBattleQuestions = Math.max(
      game.battle.totalBattleQuestions,
      game.battle.currentBattleQuestionNumber
    );
    game.battle.isTiebreaker = true;
    game.battle.needsTiebreaker = false;
    game.currentQuestionData = question;
    game.currentQuestionOpenedAt = Date.now();
    game.currentQuestionIsBattle = true;
    game.currentQuestionIsTiebreaker = true;
    game.currentQuestionPointMultiplier = 1;
    game.currentQuestionScored = false;
    game.lastClosedReason = null;
    game.answersByTeam.clear();
    game.lastQuestionResults = null;
    game.lastRevealedQuestion = null;
    game.phase = 'BATTLE_QUESTION_ACTIVE';
    this.scheduleQuestionTimer(game);
    game.updatedAt = Date.now();
  }

  public revealBattleResult(code: string, masterToken: string, manualWinnerId?: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    if (!game.battle) {
      throw new GameError('NO_BATTLE', 'Aucune Battle active.');
    }
    if (game.phase === 'BATTLE_RESULT' && game.battle.resolved) {
      return; // Idempotent
    }
    if (game.phase !== 'BATTLE_QUESTION_REVEALED' && game.phase !== 'BATTLE_RESULT') {
      throw new GameError('INVALID_PHASE', 'Révélez la question de Battle avant d’annoncer le vainqueur.');
    }

    const battle = game.battle;
    let winnerTeamId: string | null = null;
    let reason: 'correct' | 'speed' | 'master' | null = null;

    if (manualWinnerId && battle.finalistIds.includes(manualWinnerId)) {
      winnerTeamId = manualWinnerId;
      reason = 'master';
    } else {
      const outcome = determineBattleWinner(battle.stats);
      winnerTeamId = outcome.winnerTeamId;
      reason = outcome.reason;
    }

    if (!winnerTeamId) {
      battle.needsTiebreaker = true;
      game.phase = 'BATTLE_QUESTION_REVEALED';
      game.updatedAt = Date.now();
      return;
    }

    if (!battle.resolved) {
      this.refreshRanks(game, true);
      const winner = game.teams.get(winnerTeamId);
      if (winner) {
        winner.score += game.settings.battleBonusPoints;
        winner.battleWins += 1;
      }

      const correctPredictors = computePredictionWinners(
        battle.predictionsByTeam,
        battle.finalistIds,
        winnerTeamId
      );
      for (const pid of correctPredictors) {
        const predictor = game.teams.get(pid);
        if (predictor) {
          predictor.score += game.settings.predictionBonusPoints;
          predictor.predictionHits += 1;
        }
      }

      battle.winnerTeamId = winnerTeamId;
      battle.winningReason = reason;
      battle.correctPredictors = correctPredictors;
      battle.needsTiebreaker = false;
      battle.resolved = true;

      game.history.push({
        themeId: battle.themeId,
        themeName: battle.themeName,
        battleWinnerId: winnerTeamId,
        finalistIds: [...battle.finalistIds] as [string, string],
        correctPredictors: [...correctPredictors],
      });

      this.refreshRanks(game, false);
    }

    game.phase = 'BATTLE_RESULT';
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public advanceToNextTheme(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);

    const allowed: GamePhase[] = ['THEME_LEADERBOARD', 'BATTLE_RESULT'];
    if (!allowed.includes(game.phase)) {
      throw new GameError('INVALID_PHASE', 'Terminez le thème ou la Battle avant de passer au suivant.');
    }

    // Record history entry if skipped Battle directly from THEME_LEADERBOARD
    if (game.phase === 'THEME_LEADERBOARD') {
      const theme = this.getCurrentThemeMeta(game);
      if (theme) {
        game.history.push({
          themeId: theme.id,
          themeName: theme.name,
          battleWinnerId: null,
          finalistIds: null,
          correctPredictors: [],
        });
      }
    }

    const nextIndex = game.currentThemeIndex + 1;
    if (nextIndex >= game.settings.selectedThemeIds.length) {
      game.phase = 'FINAL_LEADERBOARD';
      game.updatedAt = Date.now();
      return;
    }

    this.prepareTheme(game, nextIndex);
  }

  public finishGame(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    this.clearGameTimers(game.code);
    game.paused = false;
    game.pausedRemainingMs = null;
    game.nextQuestionDoublePoints = false;
    game.currentQuestionEndsAt = null;
    this.refreshRanks(game);
    game.registrationOpen = false;
    game.phase = 'PODIUM';
    game.podiumStep = 'INTRO';
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public showFinalLeaderboard(code: string, masterToken: string): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    this.clearGameTimers(game.code);
    game.paused = false;
    game.pausedRemainingMs = null;
    game.nextQuestionDoublePoints = false;
    game.currentQuestionEndsAt = null;
    this.refreshRanks(game);
    game.phase = 'FINAL_LEADERBOARD';
    game.updatedAt = Date.now();
    this.scheduleSnapshot();
  }

  public setPodiumStep(code: string, masterToken: string, step: PodiumStep): void {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    if (game.phase !== 'PODIUM') {
      game.phase = 'PODIUM';
    }
    game.podiumStep = step;
    game.updatedAt = Date.now();
  }

  public exportResults(code: string, masterToken: string): ExportedGameResult {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    this.refreshRanks(game);
    const ranked = sortTeamsByOverallRank(Array.from(game.teams.values()));
    return {
      exportedAt: new Date().toISOString(),
      gameCode: game.code,
      settings: {
        ...game.settings,
        selectedThemeIds: [...game.settings.selectedThemeIds],
      },
      podium: ranked.map((t, idx) => ({
        rank: idx + 1,
        teamName: t.name,
        members: [...t.members],
        score: t.score,
        totalCorrectCount: t.totalCorrectCount,
        battleWins: t.battleWins,
        predictionHits: t.predictionHits,
        bestStreak: t.bestStreak,
      })),
      history: game.history.map((h) => ({ ...h })),
    };
  }

  public closeGame(code: string, masterToken: string): string[] {
    const game = this.requireGame(code);
    this.assertMaster(game, masterToken);
    const socketIds = Array.from(game.teams.values())
      .map((t) => t.socketId)
      .filter((id): id is string => Boolean(id));
    this.clearGameTimers(game.code);
    this.games.delete(game.code);
    this.scheduleSnapshot();
    return socketIds;
  }

  /** Clean up stale games inactive for more than 12 hours to protect server RAM. */
  public pruneExpiredGames(maxIdleMs = 12 * 60 * 60 * 1000): number {
    const now = Date.now();
    let removed = 0;
    for (const [code, game] of this.games.entries()) {
      // Partie abandonnée : plus aucun écran, télécommande ni équipe connectés.
      const someoneConnected =
        game.displaySocketIds.size > 0 ||
        game.remoteSocketIds.size > 0 ||
        Array.from(game.teams.values()).some((team) => team.socketId !== null);
      if (someoneConnected) this.emptySince.delete(code);
      else if (!this.emptySince.has(code)) this.emptySince.set(code, now);
      const abandoned = now - (this.emptySince.get(code) ?? now) >= EMPTY_GAME_GRACE_MS;

      if (abandoned || now - game.updatedAt > maxIdleMs) {
        this.emptySince.delete(code);
        this.clearGameTimers(code);
        this.games.delete(code);
        removed += 1;
      }
    }
    if (removed > 0) {
      this.scheduleSnapshot();
    }
    return removed;
  }
}
