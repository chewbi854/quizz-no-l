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
export const MAX_AVATAR_PHOTO_DATA_URL_LENGTH = 120_000;
export const AVATAR_PHOTO_DATA_URL_RE = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;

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

export const MAX_SPEED_BONUS = 100;

export const ANSWER_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const ANSWER_CHOICE_STYLES = [
  { letter: 'A', colorName: 'Bleu', bg: '#2563EB', text: '#F8FAFC', badgeBg: '#F8FAFC', badgeText: '#1D4ED8', border: '#1D4ED8' },
  { letter: 'B', colorName: 'Jaune', bg: '#FACC15', text: '#0B1426', badgeBg: '#0B1426', badgeText: '#FACC15', border: '#CA8A04' },
  { letter: 'C', colorName: 'Rouge', bg: '#DC2626', text: '#F8FAFC', badgeBg: '#F8FAFC', badgeText: '#991B1B', border: '#991B1B' },
  { letter: 'D', colorName: 'Vert', bg: '#15803D', text: '#F8FAFC', badgeBg: '#F8FAFC', badgeText: '#14532D', border: '#166534' },
] as const;

export const CLAN_COLORS = [
  { id: 'or', label: 'Or studio', hex: '#F5B82E' },
  { id: 'corail', label: 'Corail', hex: '#E1495E' },
  { id: 'cobalt', label: 'Cobalt', hex: '#2563EB' },
  { id: 'emeraude', label: 'Émeraude', hex: '#10B981' },
  { id: 'rubis', label: 'Rubis', hex: '#C81E4B' },
  { id: 'ambre', label: 'Ambre', hex: '#F59E0B' },
  { id: 'ocean', label: 'Océan', hex: '#0284C7' },
  { id: 'mandarine', label: 'Mandarine', hex: '#EA580C' },
  { id: 'indigo', label: 'Indigo', hex: '#4F46E5' },
  { id: 'turquoise', label: 'Turquoise', hex: '#0D9488' },
  { id: 'menthe', label: 'Menthe', hex: '#047857' },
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
