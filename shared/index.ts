import type { AvatarConfig, ClanConfig } from './types.ts';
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
} from './avatarOptions.ts';

export * from './constants.ts';
export * from './types.ts';
export * from './avatarOptions.ts';

export const DEFAULT_AVATAR: AvatarConfig = {
  faceShape: 'round',
  skinTone: 'peach',
  hairStyle: 'short',
  hairColor: 'brun',
  eyeStyle: 'round',
  eyeColor: 'brown',
  eyebrowStyle: 'natural',
  noseStyle: 'button',
  mouthStyle: 'smile',
  outfitStyle: 'sweater',
  outfitColor: 'violet',
  glassesStyle: 'none',
  headwearStyle: 'none',
  accessoryStyle: 'blush',
  decorStyle: 'sparkles',
  backgroundStyle: 'night',
  expression: 'joyeux',
};

export const DEFAULT_CLAN: ClanConfig = {
  primaryColor: '#E8A838',
  secondaryColor: '#2E9E75',
  emblem: 'star',
};

function pick<T extends { id: string }>(list: T[]): string {
  return list[Math.floor(Math.random() * list.length)].id;
}

export function createRandomAvatar(): AvatarConfig {
  return {
    faceShape: pick(FACE_SHAPES),
    skinTone: pick(SKIN_TONES),
    hairStyle: pick(HAIR_STYLES),
    hairColor: pick(HAIR_COLORS),
    eyeStyle: pick(EYE_STYLES),
    eyeColor: pick(EYE_COLORS),
    eyebrowStyle: pick(EYEBROW_STYLES),
    noseStyle: pick(NOSE_STYLES),
    mouthStyle: pick(MOUTH_STYLES),
    outfitStyle: pick(OUTFIT_STYLES),
    outfitColor: pick(OUTFIT_COLORS),
    glassesStyle: Math.random() < 0.45 ? pick(GLASSES_STYLES.slice(1)) : 'none',
    headwearStyle: Math.random() < 0.5 ? pick(HEADWEAR_STYLES.slice(1)) : 'none',
    accessoryStyle: Math.random() < 0.65 ? pick(ACCESSORY_STYLES.slice(1)) : 'none',
    decorStyle: Math.random() < 0.7 ? pick(DECOR_STYLES.slice(1)) : 'none',
    backgroundStyle: pick(BACKGROUND_STYLES),
    expression: pick(EXPRESSION_PRESETS),
  };
}
