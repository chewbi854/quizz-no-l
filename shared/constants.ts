export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const MAX_TEAMS_PER_GAME = 20;
export const MIN_TEAMS_TO_START = 2;
export const DEFAULT_BATTLE_QUESTIONS = 2;
export const DEFAULT_BATTLE_BONUS = 300;
export const DEFAULT_PREDICTION_BONUS = 100;
export const DEFAULT_QUESTIONS_PER_THEME = 4;
export const DEFAULT_QUESTION_TIMER_SECONDS = 30;
export const QUESTION_TIMER_OPTIONS = [0, 15, 20, 30, 45, 60] as const;

/**
 * Automatically scales questions per theme with the number of participating teams
 * so short games stay lively and larger family groups get fair progression.
 */
export function computeAutoQuestionsPerTheme(teamCount: number): number {
  if (teamCount <= 3) return 4;
  if (teamCount <= 5) return 5;
  if (teamCount <= 7) return 6;
  if (teamCount <= 9) return 7;
  return 8;
}

export const DIFFICULTY_POINTS = {
  facile: 100,
  moyen: 200,
  difficile: 300,
  expert: 400,
} as const;

export const DIFFICULTY_LABELS = {
  facile: 'Facile',
  moyen: 'Moyen',
  difficile: 'Difficile',
  expert: 'Expert',
} as const;

export const SPEED_BONUSES = [50, 40, 30, 20, 10] as const;
export const MAX_SPEED_BONUS = 100;

export const ANSWER_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const CLAN_COLORS = [
  { id: 'violet', label: 'Violet', hex: '#6C4BEF' },
  { id: 'turquoise', label: 'Turquoise', hex: '#24C8B5' },
  { id: 'orange', label: 'Orange', hex: '#FFB547' },
  { id: 'corail', label: 'Corail', hex: '#F16B73' },
  { id: 'bleu', label: 'Bleu roi', hex: '#3B82F6' },
  { id: 'emeraude', label: 'Émeraude', hex: '#10B981' },
  { id: 'rose', label: 'Framboise', hex: '#EC4899' },
  { id: 'indigo', label: 'Indigo', hex: '#4F46E5' },
  { id: 'safran', label: 'Safran', hex: '#F59E0B' },
  { id: 'menthe', label: 'Menthe', hex: '#14B8A6' },
  { id: 'cerise', label: 'Cerise', hex: '#EF4444' },
  { id: 'prune', label: 'Prune', hex: '#9333EA' },
] as const;

export const CLAN_EMBLEMS = [
  { id: 'star', label: 'Étoile' },
  { id: 'crown', label: 'Couronne' },
  { id: 'bolt', label: 'Éclair' },
  { id: 'shield', label: 'Bouclier' },
  { id: 'flame', label: 'Flamme' },
  { id: 'heart', label: 'Cœur' },
  { id: 'diamond', label: 'Diamant' },
  { id: 'leaf', label: 'Sapin' },
  { id: 'trophy', label: 'Trophée' },
  { id: 'moon', label: 'Lune' },
] as const;
