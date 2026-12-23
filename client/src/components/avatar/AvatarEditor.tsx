import React from 'react';
import { Dices } from 'lucide-react';
import {
  CLAN_COLORS,
  createRandomAvatar,
  DEFAULT_AVATAR,
} from '../../../../shared/index.ts';
import type { AvatarConfig, ClanConfig } from '../../../../shared/types.ts';
import { AvatarSvg } from './AvatarSvg.tsx';

interface AvatarEditorProps {
  avatar: AvatarConfig;
  clan: ClanConfig;
  onChangeAvatar: (next: AvatarConfig) => void;
  onChangeClan: (next: ClanConfig) => void;
  teamName?: string;
}

interface PresetSpec {
  id: string;
  label: string;
  avatar: AvatarConfig;
  colorHex: string;
  emblem: string;
}

const AVATAR_PRESETS: PresetSpec[] = [
  {
    id: 'noel',
    label: 'Lutin',
    avatar: { ...DEFAULT_AVATAR, headwearStyle: 'santa', outfitStyle: 'sweater', outfitColor: 'noel', backgroundStyle: 'sapin', decorStyle: 'snow', expression: 'fete', hairStyle: 'short', hairColor: 'brun', skinTone: 'ivory', eyeStyle: 'happy', mouthStyle: 'bigsmile' },
    colorHex: '#10B981',
    emblem: 'leaf',
  },
  {
    id: 'champion',
    label: 'Star',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'afro', hairColor: 'noir', skinTone: 'caramel', headwearStyle: 'crown', outfitStyle: 'hoodie', outfitColor: 'turquoise', backgroundStyle: 'violet', decorStyle: 'confetti', expression: 'champion', eyeStyle: 'sparkles', mouthStyle: 'laugh' },
    colorHex: '#6C4BEF',
    emblem: 'crown',
  },
  {
    id: 'pop',
    label: 'Malin',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'curly', hairColor: 'roux', skinTone: 'ivory', glassesStyle: 'round', outfitStyle: 'blazer', outfitColor: 'violet', backgroundStyle: 'orange', decorStyle: 'stars', expression: 'joyeux', eyeStyle: 'wink', mouthStyle: 'smile' },
    colorHex: '#FFB547',
    emblem: 'star',
  },
  {
    id: 'renne',
    label: 'Renne',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'wavy', hairColor: 'chatain', skinTone: 'peach', headwearStyle: 'reindeer', outfitStyle: 'scarf', outfitColor: 'noel', backgroundStyle: 'corail', decorStyle: 'sparkles', expression: 'fete', eyeStyle: 'big', mouthStyle: 'cheer' },
    colorHex: '#F16B73',
    emblem: 'flame',
  },
  {
    id: 'cool',
    label: 'Cool',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'spiky', hairColor: 'blond', skinTone: 'honey', glassesStyle: 'sun', headwearStyle: 'cap', outfitStyle: 'jacket', outfitColor: 'bleu', backgroundStyle: 'turquoise', decorStyle: 'bolts', expression: 'fier', mouthStyle: 'smirk' },
    colorHex: '#24C8B5',
    emblem: 'bolt',
  },
  {
    id: 'chic',
    label: 'Chic',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'bob', hairColor: 'noir', skinTone: 'porcelain', headwearStyle: 'beret', glassesStyle: 'cat', outfitStyle: 'dress', outfitColor: 'noel', backgroundStyle: 'prune', decorStyle: 'hearts', expression: 'zen', mouthStyle: 'smile' },
    colorHex: '#9333EA',
    emblem: 'heart',
  },
  {
    id: 'disco',
    label: 'Disco',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'ponytail', hairColor: 'violet', skinTone: 'olive', accessoryStyle: 'headphones', outfitStyle: 'hoodie', outfitColor: 'violet', backgroundStyle: 'ciel', decorStyle: 'music', expression: 'joyeux', eyeStyle: 'happy', mouthStyle: 'laugh' },
    colorHex: '#3B82F6',
    emblem: 'diamond',
  },
  {
    id: 'fete',
    label: 'Festif',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'long', hairColor: 'auburn', skinTone: 'amber', headwearStyle: 'party', outfitStyle: 'sweater', outfitColor: 'orange', backgroundStyle: 'night', decorStyle: 'confetti', expression: 'fete', mouthStyle: 'bigsmile' },
    colorHex: '#F59E0B',
    emblem: 'trophy',
  },
  {
    id: 'gala',
    label: 'Gala',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'sidepart', hairColor: 'gris', skinTone: 'rose', headwearStyle: 'tophat', accessoryStyle: 'bowtie', outfitStyle: 'blazer', outfitColor: 'deep', backgroundStyle: 'noel', decorStyle: 'stars', expression: 'fier', mouthStyle: 'smirk' },
    colorHex: '#EF4444',
    emblem: 'shield',
  },
  {
    id: 'sunny',
    label: 'Soleil',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'bun', hairColor: 'chatain', skinTone: 'chestnut', glassesStyle: 'heart', outfitStyle: 'tshirt', outfitColor: 'turquoise', backgroundStyle: 'orange', decorStyle: 'sparkles', expression: 'joyeux', mouthStyle: 'cheer' },
    colorHex: '#EC4899',
    emblem: 'moon',
  },
  {
    id: 'laine',
    label: 'Hiver',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'curly', hairColor: 'blond', skinTone: 'ivory', headwearStyle: 'beanie', accessoryStyle: 'freckles', outfitStyle: 'sweater', outfitColor: 'sapin', backgroundStyle: 'turquoise', decorStyle: 'snow', expression: 'joyeux', mouthStyle: 'smile' },
    colorHex: '#14B8A6',
    emblem: 'leaf',
  },
  {
    id: 'boss',
    label: 'Boss',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'buzz', hairColor: 'noir', skinTone: 'espresso', glassesStyle: 'star', accessoryStyle: 'mustache', outfitStyle: 'polo', outfitColor: 'corail', backgroundStyle: 'violet', decorStyle: 'bolts', expression: 'champion', mouthStyle: 'grin' },
    colorHex: '#4F46E5',
    emblem: 'trophy',
  },
];

const QUICK_COLORS = [
  { bgId: 'violet', clanHex: CLAN_COLORS[0].hex, label: 'Violet' },
  { bgId: 'turquoise', clanHex: CLAN_COLORS[1].hex, label: 'Turquoise' },
  { bgId: 'orange', clanHex: CLAN_COLORS[2].hex, label: 'Orange' },
  { bgId: 'corail', clanHex: CLAN_COLORS[3].hex, label: 'Corail' },
  { bgId: 'ciel', clanHex: CLAN_COLORS[4].hex, label: 'Bleu' },
  { bgId: 'sapin', clanHex: CLAN_COLORS[5].hex, label: 'Émeraude' },
  { bgId: 'prune', clanHex: CLAN_COLORS[11].hex, label: 'Prune' },
  { bgId: 'noel', clanHex: CLAN_COLORS[10].hex, label: 'Rouge' },
];

export const AvatarEditor: React.FC<AvatarEditorProps> = ({
  avatar,
  clan,
  onChangeAvatar,
  onChangeClan,
  teamName,
}) => {
  const handlePickPreset = (preset: PresetSpec) => {
    onChangeAvatar({ ...preset.avatar, backgroundStyle: avatar.backgroundStyle || preset.avatar.backgroundStyle });
    onChangeClan({ ...clan, primaryColor: preset.colorHex, emblem: preset.emblem });
  };

  const handleQuickColor = (bgId: string, hex: string) => {
    onChangeAvatar({ ...avatar, backgroundStyle: bgId });
    onChangeClan({ ...clan, primaryColor: hex });
  };

  const handleRandom = () => {
    const randColor = QUICK_COLORS[Math.floor(Math.random() * QUICK_COLORS.length)];
    onChangeAvatar({ ...createRandomAvatar(), backgroundStyle: randColor.bgId });
    onChangeClan({ ...clan, primaryColor: randColor.clanHex });
  };

  return (
    <div className="space-y-4">
      {/* Compact live preview */}
      <div className="flex items-center gap-4 rounded-2xl bg-[#251B4D] p-4 border border-white/10">
        <AvatarSvg avatar={avatar} clan={clan} size={96} showClanBadge label={teamName || 'Votre avatar'} />
        <div className="flex-1 min-w-0 space-y-2.5">
          <p className="font-display text-xl font-bold text-white truncate">
            {teamName?.trim() || 'Votre équipe'}
          </p>
          <button
            type="button"
            onClick={handleRandom}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#FFB547] text-[#23194A] font-bold text-sm hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap"
          >
            <Dices className="w-4 h-4 shrink-0" />
            Au hasard
          </button>
        </div>
      </div>

      {/* 1-tap preset gallery */}
      <div className="rounded-2xl bg-[#2A1F55] p-4 border border-white/10 space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#C5BEDF]">Choisissez votre personnage</p>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
            {AVATAR_PRESETS.map((preset) => {
              const selected =
                avatar.hairStyle === preset.avatar.hairStyle &&
                avatar.headwearStyle === preset.avatar.headwearStyle &&
                avatar.outfitStyle === preset.avatar.outfitStyle;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePickPreset(preset)}
                  aria-label={`Personnage ${preset.label}`}
                  className={`flex flex-col items-center gap-1 p-1.5 rounded-2xl transition active:scale-95 ${
                    selected
                      ? 'bg-[#6C4BEF]/40 ring-2 ring-[#24C8B5]'
                      : 'bg-[#251B4D] hover:bg-[#3F317A] border border-white/5'
                  }`}
                >
                  <AvatarSvg avatar={preset.avatar} clan={{ ...clan, primaryColor: preset.colorHex, emblem: preset.emblem }} size={52} />
                  <span className="text-[11px] font-semibold text-[#E8E4F8] leading-tight truncate max-w-full">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Single-row color picker */}
        <div className="space-y-2 pt-1">
          <p className="text-xs font-semibold text-[#C5BEDF]">Couleur de l’équipe</p>
          <div className="grid grid-cols-8 gap-1.5 sm:gap-2.5 justify-items-center">
            {QUICK_COLORS.map((c) => {
              const active = avatar.backgroundStyle === c.bgId;
              return (
                <button
                  key={c.bgId}
                  type="button"
                  onClick={() => handleQuickColor(c.bgId, c.clanHex)}
                  aria-label={`Couleur ${c.label}`}
                  title={c.label}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full transition-transform active:scale-95 ${
                    active ? 'ring-3 ring-white scale-110 shadow-lg' : 'ring-1 ring-white/25 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.clanHex }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
