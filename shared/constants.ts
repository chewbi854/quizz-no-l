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

export const MAX_SPEED_BONUS = 100;

export const ANSWER_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const ANSWER_CHOICE_STYLES = [
  { letter: 'A', bg: '#2C5FA8', text: '#FAF7F0', badgeBg: '#FAF7F0', badgeText: '#1F4478', border: '#234C87' },
  { letter: 'B', bg: '#D98A1C', text: '#1A140B', badgeBg: '#1A140B', badgeText: '#FAF7F0', border: '#B27014' },
  { letter: 'C', bg: '#B83B66', text: '#FAF7F0', badgeBg: '#FAF7F0', badgeText: '#8A284B', border: '#942C51' },
  { letter: 'D', bg: '#1F8A70', text: '#FAF7F0', badgeBg: '#FAF7F0', badgeText: '#155E4C', border: '#176B57' },
] as const;

export const CLAN_COLORS = [
  { id: 'or', label: 'Or bruni', hex: '#E8A838' },
  { id: 'terracotta', label: 'Terracotta', hex: '#D14B4B' },
  { id: 'cobalt', label: 'Cobalt', hex: '#2C5FA8' },
  { id: 'sauge', label: 'Sauge', hex: '#2E9E75' },
  { id: 'baie', label: 'Baie', hex: '#B83B66' },
  { id: 'ambre', label: 'Ambre', hex: '#D98A1C' },
  { id: 'foret', label: 'Forêt', hex: '#1F8A70' },
  { id: 'brique', label: 'Brique', hex: '#A94438' },
  { id: 'ardoise', label: 'Ardoise', hex: '#4A6FA5' },
  { id: 'cuivre', label: 'Cuivre', hex: '#C26D3A' },
  { id: 'pin', label: 'Vert pin', hex: '#3D7A5A' },
  { id: 'figue', label: 'Figue', hex: '#7A4365' },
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
