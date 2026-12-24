export type Difficulty = 'facile' | 'moyen' | 'difficile' | 'expert';

export type GamePhase =
  | 'LOBBY'
  | 'THEME_INTRO'
  | 'QUESTION_ACTIVE'
  | 'QUESTION_CLOSED'
  | 'QUESTION_REVEALED'
  | 'THEME_LEADERBOARD'
  | 'PREDICTION_OPEN'
  | 'PREDICTION_LOCKED'
  | 'BATTLE_INTRO'
  | 'BATTLE_QUESTION_ACTIVE'
  | 'BATTLE_QUESTION_CLOSED'
  | 'BATTLE_QUESTION_REVEALED'
  | 'BATTLE_RESULT'
  | 'FINAL_LEADERBOARD'
  | 'PODIUM';

export type PodiumStep = 'INTRO' | 'THIRD' | 'SECOND' | 'FIRST' | 'COMPLETE';

export interface AvatarConfig {
  faceShape: string;
  skinTone: string;
  hairStyle: string;
  hairColor: string;
  eyeStyle: string;
  eyeColor: string;
  eyebrowStyle: string;
  noseStyle: string;
  mouthStyle: string;
  outfitStyle: string;
  outfitColor: string;
  glassesStyle: string;
  headwearStyle: string;
  accessoryStyle: string;
  decorStyle: string;
  backgroundStyle: string;
  expression: string;
  photoDataUrl?: string;
}

export interface ClanConfig {
  primaryColor: string;
  secondaryColor: string;
  emblem: string;
}

export interface PublicTeam {
  id: string;
  name: string;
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
  hasAnsweredCurrent: boolean;
  joinedAt: number;
  joinedLate?: boolean;
}

export interface ScoreAdjustmentRecord {
  teamId: string;
  teamName: string;
  delta: number;
  newScore: number;
  at: number;
}

export interface ThemeMeta {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  icon: string;
  questionCount: number;
}

export interface QuestionData {
  id: string;
  themeId: string;
  difficulty: Difficulty;
  prompt: string;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

/** Public question view sent to players BEFORE reveal (never includes correctIndex or explanation). */
export interface PublicQuestion {
  id: string;
  themeId: string;
  themeName: string;
  difficulty: Difficulty;
  basePoints: number;
  prompt: string;
  choices: [string, string, string, string];
  questionNumber: number;
  totalQuestions: number;
  isBattle: boolean;
  isTiebreaker?: boolean;
  pointMultiplier?: 1 | 2;
  openedAt: number;
  durationSeconds: number;
  endsAt: number | null;
}

export interface RevealedQuestion extends PublicQuestion {
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface TeamQuestionResult {
  teamId: string;
  teamName: string;
  selectedIndex: number | null;
  isCorrect: boolean;
  basePoints: number;
  speedBonus: number;
  speedRank: number | null;
  totalEarned: number;
  pointMultiplier?: 1 | 2;
  responseMs: number | null;
  skipped?: boolean;
}

export interface GameSettings {
  speedBonusEnabled: boolean;
  questionsPerTheme: number;
  battleQuestionsCount: number;
  battleBonusPoints: number;
  predictionBonusPoints: number;
  questionTimerSeconds: number;
  selectedThemeIds: string[];
}

export interface BattleTeamStats {
  teamId: string;
  teamName: string;
  correctCount: number;
  totalResponseMs: number;
}

export interface BattleState {
  themeId: string;
  themeName: string;
  finalistIds: [string, string];
  tiedCandidateIds: string[]; // If > 2 teams tied for top-2 selection, master can resolve
  predictionsOpen: boolean;
  predictionCount: number;
  predictedTeamIds: string[]; // Only IDs of teams that have submitted, never which finalist they picked until locked/resolved
  myPredictionTargetId?: string | null; // Private to player view
  currentBattleQuestionNumber: number;
  totalBattleQuestions: number;
  isTiebreaker: boolean;
  needsTiebreaker: boolean;
  stats: [BattleTeamStats, BattleTeamStats];
  winnerTeamId: string | null;
  winningReason: 'correct' | 'speed' | 'master' | null;
  correctPredictors: string[];
  predictionBonusPoints: number;
  battleBonusPoints: number;
}

export interface MasterBattleExtras {
  predictionsByTeam: Record<string, string>;
}

export interface GameHistoryEntry {
  themeId: string;
  themeName: string;
  battleWinnerId: string | null;
  finalistIds: [string, string] | null;
  correctPredictors: string[];
}

export interface SpecialAward {
  id: 'best_streak' | 'best_predictor';
  title: string;
  subtitle: string;
  teamId: string;
  teamName: string;
  valueLabel: string;
  avatar: AvatarConfig;
  clan: ClanConfig;
}

export interface PublicGameState {
  code: string;
  phase: GamePhase;
  registrationOpen: boolean;
  started: boolean;
  paused: boolean;
  pausedRemainingMs: number | null;
  settings: GameSettings;
  availableThemes: ThemeMeta[];
  currentThemeIndex: number;
  currentTheme: ThemeMeta | null;
  currentQuestion: PublicQuestion | null;
  revealedQuestion: RevealedQuestion | null;
  lastQuestionResults: TeamQuestionResult[] | null;
  nextQuestionDoublePoints: boolean;
  answeredTeamIds: string[];
  expectedAnswerCount: number;
  remainingAnswerCount: number;
  closedReason: 'manual' | 'timeout' | 'all_answered' | 'skipped' | null;
  lastScoreAdjustment: ScoreAdjustmentRecord | null;
  teams: PublicTeam[];
  battle: BattleState | null;
  specialAwards: SpecialAward[];
  podiumStep: PodiumStep;
  history: GameHistoryEntry[];
  updatedAt: number;
  remoteConnected?: boolean;
  myTeamId?: string;
  myAnswerIndex?: number | null;
  myLastResult?: TeamQuestionResult | null;
}

export interface MasterGameState extends PublicGameState {
  masterQuestionAnswerIndex: number | null;
  masterQuestionExplanation: string | null;
  answeredDetails: Array<{ teamId: string; teamName: string; responseMs: number }>;
  masterBattleExtras: MasterBattleExtras | null;
  usedQuestionCount: number;
}

export interface AckResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export interface ExportedGameResult {
  exportedAt: string;
  gameCode: string;
  settings: GameSettings;
  podium: Array<{
    rank: number;
    teamName: string;
    members: string[];
    score: number;
    totalCorrectCount: number;
    battleWins: number;
    predictionHits: number;
    bestStreak: number;
  }>;
  history: GameHistoryEntry[];
}
