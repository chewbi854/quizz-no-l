import crypto from 'node:crypto';
import {
  DIFFICULTY_POINTS,
  MAX_SPEED_BONUS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from '../../shared/constants.ts';
import type {
  AvatarConfig,
  ClanConfig,
  Difficulty,
  QuestionData,
  SpecialAward,
  TeamQuestionResult,
} from '../../shared/types.ts';

export interface SubmittedAnswer {
  teamId: string;
  teamName: string;
  selectedIndex: number;
  receivedAt: number;
  responseMs: number;
}

export interface RankableTeam {
  id: string;
  name: string;
  score: number;
  themeScore: number;
  themeCorrectCount: number;
  themeTotalResponseMs: number;
  totalResponseMs?: number;
  totalCorrectCount: number;
  joinedAt: number;
}

export interface BattleScoreEntry {
  teamId: string;
  teamName: string;
  correctCount: number;
  totalResponseMs: number;
}

export function generateRoomCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    const bytes = crypto.randomBytes(ROOM_CODE_LENGTH);
    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  throw new Error('Impossible de générer un code de partie unique.');
}

export function generateSecureToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function safeTokenEquals(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getBasePoints(difficulty: Difficulty): number {
  return DIFFICULTY_POINTS[difficulty];
}

/**
 * Computes authoritative question results from server-recorded submissions.
 * Guarantees each team receives at most one result and enforces strictly decreasing speed bonuses
 * ordered by server arrival timestamp so faster correct answers always earn strictly more points.
 */
export function scoreQuestion(
  question: QuestionData,
  teams: Array<{ id: string; name: string }>,
  answersByTeam: Map<string, SubmittedAnswer>,
  options: {
    speedBonusEnabled: boolean;
    isBattle: boolean;
    questionDurationMs?: number;
    pointMultiplier?: 1 | 2;
  }
): TeamQuestionResult[] {
  const multiplier: 1 | 2 = !options.isBattle && options.pointMultiplier === 2 ? 2 : 1;
  const baseValue = options.isBattle ? 0 : getBasePoints(question.difficulty);
  const durationMs =
    options.questionDurationMs && options.questionDurationMs > 0
      ? options.questionDurationMs
      : 30_000;

  // Order correct submissions strictly by server arrival timestamp (then responseMs, then teamId for determinism)
  const correctOrdered = Array.from(answersByTeam.values())
    .filter((ans) => ans.selectedIndex === question.correctIndex)
    .sort((a, b) => a.receivedAt - b.receivedAt || a.responseMs - b.responseMs || a.teamId.localeCompare(b.teamId));

  const speedRankMap = new Map<string, number>();
  const speedBonusMap = new Map<string, number>();
  const maxBonus = Math.max(MAX_SPEED_BONUS, correctOrdered.length);
  let prevAwarded = Infinity;

  correctOrdered.forEach((ans, idx) => {
    speedRankMap.set(ans.teamId, idx);
    if (options.isBattle || !options.speedBonusEnabled) {
      speedBonusMap.set(ans.teamId, 0);
      return;
    }
    const clampedMs = Math.max(0, ans.responseMs);
    const ratio = Math.max(0, 1 - clampedMs / durationMs);
    const rawBonus = Math.round(maxBonus * ratio);
    const minFloor = Math.max(0, correctOrdered.length - 1 - idx);
    let awarded = Math.max(minFloor, rawBonus);
    if (idx > 0 && awarded >= prevAwarded) {
      awarded = prevAwarded - 1;
    }
    prevAwarded = awarded;
    speedBonusMap.set(ans.teamId, awarded);
  });

  return teams.map((team) => {
    const answer = answersByTeam.get(team.id);
    if (!answer) {
      return {
        teamId: team.id,
        teamName: team.name,
        selectedIndex: null,
        isCorrect: false,
        basePoints: 0,
        speedBonus: 0,
        speedRank: null,
        totalEarned: 0,
        pointMultiplier: multiplier,
        responseMs: null,
      };
    }

    const isCorrect = answer.selectedIndex === question.correctIndex;
    if (!isCorrect) {
      return {
        teamId: team.id,
        teamName: team.name,
        selectedIndex: answer.selectedIndex,
        isCorrect: false,
        basePoints: 0,
        speedBonus: 0,
        speedRank: null,
        totalEarned: 0,
        pointMultiplier: multiplier,
        responseMs: answer.responseMs,
      };
    }

    const rankZeroBased = speedRankMap.get(team.id) ?? -1;
    const basePoints = baseValue * multiplier;
    const speedBonus = (speedBonusMap.get(team.id) ?? 0) * multiplier;

    return {
      teamId: team.id,
      teamName: team.name,
      selectedIndex: answer.selectedIndex,
      isCorrect: true,
      basePoints,
      speedBonus,
      speedRank: options.isBattle ? null : rankZeroBased + 1,
      totalEarned: basePoints + speedBonus,
      pointMultiplier: multiplier,
      responseMs: answer.responseMs,
    };
  });
}

export function sortTeamsByOverallRank<T extends RankableTeam>(teams: T[]): T[] {
  return [...teams].sort(
    (a, b) =>
      b.score - a.score ||
      b.totalCorrectCount - a.totalCorrectCount ||
      (a.totalResponseMs ?? 0) - (b.totalResponseMs ?? 0) ||
      a.joinedAt - b.joinedAt ||
      a.name.localeCompare(b.name, 'fr')
  );
}

export function sortTeamsByThemePerformance<T extends RankableTeam>(teams: T[]): T[] {
  return [...teams].sort(
    (a, b) =>
      b.themeScore - a.themeScore ||
      b.themeCorrectCount - a.themeCorrectCount ||
      a.themeTotalResponseMs - b.themeTotalResponseMs ||
      a.joinedAt - b.joinedAt
  );
}

export function selectBattleFinalists<T extends RankableTeam>(
  teams: T[]
): { finalists: [string, string] | null; tiedCandidateIds: string[] } {
  if (teams.length < 2) {
    return { finalists: null, tiedCandidateIds: [] };
  }
  const sorted = sortTeamsByThemePerformance(teams);
  const first = sorted[0];
  const second = sorted[1];

  // Check if second place is perfectly tied with third place
  const perfectTieKey = (t: RankableTeam) =>
    `${t.themeScore}:${t.themeCorrectCount}:${t.themeTotalResponseMs}`;

  const secondKey = perfectTieKey(second);
  const tiedAtSecond = sorted.filter((t) => perfectTieKey(t) === secondKey);
  const tiedCandidateIds = tiedAtSecond.length > 1 ? tiedAtSecond.map((t) => t.id) : [];

  return {
    finalists: [first.id, second.id],
    tiedCandidateIds,
  };
}

export function determineBattleWinner(
  stats: [BattleScoreEntry, BattleScoreEntry]
): { winnerTeamId: string | null; reason: 'correct' | 'speed' | null } {
  const [a, b] = stats;
  if (a.correctCount > b.correctCount) {
    return { winnerTeamId: a.teamId, reason: 'correct' };
  }
  if (b.correctCount > a.correctCount) {
    return { winnerTeamId: b.teamId, reason: 'correct' };
  }
  if (a.totalResponseMs < b.totalResponseMs) {
    return { winnerTeamId: a.teamId, reason: 'speed' };
  }
  if (b.totalResponseMs < a.totalResponseMs) {
    return { winnerTeamId: b.teamId, reason: 'speed' };
  }
  return { winnerTeamId: null, reason: null };
}

export function computePredictionWinners(
  predictionsByTeam: Map<string, string>,
  finalistIds: [string, string],
  winnerTeamId: string
): string[] {
  const winners: string[] = [];
  for (const [teamId, targetId] of predictionsByTeam.entries()) {
    if (finalistIds.includes(teamId)) continue;
    if (targetId === winnerTeamId) {
      winners.push(teamId);
    }
  }
  return winners;
}

export interface AwardCandidateTeam {
  id: string;
  name: string;
  avatar: AvatarConfig;
  clan: ClanConfig;
  score: number;
  totalCorrectCount: number;
  totalResponseMs: number;
  bestStreak: number;
  predictionHits: number;
  joinedAt: number;
}

/**
 * Computes end-of-game special awards so standout performances beyond 1st place are celebrated.
 */
export function computeSpecialAwards(teams: AwardCandidateTeam[]): SpecialAward[] {
  const awards: SpecialAward[] = [];
  if (teams.length === 0) return awards;

  const bestStreakTeam = [...teams]
    .filter((t) => t.bestStreak >= 1)
    .sort(
      (a, b) =>
        b.bestStreak - a.bestStreak ||
        b.totalCorrectCount - a.totalCorrectCount ||
        a.totalResponseMs - b.totalResponseMs ||
        a.joinedAt - b.joinedAt
    )[0];

  if (bestStreakTeam) {
    awards.push({
      id: 'best_streak',
      title: 'Meilleure série',
      subtitle: 'Plus longue suite de bonnes réponses',
      teamId: bestStreakTeam.id,
      teamName: bestStreakTeam.name,
      valueLabel: `${bestStreakTeam.bestStreak} bonne${bestStreakTeam.bestStreak > 1 ? 's' : ''} d’affilée`,
      avatar: bestStreakTeam.avatar,
      clan: bestStreakTeam.clan,
    });
  }

  const bestPredictorTeam = [...teams]
    .filter((t) => t.predictionHits >= 1)
    .sort(
      (a, b) =>
        b.predictionHits - a.predictionHits ||
        b.score - a.score ||
        a.totalResponseMs - b.totalResponseMs ||
        a.joinedAt - b.joinedAt
    )[0];

  if (bestPredictorTeam) {
    awards.push({
      id: 'best_predictor',
      title: 'Roi des pronostics',
      subtitle: 'Plus grand flair sur les Battles',
      teamId: bestPredictorTeam.id,
      teamName: bestPredictorTeam.name,
      valueLabel: `${bestPredictorTeam.predictionHits} bon${bestPredictorTeam.predictionHits > 1 ? 's' : ''} pronostic${bestPredictorTeam.predictionHits > 1 ? 's' : ''}`,
      avatar: bestPredictorTeam.avatar,
      clan: bestPredictorTeam.clan,
    });
  }

  return awards;
}

/**
 * Selects up to `count` unused questions for a theme ordered progressively from facile -> expert.
 */
function rawPickThemeQuestions(
  pool: QuestionData[],
  usedIds: Set<string>,
  count: number
): QuestionData[] {
  const difficultyOrder: Record<Difficulty, number> = {
    facile: 0,
    moyen: 1,
    difficile: 2,
    expert: 3,
  };

  const available = pool.filter((q) => !usedIds.has(q.id));
  if (available.length === 0) return [];

  // Group by difficulty, shuffle inside each group
  const byDiff: Record<Difficulty, QuestionData[]> = {
    facile: [],
    moyen: [],
    difficile: [],
    expert: [],
  };
  for (const q of available) {
    byDiff[q.difficulty].push(q);
  }
  for (const diff of Object.keys(byDiff) as Difficulty[]) {
    const arr = byDiff[diff];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  const picked: QuestionData[] = [];
  const tiers: Difficulty[] = ['facile', 'moyen', 'difficile', 'expert'];

  // Round-robin through difficulty tiers to keep balanced progression
  let cursor = 0;
  while (picked.length < count) {
    let added = false;
    for (let offset = 0; offset < tiers.length; offset += 1) {
      const tier = tiers[(cursor + offset) % tiers.length];
      if (byDiff[tier].length > 0 && picked.length < count) {
        picked.push(byDiff[tier].shift()!);
        added = true;
      }
    }
    if (!added) break;
    cursor += 1;
  }

  return picked.sort((a, b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty]);
}

/**
 * Selects up to `count` unused questions for Battle duels and tiebreakers,
 * drawing randomly strictly from hardest tiers first: expert -> difficile -> moyen -> facile.
 */
function rawPickBattleQuestions(
  pool: QuestionData[],
  usedIds: Set<string>,
  count: number
): QuestionData[] {
  if (count <= 0) return [];
  const available = pool.filter((q) => !usedIds.has(q.id));
  if (available.length === 0) return [];

  const byDiff: Record<Difficulty, QuestionData[]> = {
    facile: [],
    moyen: [],
    difficile: [],
    expert: [],
  };
  for (const q of available) {
    byDiff[q.difficulty].push(q);
  }
  for (const diff of Object.keys(byDiff) as Difficulty[]) {
    const arr = byDiff[diff];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  const priority: Difficulty[] = ['expert', 'difficile', 'moyen', 'facile'];
  const picked: QuestionData[] = [];
  for (const tier of priority) {
    while (picked.length < count && byDiff[tier].length > 0) {
      picked.push(byDiff[tier].shift()!);
    }
    if (picked.length >= count) break;
  }

  return picked;
}

export function pickThemeQuestions(pool: QuestionData[], usedIds: Set<string>, count: number): QuestionData[] {
  return varyFamilies(rawPickThemeQuestions(pool, usedIds, count), pool, usedIds);
}

export function pickBattleQuestions(pool: QuestionData[], usedIds: Set<string>, count: number): QuestionData[] {
  return varyFamilies(rawPickBattleQuestions(pool, usedIds, count), pool, usedIds);
}

/** « Famille » d’une question : deux questions de même famille se ressemblent trop. */
export function questionFamily(prompt: string): string {
  const text = prompt.toLowerCase();
  if (/chef-lieu|préfecture|département/.test(text)) return 'departement';
  if (/capitale/.test(text)) return 'capitale';
  if (/en quelle année/.test(text)) return 'annee';
  return text.split(/\s+/).slice(0, 3).join(' ');
}

/** Remplace les doublons de famille par une question de même difficulté, au hasard. */
function varyFamilies(picked: QuestionData[], pool: QuestionData[], usedIds: Set<string>): QuestionData[] {
  const families = new Set<string>();
  const ids = new Set(picked.map((q) => q.id));
  return picked.map((question) => {
    let chosen = question;
    if (families.has(questionFamily(question.prompt))) {
      const others = pool.filter(
        (q) =>
          q.difficulty === question.difficulty &&
          !usedIds.has(q.id) &&
          !ids.has(q.id) &&
          !families.has(questionFamily(q.prompt))
      );
      if (others.length > 0) {
        chosen = others[crypto.randomInt(others.length)];
        ids.add(chosen.id);
      }
    }
    families.add(questionFamily(chosen.prompt));
    return chosen;
  });
}
