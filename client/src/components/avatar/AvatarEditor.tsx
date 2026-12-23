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
    colorHex: '#2E9E75',
    emblem: 'leaf',
  },
  {
    id: 'champion',
    label: 'Star',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'afro', hairColor: 'noir', skinTone: 'caramel', headwearStyle: 'crown', outfitStyle: 'hoodie', outfitColor: 'turquoise', backgroundStyle: 'orange', decorStyle: 'confetti', expression: 'champion', eyeStyle: 'sparkles', mouthStyle: 'laugh' },
    colorHex: '#E8A838',
    emblem: 'crown',
  },
  {
    id: 'pop',
    label: 'Malin',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'curly', hairColor: 'roux', skinTone: 'ivory', glassesStyle: 'round', outfitStyle: 'blazer', outfitColor: 'orange', backgroundStyle: 'ciel', decorStyle: 'stars', expression: 'joyeux', eyeStyle: 'wink', mouthStyle: 'smile' },
    colorHex: '#2C5FA8',
    emblem: 'star',
  },
  {
    id: 'renne',
    label: 'Renne',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'wavy', hairColor: 'chatain', skinTone: 'peach', headwearStyle: 'reindeer', outfitStyle: 'scarf', outfitColor: 'noel', backgroundStyle: 'corail', decorStyle: 'sparkles', expression: 'fete', eyeStyle: 'big', mouthStyle: 'cheer' },
    colorHex: '#D14B4B',
    emblem: 'flame',
  },
  {
    id: 'cool',
    label: 'Cool',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'spiky', hairColor: 'blond', skinTone: 'honey', glassesStyle: 'sun', headwearStyle: 'cap', outfitStyle: 'jacket', outfitColor: 'bleu', backgroundStyle: 'turquoise', decorStyle: 'bolts', expression: 'fier', mouthStyle: 'smirk' },
    colorHex: '#1F8A70',
    emblem: 'bolt',
  },
  {
    id: 'chic',
    label: 'Chic',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'bob', hairColor: 'noir', skinTone: 'porcelain', headwearStyle: 'beret', glassesStyle: 'cat', outfitStyle: 'dress', outfitColor: 'noel', backgroundStyle: 'prune', decorStyle: 'hearts', expression: 'zen', mouthStyle: 'smile' },
    colorHex: '#B83B66',
    emblem: 'heart',
  },
  {
    id: 'disco',
    label: 'Disco',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'ponytail', hairColor: 'noir', skinTone: 'olive', accessoryStyle: 'headphones', outfitStyle: 'hoodie', outfitColor: 'bleu', backgroundStyle: 'ciel', decorStyle: 'music', expression: 'joyeux', eyeStyle: 'happy', mouthStyle: 'laugh' },
    colorHex: '#4A6FA5',
    emblem: 'diamond',
  },
  {
    id: 'fete',
    label: 'Festif',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'long', hairColor: 'auburn', skinTone: 'amber', headwearStyle: 'party', outfitStyle: 'sweater', outfitColor: 'orange', backgroundStyle: 'night', decorStyle: 'confetti', expression: 'fete', mouthStyle: 'bigsmile' },
    colorHex: '#D98A1C',
    emblem: 'trophy',
  },
  {
    id: 'gala',
    label: 'Gala',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'sidepart', hairColor: 'gris', skinTone: 'rose', headwearStyle: 'tophat', accessoryStyle: 'bowtie', outfitStyle: 'blazer', outfitColor: 'deep', backgroundStyle: 'noel', decorStyle: 'stars', expression: 'fier', mouthStyle: 'smirk' },
    colorHex: '#A94438',
    emblem: 'shield',
  },
  {
    id: 'sunny',
    label: 'Soleil',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'bun', hairColor: 'chatain', skinTone: 'chestnut', glassesStyle: 'heart', outfitStyle: 'tshirt', outfitColor: 'orange', backgroundStyle: 'orange', decorStyle: 'sparkles', expression: 'joyeux', mouthStyle: 'cheer' },
    colorHex: '#C26D3A',
    emblem: 'moon',
  },
  {
    id: 'laine',
    label: 'Hiver',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'curly', hairColor: 'blond', skinTone: 'ivory', headwearStyle: 'beanie', accessoryStyle: 'freckles', outfitStyle: 'sweater', outfitColor: 'sapin', backgroundStyle: 'sapin', decorStyle: 'snow', expression: 'joyeux', mouthStyle: 'smile' },
    colorHex: '#3D7A5A',
    emblem: 'leaf',
  },
  {
    id: 'boss',
    label: 'Boss',
    avatar: { ...DEFAULT_AVATAR, hairStyle: 'buzz', hairColor: 'noir', skinTone: 'espresso', glassesStyle: 'star', accessoryStyle: 'mustache', outfitStyle: 'polo', outfitColor: 'corail', backgroundStyle: 'prune', decorStyle: 'bolts', expression: 'champion', mouthStyle: 'grin' },
    colorHex: '#7A4365',
    emblem: 'trophy',
  },
];

const QUICK_COLORS = [
  { bgId: 'orange', clanHex: CLAN_COLORS[0].hex, label: 'Or bruni' },
  { bgId: 'corail', clanHex: CLAN_COLORS[1].hex, label: 'Terracotta' },
  { bgId: 'ciel', clanHex: CLAN_COLORS[2].hex, label: 'Cobalt' },
  { bgId: 'sapin', clanHex: CLAN_COLORS[3].hex, label: 'Sauge' },
  { bgId: 'prune', clanHex: CLAN_COLORS[4].hex, label: 'Baie' },
  { bgId: 'night', clanHex: CLAN_COLORS[5].hex, label: 'Ambre' },
  { bgId: 'turquoise', clanHex: CLAN_COLORS[6].hex, label: 'Forêt' },
  { bgId: 'noel', clanHex: CLAN_COLORS[7].hex, label: 'Brique' },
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
    <div className="space-y-3.5">
      <div className="flex items-center gap-4 rounded-2xl bg-[#14221D] p-3.5 border border-[#FAF7F0]/12">
        <AvatarSvg avatar={avatar} clan={clan} size={84} showClanBadge label={teamName || 'Votre avatar'} />
        <div className="flex-1 min-w-0 space-y-2">
          <p className="font-display text-xl font-bold text-[#FAF7F0] truncate">
            {teamName?.trim() || 'Votre équipe'}
          </p>
          <button
            type="button"
            onClick={handleRandom}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#E8A838] text-[#14221D] font-bold text-sm hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap"
          >
            <Dices className="w-4 h-4 shrink-0" />
            Au hasard
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#14221D] p-3.5 border border-[#FAF7F0]/12 space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#B7C2BC]">Personnage</p>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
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
                  className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition active:scale-95 ${
                    selected
                      ? 'bg-[#253B33] border-[#E8A838]'
                      : 'bg-[#1D2F28] border-[#FAF7F0]/8 hover:bg-[#253B33]'
                  }`}
                >
                  <AvatarSvg avatar={preset.avatar} clan={{ ...clan, primaryColor: preset.colorHex, emblem: preset.emblem }} size={48} />
                  <span className="text-[11px] font-semibold text-[#FAF7F0] leading-tight truncate max-w-full">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#B7C2BC]">Couleur</p>
          <div className="grid grid-cols-8 gap-1.5 sm:gap-2 justify-items-center">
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
                    active ? 'ring-2 ring-[#FAF7F0] ring-offset-2 ring-offset-[#14221D] scale-105' : 'ring-1 ring-[#FAF7F0]/25 hover:scale-105'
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
