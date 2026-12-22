import React, { useMemo } from 'react';
import { ArrowRight, Smartphone, Swords, Trophy, Tv, Users } from 'lucide-react';
import { createRandomAvatar, DEFAULT_AVATAR } from '../../../shared/index.ts';
import { AvatarSvg } from '../components/avatar/AvatarSvg.tsx';

interface HomePageProps {
  onNavigate: (to: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const showcaseAvatars = useMemo(
    () => [
      { ...DEFAULT_AVATAR, headwearStyle: 'santa', outfitStyle: 'sweater', outfitColor: 'noel', backgroundStyle: 'sapin', decorStyle: 'snow', expression: 'fete' },
      { ...DEFAULT_AVATAR, hairStyle: 'curly', hairColor: 'roux', skinTone: 'ivory', glassesStyle: 'round', outfitStyle: 'blazer', outfitColor: 'violet', backgroundStyle: 'orange', decorStyle: 'stars', expression: 'joyeux' },
      { ...DEFAULT_AVATAR, hairStyle: 'afro', hairColor: 'noir', skinTone: 'caramel', headwearStyle: 'crown', outfitStyle: 'hoodie', outfitColor: 'turquoise', backgroundStyle: 'violet', decorStyle: 'confetti', expression: 'champion' },
      { ...createRandomAvatar(), headwearStyle: 'reindeer', decorStyle: 'sparkles' },
    ],
    []
  );

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-16 space-y-16">
      {/* Hero section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-6 anim-fade-up">
          <p className="text-sm font-semibold text-[#24C8B5]">
            Jeu télévisé familial · Multijoueur en temps réel
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.05]">
            Faites briller votre famille dans{' '}
            <span className="text-[#FFB547]">Quiz Battle</span>
          </h1>
          <p className="text-base sm:text-lg text-[#C5BEDF] max-w-xl leading-relaxed">
            Un téléphone par équipe, un écran pour le maître de jeu, des avatars cartoon à créer sur mesure, des pronostics gratuits et des Battles endiablées sans aucun compte ni chronomètre stressant.
          </p>

          <div className="flex flex-col sm:flex-row gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/inviter')}
              className="min-h-[54px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-lg shadow-lg hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap"
            >
              <Smartphone className="w-5 h-5" />
              Rejoindre une partie
              <ArrowRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/maitre')}
              className="min-h-[54px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#6C4BEF] text-white font-display font-bold text-lg shadow-lg hover:brightness-110 active:scale-[0.98] transition whitespace-nowrap"
            >
              <Tv className="w-5 h-5" />
              Espace Maître de jeu
            </button>
          </div>
        </div>

        {/* Visual showcase of modular avatars */}
        <div className="lg:col-span-5 anim-pop-in">
          <div className="rounded-3xl bg-[#251B4D] p-6 sm:p-8 border border-white/10 space-y-6">
            <div className="grid grid-cols-2 gap-4 place-items-center">
              {showcaseAvatars.map((av, idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center gap-2"
                >
                  <AvatarSvg
                    avatar={av}
                    clan={{
                      primaryColor: ['#FFB547', '#24C8B5', '#F16B73', '#6C4BEF'][idx],
                      secondaryColor: ['#6C4BEF', '#F16B73', '#FFB547', '#24C8B5'][idx],
                      emblem: ['crown', 'star', 'trophy', 'bolt'][idx],
                    }}
                    size={110}
                    showClanBadge
                    label={`Exemple d’avatar ${idx + 1}`}
                  />
                </div>
              ))}
            </div>
            <p className="text-center text-sm text-[#C5BEDF]">
              10 thèmes · 100 questions familiales · Avatars 2D modulaires
            </p>
          </div>
        </div>
      </section>

      {/* Simple 3-step overview */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-white/10 pt-10">
        <div className="space-y-2.5">
          <Users className="w-6 h-6 text-[#24C8B5]" />
          <h2 className="font-display text-xl font-bold text-white">1. Créez votre équipe</h2>
          <p className="text-sm text-[#C5BEDF] leading-relaxed">
            Rejoignez avec le code de 6 caractères, indiquez un ou deux prénoms et personnalisez votre avatar et votre clan.
          </p>
        </div>

        <div className="space-y-2.5">
          <Swords className="w-6 h-6 text-[#FFB547]" />
          <h2 className="font-display text-xl font-bold text-white">2. Pronostics & Battles</h2>
          <p className="text-sm text-[#C5BEDF] leading-relaxed">
            À la fin de chaque thème, les deux meilleures équipes s’affrontent en duel tandis que les autres tentent un pronostic gratuit.
          </p>
        </div>

        <div className="space-y-2.5">
          <Trophy className="w-6 h-6 text-[#F16B73]" />
          <h2 className="font-display text-xl font-bold text-white">3. Contrôle total du maître</h2>
          <p className="text-sm text-[#C5BEDF] leading-relaxed">
            Aucun chronomètre stressant : le présentateur lance chaque question, révèle les réponses et anime le podium final à son rythme.
          </p>
        </div>
      </section>
    </main>
  );
};
