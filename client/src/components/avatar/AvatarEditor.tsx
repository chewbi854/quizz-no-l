import React, { useState } from 'react';
import { Dices, RotateCcw, Undo2 } from 'lucide-react';
import {
  ACCESSORY_STYLES,
  BACKGROUND_STYLES,
  CLAN_COLORS,
  CLAN_EMBLEMS,
  createRandomAvatar,
  DEFAULT_AVATAR,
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
} from '../../../../shared/index.ts';
import type { AvatarConfig, ClanConfig } from '../../../../shared/types.ts';
import { AvatarSvg, ClanEmblemIcon } from './AvatarSvg.tsx';

type EditorTab = 'visage' | 'cheveux' | 'regard' | 'tenue' | 'accessoires' | 'decor' | 'clan';

interface AvatarEditorProps {
  avatar: AvatarConfig;
  clan: ClanConfig;
  onChangeAvatar: (next: AvatarConfig) => void;
  onChangeClan: (next: ClanConfig) => void;
  teamName?: string;
}

const TABS: Array<{ id: EditorTab; label: string }> = [
  { id: 'visage', label: 'Visage' },
  { id: 'cheveux', label: 'Cheveux' },
  { id: 'regard', label: 'Regard' },
  { id: 'tenue', label: 'Tenue' },
  { id: 'accessoires', label: 'Accessoires' },
  { id: 'decor', label: 'Décor' },
  { id: 'clan', label: 'Clan' },
];

function OptionGrid({
  title,
  options,
  selectedId,
  onSelect,
}: {
  title: string;
  options: Array<{ id: string; label: string }>;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold text-[#C5BEDF]">{title}</h4>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {options.map((opt) => {
          const active = opt.id === selectedId;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold text-left transition-all whitespace-nowrap truncate ${
                active
                  ? 'bg-[#6C4BEF] text-white ring-2 ring-[#24C8B5]'
                  : 'bg-[#251B4D] text-[#F8F7FC] hover:bg-[#3F317A] border border-white/10'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ColorRow({
  title,
  colors,
  selectedId,
  onSelect,
}: {
  title: string;
  colors: Array<{ id: string; label: string; hex: string }>;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-semibold text-[#C5BEDF]">{title}</h4>
      <div className="flex flex-wrap gap-2.5">
        {colors.map((c) => {
          const active = c.id === selectedId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c.id)}
              title={c.label}
              aria-label={`${title} : ${c.label}`}
              className={`w-10 h-10 rounded-full transition-transform active:scale-95 ${
                active ? 'ring-3 ring-white scale-110 shadow-lg' : 'ring-1 ring-white/25 hover:scale-105'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

export const AvatarEditor: React.FC<AvatarEditorProps> = ({
  avatar,
  clan,
  onChangeAvatar,
  onChangeClan,
  teamName,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('visage');
  const [history, setHistory] = useState<AvatarConfig[]>([]);

  const updateField = <K extends keyof AvatarConfig>(key: K, value: AvatarConfig[K]) => {
    setHistory((prev) => [...prev.slice(-14), avatar]);
    onChangeAvatar({ ...avatar, [key]: value });
  };

  const handleRandom = () => {
    setHistory((prev) => [...prev.slice(-14), avatar]);
    onChangeAvatar(createRandomAvatar());
  };

  const handleReset = () => {
    setHistory((prev) => [...prev.slice(-14), avatar]);
    onChangeAvatar({ ...DEFAULT_AVATAR });
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((list) => list.slice(0, -1));
    onChangeAvatar(prev);
  };

  return (
    <div className="space-y-4">
      {/* Live preview header */}
      <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl bg-[#251B4D] p-4 border border-white/10">
        <AvatarSvg avatar={avatar} clan={clan} size={132} showClanBadge label={teamName || 'Votre avatar'} />
        <div className="flex-1 text-center sm:text-left space-y-3 w-full">
          <div>
            <p className="text-sm text-[#C5BEDF]">Aperçu en direct</p>
            <p className="font-display text-xl font-bold text-white truncate">
              {teamName?.trim() || 'Votre équipe'}
            </p>
          </div>
          <div className="grid grid-cols-[1fr_0.92fr_1.25fr] sm:flex sm:flex-wrap justify-center sm:justify-start gap-2">
            <button
              type="button"
              onClick={handleRandom}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-xl bg-[#FFB547] text-[#23194A] font-bold text-xs sm:text-sm hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap"
            >
              <Dices className="w-4 h-4 shrink-0" />
              Aléatoire
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#3C2E73] text-white font-semibold text-xs sm:text-sm disabled:opacity-40 hover:bg-[#4B3A8C] transition whitespace-nowrap"
            >
              <Undo2 className="w-4 h-4 shrink-0" />
              Annuler
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl bg-white/10 text-white font-semibold text-xs sm:text-sm hover:bg-white/15 transition whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Réinitialiser</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="Catégories d’avatar">
        {TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#24C8B5] text-[#1A1238]'
                  : 'bg-[#251B4D] text-[#C5BEDF] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active tab options */}
      <div className="rounded-2xl bg-[#2A1F55] p-4 border border-white/10 space-y-5 max-h-[340px] overflow-y-auto">
        {activeTab === 'visage' && (
          <>
            <OptionGrid
              title="Forme du visage"
              options={FACE_SHAPES}
              selectedId={avatar.faceShape}
              onSelect={(id) => updateField('faceShape', id)}
            />
            <ColorRow
              title="Teinte de peau"
              colors={SKIN_TONES}
              selectedId={avatar.skinTone}
              onSelect={(id) => updateField('skinTone', id)}
            />
            <OptionGrid
              title="Expression"
              options={EXPRESSION_PRESETS}
              selectedId={avatar.expression}
              onSelect={(id) => updateField('expression', id)}
            />
          </>
        )}

        {activeTab === 'cheveux' && (
          <>
            <OptionGrid
              title="Coiffure"
              options={HAIR_STYLES}
              selectedId={avatar.hairStyle}
              onSelect={(id) => updateField('hairStyle', id)}
            />
            <ColorRow
              title="Couleur des cheveux"
              colors={HAIR_COLORS}
              selectedId={avatar.hairColor}
              onSelect={(id) => updateField('hairColor', id)}
            />
          </>
        )}

        {activeTab === 'regard' && (
          <>
            <OptionGrid
              title="Forme des yeux"
              options={EYE_STYLES}
              selectedId={avatar.eyeStyle}
              onSelect={(id) => updateField('eyeStyle', id)}
            />
            <ColorRow
              title="Couleur des yeux"
              colors={EYE_COLORS}
              selectedId={avatar.eyeColor}
              onSelect={(id) => updateField('eyeColor', id)}
            />
            <OptionGrid
              title="Sourcils"
              options={EYEBROW_STYLES}
              selectedId={avatar.eyebrowStyle}
              onSelect={(id) => updateField('eyebrowStyle', id)}
            />
            <OptionGrid
              title="Nez"
              options={NOSE_STYLES}
              selectedId={avatar.noseStyle}
              onSelect={(id) => updateField('noseStyle', id)}
            />
            <OptionGrid
              title="Bouche"
              options={MOUTH_STYLES}
              selectedId={avatar.mouthStyle}
              onSelect={(id) => updateField('mouthStyle', id)}
            />
          </>
        )}

        {activeTab === 'tenue' && (
          <>
            <OptionGrid
              title="Vêtement"
              options={OUTFIT_STYLES}
              selectedId={avatar.outfitStyle}
              onSelect={(id) => updateField('outfitStyle', id)}
            />
            <ColorRow
              title="Couleur du vêtement"
              colors={OUTFIT_COLORS}
              selectedId={avatar.outfitColor}
              onSelect={(id) => updateField('outfitColor', id)}
            />
          </>
        )}

        {activeTab === 'accessoires' && (
          <>
            <OptionGrid
              title="Lunettes"
              options={GLASSES_STYLES}
              selectedId={avatar.glassesStyle}
              onSelect={(id) => updateField('glassesStyle', id)}
            />
            <OptionGrid
              title="Couvre-chef"
              options={HEADWEAR_STYLES}
              selectedId={avatar.headwearStyle}
              onSelect={(id) => updateField('headwearStyle', id)}
            />
            <OptionGrid
              title="Accessoire"
              options={ACCESSORY_STYLES}
              selectedId={avatar.accessoryStyle}
              onSelect={(id) => updateField('accessoryStyle', id)}
            />
          </>
        )}

        {activeTab === 'decor' && (
          <>
            <OptionGrid
              title="Éléments décoratifs"
              options={DECOR_STYLES}
              selectedId={avatar.decorStyle}
              onSelect={(id) => updateField('decorStyle', id)}
            />
            <ColorRow
              title="Arrière-plan"
              colors={BACKGROUND_STYLES}
              selectedId={avatar.backgroundStyle}
              onSelect={(id) => updateField('backgroundStyle', id)}
            />
          </>
        )}

        {activeTab === 'clan' && (
          <>
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#C5BEDF]">Couleur principale du clan</h4>
              <div className="flex flex-wrap gap-2.5">
                {CLAN_COLORS.map((c) => {
                  const active = clan.primaryColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={`p-${c.id}`}
                      type="button"
                      onClick={() => onChangeClan({ ...clan, primaryColor: c.hex })}
                      aria-label={`Couleur principale ${c.label}`}
                      className={`w-10 h-10 rounded-full transition-transform ${
                        active ? 'ring-3 ring-white scale-110' : 'ring-1 ring-white/25'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#C5BEDF]">Couleur secondaire du clan</h4>
              <div className="flex flex-wrap gap-2.5">
                {CLAN_COLORS.map((c) => {
                  const active = clan.secondaryColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={`s-${c.id}`}
                      type="button"
                      onClick={() => onChangeClan({ ...clan, secondaryColor: c.hex })}
                      aria-label={`Couleur secondaire ${c.label}`}
                      className={`w-10 h-10 rounded-full transition-transform ${
                        active ? 'ring-3 ring-white scale-110' : 'ring-1 ring-white/25'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#C5BEDF]">Emblème du clan</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CLAN_EMBLEMS.map((em) => {
                  const active = clan.emblem === em.id;
                  return (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => onChangeClan({ ...clan, emblem: em.id })}
                      className={`min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition ${
                        active
                          ? 'bg-[#6C4BEF] text-white ring-2 ring-[#24C8B5]'
                          : 'bg-[#251B4D] text-[#F8F7FC] hover:bg-[#3F317A] border border-white/10'
                      }`}
                    >
                      <ClanEmblemIcon emblem={em.id} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{em.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
