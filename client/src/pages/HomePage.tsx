import React from 'react';
import { ArrowRight, Smartphone, Tv } from 'lucide-react';

interface HomePageProps {
  onNavigate: (to: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  return (
    <main className="mx-auto max-w-3xl min-h-[calc(100vh-80px)] px-4 sm:px-6 flex flex-col items-center justify-center text-center py-12">
      <div className="space-y-8 anim-fade-up w-full">
        <div className="space-y-4">
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.04]">
            Faites briller votre famille dans{' '}
            <span className="text-[#FFB547]">Quiz Battle</span>
          </h1>
          <p className="text-lg sm:text-xl text-[#C5BEDF] max-w-xl mx-auto leading-relaxed">
            Créez votre équipe, répondez depuis votre téléphone, tentez vos pronostics et remportez les Battles.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-4 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/inviter')}
            className="min-h-[60px] inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-lg shadow-lg hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap"
          >
            <Smartphone className="w-5 h-5" />
            Rejoindre une partie
            <ArrowRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/maitre?create=1')}
            className="min-h-[60px] inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-[#6C4BEF] text-white font-display font-bold text-lg shadow-lg hover:brightness-110 active:scale-[0.98] transition whitespace-nowrap"
          >
            <Tv className="w-5 h-5" />
            Créer une partie
          </button>
        </div>
      </div>
    </main>
  );
};
