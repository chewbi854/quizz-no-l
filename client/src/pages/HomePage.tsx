import React from 'react';
import { ArrowRight, Smartphone, Tv } from 'lucide-react';
import {
  loadMasterSession,
  loadPlayerSession,
  saveMasterSession,
  savePlayerSession,
} from '../utils/storage.ts';

interface HomePageProps {
  onNavigate: (to: string) => void;
}

// Sans confirmation de reprise, les boutons de l’accueil repartent sur une partie neuve.
// Un simple rafraîchissement pendant une partie continue de reconnecter automatiquement.
function forgetUnlessResumed(hasSession: boolean, forget: () => void) {
  if (!hasSession) return;
  const startNew = window.confirm(
    'Une partie est encore en mémoire.\n\nOK : nouvelle partie\nAnnuler : reprendre la partie précédente'
  );
  if (startNew) forget();
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const joinGame = () => {
    forgetUnlessResumed(loadPlayerSession() !== null, () => savePlayerSession(null));
    onNavigate('/inviter');
  };
  const createGame = () => {
    forgetUnlessResumed(loadMasterSession() !== null, () => saveMasterSession(null));
    onNavigate('/maitre?create=1');
  };

  return (
    <main className="mx-auto max-w-3xl min-h-[calc(100vh-56px)] px-4 sm:px-6 flex flex-col items-center justify-center text-center py-12">
      <div className="space-y-8 anim-fade-up w-full">
        <div className="space-y-4">
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-[#F8FAFC] leading-[1.05]">
            Faites briller votre famille dans{' '}
            <span className="text-[#F5B82E]">Quiz Battle</span>
          </h1>
          <p className="text-lg sm:text-xl text-[#B8C7E0] max-w-xl mx-auto leading-relaxed">
            Créez votre équipe, répondez depuis votre téléphone, tentez vos pronostics et remportez les Battles.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 pt-2">
          <button
            type="button"
            onClick={joinGame}
            className="min-h-[58px] inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-lg hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap"
          >
            <Smartphone className="w-5 h-5" />
            Rejoindre une partie
            <ArrowRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={createGame}
            className="min-h-[58px] inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-xl bg-[#16294F] border border-[#F8FAFC]/22 text-[#F8FAFC] font-display font-bold text-lg hover:bg-[#1E3563] active:scale-[0.98] transition whitespace-nowrap"
          >
            <Tv className="w-5 h-5" />
            Créer une partie
          </button>
        </div>
      </div>
    </main>
  );
};
