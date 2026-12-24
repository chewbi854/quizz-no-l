import { z } from 'zod';
import {
  ACCESSORY_STYLES,
  BACKGROUND_STYLES,
  DECOR_STYLES,
  EXPRESSION_PRESETS,
  EYE_COLORS,
  EYE_STYLES,
  EYEBROW_STYLES,
  FACE_SHAPES,
  GLASSES_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  HEADWEAR_STYLES,
  MOUTH_STYLES,
  NOSE_STYLES,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
  SKIN_TONES,
} from '../../shared/avatarOptions.ts';
import {
  AVATAR_PHOTO_DATA_URL_RE,
  CLAN_EMBLEMS,
  MAX_AVATAR_PHOTO_DATA_URL_LENGTH,
  ROOM_CODE_LENGTH,
} from '../../shared/constants.ts';
import { THEME_DEFINITIONS } from './questionBank.ts';

function idEnum(items: ReadonlyArray<{ readonly id: string }>) {
  const allowed = new Set(items.map((item) => item.id));
  return z.string().refine((val) => allowed.has(val), { message: 'Option invalide.' });
}

const INVISIBLE_OR_CONTROL_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

const cleanVisibleText = (s: string) =>
  s
    .replace(INVISIBLE_OR_CONTROL_RE, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const countAlnumChars = (s: string) =>
  (s.normalize('NFKD').match(/[\p{L}\p{N}]/gu) ?? []).length;

const cleanText = (min: number, max: number) =>
  z
    .string()
    .transform(cleanVisibleText)
    .refine((s) => s.length >= min && s.length <= max, {
      message: `Longueur attendue entre ${min} et ${max} caractères.`,
    })
    .refine((s) => countAlnumChars(s) >= Math.min(2, min), {
      message: 'Le nom doit contenir au moins 2 lettres ou chiffres.',
    });

export const roomCodeSchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
  .refine((s) => s.length === ROOM_CODE_LENGTH, {
    message: `Le code de partie doit contenir ${ROOM_CODE_LENGTH} caractères.`,
  });

const avatarPhotoDataUrlSchema = z
  .string()
  .max(MAX_AVATAR_PHOTO_DATA_URL_LENGTH, 'La photo est trop volumineuse.')
  .regex(AVATAR_PHOTO_DATA_URL_RE, 'Format de photo invalide (JPEG, PNG ou WebP uniquement).');

export const avatarSchema = z.object({
  faceShape: idEnum(FACE_SHAPES),
  skinTone: idEnum(SKIN_TONES),
  hairStyle: idEnum(HAIR_STYLES),
  hairColor: idEnum(HAIR_COLORS),
  eyeStyle: idEnum(EYE_STYLES),
  eyeColor: idEnum(EYE_COLORS),
  eyebrowStyle: idEnum(EYEBROW_STYLES),
  noseStyle: idEnum(NOSE_STYLES),
  mouthStyle: idEnum(MOUTH_STYLES),
  outfitStyle: idEnum(OUTFIT_STYLES),
  outfitColor: idEnum(OUTFIT_COLORS),
  glassesStyle: idEnum(GLASSES_STYLES),
  headwearStyle: idEnum(HEADWEAR_STYLES),
  accessoryStyle: idEnum(ACCESSORY_STYLES),
  decorStyle: idEnum(DECOR_STYLES),
  backgroundStyle: idEnum(BACKGROUND_STYLES),
  expression: idEnum(EXPRESSION_PRESETS),
  photoDataUrl: avatarPhotoDataUrlSchema.optional(),
});

const hexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Couleur hexadécimale invalide.');

export const clanSchema = z.object({
  primaryColor: hexColorSchema,
  secondaryColor: hexColorSchema,
  emblem: idEnum(CLAN_EMBLEMS),
});

export const joinTeamSchema = z.object({
  code: roomCodeSchema,
  teamName: cleanText(2, 24),
  member1: z
    .string()
    .transform(cleanVisibleText)
    .refine((s) => s.length <= 20, 'Le prénom est trop long.')
    .optional(),
  member2: z
    .string()
    .transform(cleanVisibleText)
    .refine((s) => s.length <= 20, 'Le deuxième prénom est trop long.')
    .optional(),
  avatar: avatarSchema,
  clan: clanSchema,
});

const validThemeIds = new Set(THEME_DEFINITIONS.map((t) => t.id));

export const settingsUpdateSchema = z.object({
  speedBonusEnabled: z.boolean().optional(),
  questionsPerTheme: z.number().int().min(2).max(8).optional(),
  battleQuestionsCount: z.number().int().min(1).max(4).optional(),
  battleBonusPoints: z.number().int().min(100).max(1000).optional(),
  predictionBonusPoints: z.number().int().min(0).max(500).optional(),
  questionTimerSeconds: z.number().int().min(0).max(120).optional(),
  selectedThemeIds: z
    .array(z.string().refine((id) => validThemeIds.has(id), 'Thème inconnu.'))
    .min(1)
    .max(THEME_DEFINITIONS.length)
    .optional(),
});

export const submitAnswerSchema = z.object({
  code: roomCodeSchema,
  teamToken: z.string().min(16).max(128),
  questionId: z.string().min(2).max(64),
  selectedIndex: z.number().int().min(0).max(3),
});

export const submitPredictionSchema = z.object({
  code: roomCodeSchema,
  teamToken: z.string().min(16).max(128),
  targetTeamId: z.string().min(4).max(64),
});

export const masterAuthSchema = z.object({
  code: roomCodeSchema,
  masterToken: z.string().min(16).max(128),
});

export const teamAuthSchema = z.object({
  code: roomCodeSchema,
  teamToken: z.string().min(16).max(128),
});

export const adjustScoreSchema = masterAuthSchema.extend({
  teamId: z.string().min(4).max(64),
  delta: z.number().int().min(-1000).max(1000).refine((v) => v !== 0, {
    message: 'L’ajustement doit être non nul.',
  }),
});

export function normalizeTeamNameKey(name: string): string {
  const clean = cleanVisibleText(name);
  const folded = clean
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
  return folded || clean.toLocaleLowerCase('fr');
}
