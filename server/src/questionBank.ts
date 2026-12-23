import type { QuestionData, ThemeMeta } from '../../shared/types.ts';
import { ANIMAUX_QUESTIONS } from './questions/animaux.ts';
import { CINEMA_QUESTIONS } from './questions/cinema.ts';
import { CULTURE_QUESTIONS } from './questions/culture.ts';
import { GASTRONOMIE_QUESTIONS } from './questions/gastronomie.ts';
import { GEOGRAPHIE_QUESTIONS } from './questions/geographie.ts';
import { HISTOIRE_QUESTIONS } from './questions/histoire.ts';
import { INVENTIONS_QUESTIONS } from './questions/inventions.ts';
import { MUSIQUE_QUESTIONS } from './questions/musique.ts';
import { SCIENCES_QUESTIONS } from './questions/sciences.ts';
import { SPORT_QUESTIONS } from './questions/sport.ts';

export const THEME_DEFINITIONS: Array<Omit<ThemeMeta, 'questionCount'>> = [
  {
    id: 'geographie',
    name: 'Géographie',
    description: 'Pays, capitales, départements français, fleuves, montagnes et merveilles.',
    accentColor: '#0D9488',
    icon: 'globe',
  },
  {
    id: 'histoire',
    name: 'Histoire',
    description: 'Grandes époques, personnages célèbres et événements marquants.',
    accentColor: '#FFB547',
    icon: 'landmark',
  },
  {
    id: 'sciences',
    name: 'Sciences',
    description: 'Espace, corps humain, physique et découvertes naturelles.',
    accentColor: '#2563EB',
    icon: 'atom',
  },
  {
    id: 'animaux',
    name: 'Animaux',
    description: 'Faune sauvage, records surprenants et compagnons du quotidien.',
    accentColor: '#10B981',
    icon: 'paw',
  },
  {
    id: 'sport',
    name: 'Sport',
    description: 'Jeux olympiques, records, équipes et disciplines mythiques.',
    accentColor: '#F16B73',
    icon: 'trophy',
  },
  {
    id: 'cinema',
    name: 'Cinéma',
    description: 'Classiques cultes, dessins animés et grands réalisateurs.',
    accentColor: '#9333EA',
    icon: 'film',
  },
  {
    id: 'musique',
    name: 'Musique',
    description: 'Chanson française, instruments, classique et tubes mondiaux.',
    accentColor: '#EC4899',
    icon: 'music',
  },
  {
    id: 'inventions',
    name: 'Inventions',
    description: 'Objets du quotidien, révolutions techniques et inventeurs.',
    accentColor: '#3B82F6',
    icon: 'lightbulb',
  },
  {
    id: 'gastronomie',
    name: 'Gastronomie',
    description: 'Spécialités françaises, cuisines du monde et douceurs sucrées.',
    accentColor: '#F59E0B',
    icon: 'utensils',
  },
  {
    id: 'culture',
    name: 'Culture générale',
    description: 'Expressions, littérature, traditions et curiosités en tout genre.',
    accentColor: '#14B8A6',
    icon: 'sparkles',
  },
];

export const QUESTION_BANK: QuestionData[] = [
  ...GEOGRAPHIE_QUESTIONS,
  ...HISTOIRE_QUESTIONS,
  ...SCIENCES_QUESTIONS,
  ...ANIMAUX_QUESTIONS,
  ...SPORT_QUESTIONS,
  ...CINEMA_QUESTIONS,
  ...MUSIQUE_QUESTIONS,
  ...INVENTIONS_QUESTIONS,
  ...GASTRONOMIE_QUESTIONS,
  ...CULTURE_QUESTIONS,
];

const QUESTIONS_BY_THEME = new Map<string, QuestionData[]>();
for (const theme of THEME_DEFINITIONS) {
  QUESTIONS_BY_THEME.set(
    theme.id,
    QUESTION_BANK.filter((q) => q.themeId === theme.id)
  );
}

export function getAvailableThemes(): ThemeMeta[] {
  return THEME_DEFINITIONS.map((theme) => ({
    ...theme,
    questionCount: QUESTIONS_BY_THEME.get(theme.id)?.length ?? 0,
  }));
}

export function getQuestionsByTheme(themeId: string): QuestionData[] {
  return QUESTIONS_BY_THEME.get(themeId) ?? [];
}
