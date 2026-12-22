import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  Lock,
  Play,
  Plus,
  Settings,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import {
  ANSWER_LETTERS,
  DIFFICULTY_LABELS,
  MIN_TEAMS_TO_START,
  QUESTION_TIMER_OPTIONS,
} from '../../../shared/index.ts';
import type {
  ExportedGameResult,
  MasterGameState,
  PodiumStep,
} from '../../../shared/types.ts';
import { AvatarSvg } from '../components/avatar/AvatarSvg.tsx';
import { ConfirmModal } from '../components/common/ConfirmModal.tsx';
import { ThemeIcon } from '../components/common/ThemeIcon.tsx';
import { AnimatedTopFourLeaderboard } from '../components/game/AnimatedTopFourLeaderboard.tsx';
import { BattleVersusCard } from '../components/game/BattleVersusCard.tsx';
import { LeaderboardView } from '../components/game/LeaderboardView.tsx';
import { PodiumView } from '../components/game/PodiumView.tsx';
import { QuestionTimer } from '../components/game/QuestionTimer.tsx';
import { emitWithAck, getSocket, SERVER_URL } from '../services/socket.ts';
import { playSound } from '../utils/sound.ts';
import {
  isAiStudioPreviewOrigin,
  loadMasterSession,
  loadPublicAppUrl,
  normalizePublicBaseUrl,
  saveMasterSession,
  savePublicAppUrl,
} from '../utils/storage.ts';

interface MasterPageProps {
  soundEnabled: boolean;
  reducedMotion: boolean;
  serverOffsetMs?: number;
  onNavigateHome: () => void;
}

const PHASE_LABELS: Record<string, string> = {
  LOBBY: 'Inscriptions & salle d’attente',
  THEME_INTRO: 'Présentation du thème',
  QUESTION_ACTIVE: 'Question ouverte',
  QUESTION_CLOSED: 'Réponses fermées',
  QUESTION_REVEALED: 'Réponse révélée',
  THEME_LEADERBOARD: 'Classement du thème',
  PREDICTION_OPEN: 'Pronostics ouverts',
  PREDICTION_LOCKED: 'Pronostics verrouillés',
  BATTLE_INTRO: 'Présentation du duel',
  BATTLE_QUESTION_ACTIVE: 'Battle : question ouverte',
  BATTLE_QUESTION_CLOSED: 'Battle : réponses fermées',
  BATTLE_QUESTION_REVEALED: 'Battle : réponse révélée',
  BATTLE_RESULT: 'Résultat de la Battle',
  FINAL_LEADERBOARD: 'Classement général',
  PODIUM: 'Podium final',
};

export const MasterPage: React.FC<MasterPageProps> = ({
  soundEnabled,
  reducedMotion,
  serverOffsetMs = 0,
}) => {
  const [session, setSession] = useState<{ code: string; masterToken: string } | null>(null);
  const [game, setGame] = useState<MasterGameState | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showHostAnswer, setShowHostAnswer] = useState(false);
  const [showSettings, setShowSettings] = useState(true);

  const [teamToDelete, setTeamToDelete] = useState<{ id: string; name: string } | null>(null);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const [overrideA, setOverrideA] = useState('');
  const [overrideB, setOverrideB] = useState('');

  const rawEnvPublicUrl = normalizePublicBaseUrl(
    (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) || ''
  );
  const envPublicUrl =
    rawEnvPublicUrl && !isAiStudioPreviewOrigin(rawEnvPublicUrl) ? rawEnvPublicUrl : null;
  const [customPublicUrl, setCustomPublicUrl] = useState<string>(() => loadPublicAppUrl());
  const [editingPublicUrl, setEditingPublicUrl] = useState(false);
  const [publicUrlDraft, setPublicUrlDraft] = useState<string>(() => loadPublicAppUrl() || envPublicUrl || '');
  const [publicUrlError, setPublicUrlError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
  };

  useEffect(() => {
    const socket = getSocket();

    const attemptRestore = async () => {
      const saved = loadMasterSession();
      if (!saved) {
        setRestoring(false);
        return;
      }
      const res = await emitWithAck<MasterGameState>('master:reconnect', saved);
      if (res.ok && res.data) {
        setSession(saved);
        setGame(res.data);
        setError(null);
      } else if (res.code === 'GAME_NOT_FOUND' || res.code === 'UNAUTHORIZED') {
        saveMasterSession(null);
        setSession(null);
        setGame(null);
        setError(
          'La partie précédente n’est plus récupérable (le serveur a probablement redémarré). Créez une nouvelle partie.'
        );
      }
      setRestoring(false);
    };

    const onMasterState = (next: MasterGameState) => {
      setGame(next);
      if (next.battle) {
        setOverrideA(next.battle.finalistIds[0]);
        setOverrideB(next.battle.finalistIds[1]);
      }
    };

    const onConnect = () => {
      attemptRestore();
    };

    socket.on('game:masterState', onMasterState);
    socket.on('connect', onConnect);

    const savedOnMount = loadMasterSession();
    if (!savedOnMount) {
      setRestoring(false);
    } else if (socket.connected) {
      attemptRestore();
    } else {
      const fallback = window.setTimeout(() => setRestoring(false), 1800);
      return () => {
        window.clearTimeout(fallback);
        socket.off('game:masterState', onMasterState);
        socket.off('connect', onConnect);
      };
    }

    return () => {
      socket.off('game:masterState', onMasterState);
      socket.off('connect', onConnect);
    };
  }, []);

  const runMasterAction = async (
    event: string,
    extra: Record<string, unknown> = {},
    successMsg?: string,
    soundEffect?: 'tap' | 'question' | 'battle' | 'win' | 'podium'
  ) => {
    if (!session || busy) return;
    setError(null);
    setBusy(true);
    const res = await emitWithAck<MasterGameState>(event, {
      code: session.code,
      masterToken: session.masterToken,
      ...extra,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error || 'Action refusée par le serveur.');
      return;
    }
    if (res.data) {
      setGame(res.data);
    }
    if (successMsg) showToast(successMsg);
    if (soundEffect) playSound(soundEffect, soundEnabled);
  };

  const handleCreateGame = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    const res = await emitWithAck<{
      code: string;
      masterToken: string;
      state: MasterGameState;
    }>('master:createGame');
    setBusy(false);

    if (!res.ok || !res.data) {
      if (res.code === 'DISCONNECTED') {
        const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
        const isNetlifySelf =
          currentOrigin.includes('.netlify.app') &&
          SERVER_URL.replace(/\/+$/, '') === currentOrigin.replace(/\/+$/, '');
        if (isNetlifySelf) {
          setError(
            'Aucun serveur multijoueur n’est configuré sur Netlify : ajoutez la variable VITE_SERVER_URL (URL de votre serveur Render) dans Netlify puis redéployez le site.'
          );
        } else {
          setError(
            `Serveur multijoueur injoignable (${SERVER_URL}). Vérifiez que le service Render est démarré et que FRONTEND_URL autorise ${currentOrigin || 'votre site Netlify'}.`
          );
        }
      } else {
        setError(res.error || 'Impossible de créer la partie.');
      }
      return;
    }

    const nextSession = { code: res.data.code, masterToken: res.data.masterToken };
    saveMasterSession(nextSession);
    setSession(nextSession);
    setGame(res.data.state);
    playSound('join', soundEnabled);
    showToast(`Partie ${res.data.code} créée !`);
  };

  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const isPreviewHost = browserOrigin ? isAiStudioPreviewOrigin(browserOrigin) : false;
  const shareBaseUrl =
    customPublicUrl ||
    envPublicUrl ||
    (browserOrigin && !isPreviewHost ? browserOrigin : '');
  const inviteUrl = game && shareBaseUrl ? `${shareBaseUrl}/inviter?code=${game.code}` : '';

  const handleSavePublicUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setPublicUrlError(null);
    const cleaned = publicUrlDraft.trim();
    if (!cleaned) {
      savePublicAppUrl(null);
      setCustomPublicUrl('');
      setEditingPublicUrl(false);
      showToast('URL Netlify personnalisée réinitialisée.');
      return;
    }
    const normalized = normalizePublicBaseUrl(cleaned);
    if (!normalized) {
      setPublicUrlError('Entrez une URL valide (ex : https://mon-quiz-battle.netlify.app).');
      return;
    }
    if (isAiStudioPreviewOrigin(normalized)) {
      setPublicUrlError('Utilisez votre vraie URL Netlify (pas l’aperçu AI Studio).');
      return;
    }
    savePublicAppUrl(normalized);
    setCustomPublicUrl(normalized);
    setPublicUrlDraft(normalized);
    setEditingPublicUrl(false);
    showToast('Lien Netlify enregistré !');
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      showToast('Lien d’invitation Netlify copié.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copiez le lien affiché manuellement.');
    }
  };

  const handleToggleTheme = (themeId: string) => {
    if (!game || game.started) return;
    const current = game.settings.selectedThemeIds;
    const exists = current.includes(themeId);
    if (exists && current.length <= 1) {
      setError('Conservez au moins un thème sélectionné.');
      return;
    }
    const next = exists ? current.filter((id) => id !== themeId) : [...current, themeId];
    runMasterAction('master:updateSettings', { settings: { selectedThemeIds: next } });
  };

  const handleMoveTheme = (index: number, delta: -1 | 1) => {
    if (!game || game.started) return;
    const next = [...game.settings.selectedThemeIds];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    runMasterAction('master:updateSettings', { settings: { selectedThemeIds: next } });
  };

  const handleExportJson = async () => {
    if (!session) return;
    const res = await emitWithAck<ExportedGameResult>('master:exportResults', session);
    if (!res.ok || !res.data) {
      setError(res.error || 'Export impossible.');
      return;
    }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-battle-${session.code}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Résultats exportés en JSON.');
  };

  const handleCloseGame = async () => {
    if (!session) return;
    setConfirmCloseOpen(false);
    setBusy(true);
    await emitWithAck('master:closeGame', session);
    setBusy(false);
    saveMasterSession(null);
    setSession(null);
    setGame(null);
    showToast('Partie clôturée.');
  };

  if (restoring) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center space-y-3">
        <p className="font-display text-2xl font-bold text-white">Reconnexion maître de jeu...</p>
        <p className="text-sm text-[#C5BEDF]">Vérification de votre session active.</p>
      </main>
    );
  }

  // === NO GAME YET ===
  if (!session || !game) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 sm:py-20 space-y-6 text-center">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#FFB547]">Console privée du présentateur</p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-white">
            Maître de jeu
          </h1>
          <p className="text-[#C5BEDF] max-w-md mx-auto">
            Créez votre salon familial en un clic, partagez le code sur les téléphones et animez toute la soirée à votre rythme.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl bg-[#F16B73]/20 border border-[#F16B73]/50 p-4 text-sm text-white text-left flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#F16B73] mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={handleCreateGame}
          className="min-h-[60px] px-9 py-4 rounded-2xl bg-[#FFB547] text-[#23194A] font-display font-extrabold text-xl shadow-xl hover:brightness-105 active:scale-[0.98] transition inline-flex items-center gap-3 disabled:opacity-60"
        >
          <Plus className="w-6 h-6" />
          {busy ? 'Création en cours...' : 'Créer une partie'}
        </button>

        <p className="text-xs text-[#C5BEDF]/80">
          Les parties sont conservées en mémoire sur le serveur pendant la soirée.
        </p>
      </main>
    );
  }

  // === ACTIVE MASTER CONSOLE ===
  const phase = game.phase;
  const activeQ = game.currentQuestion;
  const revealedQ = game.revealedQuestion;
  const battle = game.battle;
  const themeHasMoreQuestions =
    activeQ
      ? activeQ.questionNumber < activeQ.totalQuestions
      : revealedQ
        ? revealedQ.questionNumber < revealedQ.totalQuestions
        : true;
  const isLastTheme = game.currentThemeIndex >= game.settings.selectedThemeIds.length - 1;
  const eligiblePredictorsCount = battle
    ? game.teams.filter((t) => !battle.finalistIds.includes(t.id)).length
    : 0;
  const expectedAnswerersCount =
    phase === 'BATTLE_QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_CLOSED' ? 2 : game.teams.length;

  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-5 space-y-5 pb-12">
      {/* Top command header */}
      <div className="rounded-3xl bg-[#251B4D] p-4 sm:p-5 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div>
            <p className="text-xs font-semibold text-[#C5BEDF]">Code de la partie</p>
            <p className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.18em] text-[#FFB547] tabular-nums">
              {game.code}
            </p>
          </div>

          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-semibold text-[#24C8B5]">
              {PHASE_LABELS[phase] || phase}
            </p>
            {inviteUrl && !editingPublicUrl ? (
              <div className="flex flex-wrap items-center gap-2">
                <code className="hidden sm:block text-xs text-[#C5BEDF] bg-[#1A1238] px-3 py-1.5 rounded-lg truncate max-w-sm xl:max-w-lg">
                  {inviteUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/10 text-white text-xs font-bold hover:bg-white/20 transition whitespace-nowrap"
                >
                  {copied ? <Check className="w-4 h-4 text-[#24C8B5]" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copié' : 'Copier le lien'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPublicUrlDraft(customPublicUrl || envPublicUrl || '');
                    setPublicUrlError(null);
                    setEditingPublicUrl(true);
                  }}
                  className="text-xs font-semibold text-[#C5BEDF] hover:text-white underline whitespace-nowrap"
                >
                  URL Netlify
                </button>
              </div>
            ) : (
              <form onSubmit={handleSavePublicUrl} className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="url"
                    aria-label="URL de votre site Netlify"
                    value={publicUrlDraft}
                    onChange={(e) => setPublicUrlDraft(e.target.value)}
                    placeholder="https://mon-quiz-battle.netlify.app"
                    className="h-10 w-64 sm:w-72 px-3 rounded-xl bg-[#1A1238] border border-[#FFB547]/60 text-white text-xs placeholder:text-white/35 outline-none focus:border-[#24C8B5]"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#24C8B5] text-[#1A1238] text-xs font-bold hover:brightness-105 whitespace-nowrap"
                  >
                    Enregistrer
                  </button>
                  {inviteUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPublicUrl(false);
                        setPublicUrlError(null);
                      }}
                      className="text-xs text-[#C5BEDF] hover:text-white whitespace-nowrap"
                    >
                      Annuler
                    </button>
                  )}
                </div>
                {publicUrlError ? (
                  <p className="text-xs text-[#FFD2D5]">{publicUrlError}</p>
                ) : (
                  <p className="text-xs text-[#FFE2B2]">
                    Renseignez l’URL de votre site Netlify pour générer le lien de partage (jamais l’aperçu AI Studio).
                  </p>
                )}
              </form>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-bold hover:bg-white/20 transition whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Exporter JSON
          </button>
          {phase !== 'PODIUM' && phase !== 'LOBBY' && (
            <button
              type="button"
              onClick={() => setConfirmFinishOpen(true)}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFB547]/20 text-[#FFB547] text-xs font-bold hover:bg-[#FFB547]/30 transition whitespace-nowrap"
            >
              <Crown className="w-4 h-4" />
              Terminer la partie
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmCloseOpen(true)}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F16B73]/25 text-[#FFD2D5] border border-[#F16B73]/40 text-xs font-bold hover:bg-[#F16B73]/35 transition whitespace-nowrap"
          >
            Fermer
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-[#24C8B5]/20 border border-[#24C8B5]/50 px-4 py-2.5 text-sm font-semibold text-[#D6FCF7] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#24C8B5]" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl bg-[#F16B73]/20 border border-[#F16B73]/50 p-4 text-sm text-white flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 text-[#F16B73] mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main stage + Progression controls */}
        <div className="lg:col-span-8 space-y-5">
          {/* Primary Progression Action Bar */}
          <div className="rounded-3xl bg-[#251B4D] p-4 sm:p-5 border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-[#C5BEDF]">
              <strong className="text-white">{game.teams.length}</strong> équipe{game.teams.length > 1 ? 's' : ''}
              {game.currentTheme && (
                <>
                  {' · '}
                  Thème {game.currentThemeIndex + 1}/{game.settings.selectedThemeIds.length} :{' '}
                  <strong className="text-white">{game.currentTheme.name}</strong>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {phase === 'LOBBY' && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runMasterAction(
                        'master:setRegistration',
                        { open: !game.registrationOpen },
                        game.registrationOpen ? 'Inscriptions fermées.' : 'Inscriptions rouvertes.',
                        'tap'
                      )
                    }
                    className="min-h-[46px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm hover:bg-white/20 transition whitespace-nowrap"
                  >
                    {game.registrationOpen ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                    {game.registrationOpen ? 'Fermer les inscriptions' : 'Rouvrir les inscriptions'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || game.teams.length < MIN_TEAMS_TO_START}
                    onClick={() => runMasterAction('master:startGame', {}, 'La partie commence !', 'question')}
                    className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-base hover:brightness-105 transition disabled:opacity-45 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4" />
                    Lancer la partie
                  </button>
                </>
              )}

              {phase === 'THEME_INTRO' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:launchQuestion', {}, undefined, 'question')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  Lancer la question 1
                </button>
              )}

              {(phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:closeAnswers', {}, 'Réponses clôturées.', 'tap')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFB547] text-[#23194A] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  <Lock className="w-4 h-4" />
                  Fermer les réponses
                </button>
              )}

              {(phase === 'QUESTION_CLOSED' || phase === 'BATTLE_QUESTION_CLOSED') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:revealAnswer', {}, undefined, 'tap')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  <Eye className="w-4 h-4" />
                  Révéler la bonne réponse
                </button>
              )}

              {phase === 'QUESTION_REVEALED' && themeHasMoreQuestions && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:launchQuestion', {}, undefined, 'question')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#6C4BEF] text-white font-display font-extrabold text-base hover:brightness-110 transition whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  Question suivante
                </button>
              )}

              {phase === 'QUESTION_REVEALED' && !themeHasMoreQuestions && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:showThemeLeaderboard', {}, undefined, 'tap')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFB547] text-[#23194A] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4" />
                  Classement du thème
                </button>
              )}

              {phase === 'THEME_LEADERBOARD' && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runMasterAction('master:nextTheme', {}, undefined, 'tap')}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm hover:bg-white/20 transition whitespace-nowrap"
                  >
                    Passer la Battle
                  </button>
                  <button
                    type="button"
                    disabled={busy || game.teams.length < 2}
                    onClick={() => runMasterAction('master:startPredictions', {}, 'Phase de pronostics ouverte !', 'battle')}
                    className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#F16B73] text-white font-display font-extrabold text-base hover:brightness-110 transition whitespace-nowrap"
                  >
                    <Swords className="w-4 h-4" />
                    Ouvrir les pronostics
                  </button>
                </>
              )}

              {phase === 'PREDICTION_OPEN' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:lockPredictions', {}, 'Pronostics verrouillés.', 'tap')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFB547] text-[#23194A] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  <Lock className="w-4 h-4" />
                  Fermer les pronostics
                </button>
              )}

              {phase === 'PREDICTION_LOCKED' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:startBattleIntro', {}, undefined, 'battle')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#F16B73] text-white font-display font-extrabold text-base hover:brightness-110 transition whitespace-nowrap"
                >
                  <Swords className="w-4 h-4" />
                  Lancer la Battle
                </button>
              )}

              {phase === 'BATTLE_INTRO' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:launchBattleQuestion', {}, undefined, 'question')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  Question de Battle 1
                </button>
              )}

              {phase === 'BATTLE_QUESTION_REVEALED' && battle && !battle.needsTiebreaker && battle.currentBattleQuestionNumber < battle.totalBattleQuestions && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:launchBattleQuestion', {}, undefined, 'question')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#6C4BEF] text-white font-display font-extrabold text-base hover:brightness-110 transition whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  Question de Battle suivante
                </button>
              )}

              {phase === 'BATTLE_QUESTION_REVEALED' && battle && (battle.needsTiebreaker || battle.currentBattleQuestionNumber >= battle.totalBattleQuestions) && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runMasterAction('master:launchTiebreaker', {}, 'Question de départage lancée !', 'question')}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm hover:bg-white/20 transition whitespace-nowrap"
                  >
                    Question de départage
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runMasterAction('master:revealBattleResult', {}, undefined, 'win')}
                    className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFB547] text-[#23194A] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                  >
                    <Trophy className="w-4 h-4" />
                    Annoncer le gagnant
                  </button>
                </>
              )}

              {phase === 'BATTLE_RESULT' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    isLastTheme
                      ? runMasterAction('master:showFinalLeaderboard', {}, undefined, 'tap')
                      : runMasterAction('master:nextTheme', {}, undefined, 'tap')
                  }
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  {isLastTheme ? 'Classement général' : 'Thème suivant'}
                </button>
              )}

              {phase === 'FINAL_LEADERBOARD' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMasterAction('master:finishGame', {}, undefined, 'podium')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFB547] text-[#23194A] font-display font-extrabold text-base hover:brightness-105 transition whitespace-nowrap"
                >
                  <Crown className="w-4 h-4" />
                  Afficher le podium final
                </button>
              )}
            </div>
          </div>

          {/* LOBBY STAGE */}
          {phase === 'LOBBY' && (
            <div className="space-y-5">
              <div className="rounded-3xl bg-[#251B4D] p-5 border border-white/10 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                    <Settings className="w-5 h-5 text-[#FFB547]" />
                    Configuration des thèmes & règles
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowSettings((v) => !v)}
                    className="text-xs font-bold text-[#24C8B5] hover:underline whitespace-nowrap"
                  >
                    {showSettings ? 'Masquer' : 'Afficher'}
                  </button>
                </div>

                {showSettings && (
                  <div className="space-y-5 pt-2 border-t border-white/10">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                      <label className="space-y-1.5 text-xs font-semibold text-[#C5BEDF]">
                        <span>Chrono / question</span>
                        <select
                          value={game.settings.questionTimerSeconds}
                          onChange={(e) =>
                            runMasterAction('master:updateSettings', {
                              settings: { questionTimerSeconds: Number(e.target.value) },
                            })
                          }
                          className="w-full h-11 px-3 rounded-xl bg-[#1A1238] border border-white/15 text-white font-semibold"
                        >
                          {QUESTION_TIMER_OPTIONS.map((sec) => (
                            <option key={sec} value={sec}>
                              {sec === 0 ? 'Désactivé' : `${sec} secondes`}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1.5 text-xs font-semibold text-[#C5BEDF]">
                        <span>Questions / thème</span>
                        <select
                          value={game.settings.questionsPerTheme}
                          onChange={(e) =>
                            runMasterAction('master:updateSettings', {
                              settings: { questionsPerTheme: Number(e.target.value) },
                            })
                          }
                          className="w-full h-11 px-3 rounded-xl bg-[#1A1238] border border-white/15 text-white font-semibold"
                        >
                          {[2, 3, 4, 5, 6, 8].map((n) => (
                            <option key={n} value={n}>{n} questions</option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1.5 text-xs font-semibold text-[#C5BEDF]">
                        <span>Questions Battle</span>
                        <select
                          value={game.settings.battleQuestionsCount}
                          onChange={(e) =>
                            runMasterAction('master:updateSettings', {
                              settings: { battleQuestionsCount: Number(e.target.value) },
                            })
                          }
                          className="w-full h-11 px-3 rounded-xl bg-[#1A1238] border border-white/15 text-white font-semibold"
                        >
                          {[1, 2, 3, 4].map((n) => (
                            <option key={n} value={n}>{n} question{n > 1 ? 's' : ''}</option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1.5 text-xs font-semibold text-[#C5BEDF]">
                        <span>Bonus Battle</span>
                        <select
                          value={game.settings.battleBonusPoints}
                          onChange={(e) =>
                            runMasterAction('master:updateSettings', {
                              settings: { battleBonusPoints: Number(e.target.value) },
                            })
                          }
                          className="w-full h-11 px-3 rounded-xl bg-[#1A1238] border border-white/15 text-white font-semibold"
                        >
                          {[150, 200, 300, 400, 500].map((n) => (
                            <option key={n} value={n}>+{n} pts</option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1.5 text-xs font-semibold text-[#C5BEDF]">
                        <span>Bonus pronostic</span>
                        <select
                          value={game.settings.predictionBonusPoints}
                          onChange={(e) =>
                            runMasterAction('master:updateSettings', {
                              settings: { predictionBonusPoints: Number(e.target.value) },
                            })
                          }
                          className="w-full h-11 px-3 rounded-xl bg-[#1A1238] border border-white/15 text-white font-semibold"
                        >
                          {[0, 50, 100, 150, 200].map((n) => (
                            <option key={n} value={n}>+{n} pts</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="flex items-center gap-3 cursor-pointer select-none text-sm font-semibold text-white">
                      <input
                        type="checkbox"
                        checked={game.settings.speedBonusEnabled}
                        onChange={(e) =>
                          runMasterAction('master:updateSettings', {
                            settings: { speedBonusEnabled: e.target.checked },
                          })
                        }
                        className="w-5 h-5 accent-[#24C8B5]"
                      />
                      Activer le bonus de rapidité (jusqu’à +100 pts, départage garanti sans égalité)
                    </label>

                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold text-[#C5BEDF]">
                        Thèmes disponibles (cliquez pour activer/retirer)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                        {game.availableThemes.map((t) => {
                          const selected = game.settings.selectedThemeIds.includes(t.id);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => handleToggleTheme(t.id)}
                              className={`min-h-[48px] flex items-center gap-2 px-3 py-2 rounded-xl text-left text-xs font-bold transition border ${
                                selected
                                  ? 'bg-[#6C4BEF] text-white border-[#24C8B5]'
                                  : 'bg-[#1A1238] text-[#C5BEDF] border-white/10 hover:text-white'
                              }`}
                            >
                              <ThemeIcon icon={t.icon} className="w-4 h-4 shrink-0" />
                              <span className="truncate">{t.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selected order */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#C5BEDF]">
                        Ordre de passage ({game.settings.selectedThemeIds.length} thème{game.settings.selectedThemeIds.length > 1 ? 's' : ''})
                      </p>
                      <ol className="space-y-1.5">
                        {game.settings.selectedThemeIds.map((id, idx) => {
                          const meta = game.availableThemes.find((t) => t.id === id);
                          if (!meta) return null;
                          return (
                            <li
                              key={id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-[#1A1238] px-3 py-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono text-xs font-bold text-[#FFB547] w-5">{idx + 1}.</span>
                                <ThemeIcon icon={meta.icon} className="w-4 h-4 text-[#24C8B5] shrink-0" />
                                <span className="text-sm font-semibold text-white truncate">{meta.name}</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  aria-label={`Monter ${meta.name}`}
                                  onClick={() => handleMoveTheme(idx, -1)}
                                  className="p-1.5 rounded-lg bg-white/10 text-white disabled:opacity-30 hover:bg-white/20"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === game.settings.selectedThemeIds.length - 1}
                                  aria-label={`Descendre ${meta.name}`}
                                  onClick={() => handleMoveTheme(idx, 1)}
                                  className="p-1.5 rounded-lg bg-white/10 text-white disabled:opacity-30 hover:bg-white/20"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  </div>
                )}
              </div>

              {game.teams.length < MIN_TEAMS_TO_START && (
                <div className="rounded-2xl bg-[#FFB547]/15 border border-[#FFB547]/40 p-4 text-sm text-[#FFE4B5]">
                  En attente d’au moins {MIN_TEAMS_TO_START} équipes inscrites pour lancer la partie et permettre les Battles.
                </div>
              )}
            </div>
          )}

          {/* THEME INTRO */}
          {phase === 'THEME_INTRO' && game.currentTheme && (
            <div className="rounded-3xl bg-[#251B4D] p-10 border border-white/15 text-center space-y-4 anim-pop-in">
              <div
                className="w-24 h-24 mx-auto rounded-3xl flex items-center justify-center text-white shadow-xl"
                style={{ backgroundColor: game.currentTheme.accentColor }}
              >
                <ThemeIcon icon={game.currentTheme.icon} className="w-12 h-12" />
              </div>
              <p className="text-sm font-semibold text-[#24C8B5]">
                Manche {game.currentThemeIndex + 1} sur {game.settings.selectedThemeIds.length}
              </p>
              <h2 className="font-display text-4xl font-extrabold text-white">{game.currentTheme.name}</h2>
              <p className="text-[#C5BEDF] max-w-md mx-auto">{game.currentTheme.description}</p>
            </div>
          )}

          {/* ACTIVE / CLOSED QUESTION */}
          {(phase === 'QUESTION_ACTIVE' ||
            phase === 'QUESTION_CLOSED' ||
            phase === 'BATTLE_QUESTION_ACTIVE' ||
            phase === 'BATTLE_QUESTION_CLOSED') &&
            activeQ && (
              <div key={`active-${activeQ.id}`} className="space-y-4 anim-question-enter">
                <div className="rounded-3xl bg-white text-[#23194A] p-6 sm:p-8 shadow-xl space-y-5">
                  <QuestionTimer
                    endsAt={activeQ.endsAt}
                    durationSeconds={activeQ.durationSeconds}
                    answeredCount={game.answeredDetails.length}
                    expectedCount={game.expectedAnswerCount || expectedAnswerersCount}
                    remainingCount={game.remainingAnswerCount}
                    clockOffsetMs={serverOffsetMs}
                    variant="light"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                    <span className="text-[#6C4BEF]">
                      {activeQ.isBattle
                        ? activeQ.isTiebreaker
                          ? 'Question de départage'
                          : `Battle · Question ${activeQ.questionNumber}/${activeQ.totalQuestions}`
                        : `${activeQ.themeName} · Question ${activeQ.questionNumber}/${activeQ.totalQuestions}`}
                      {' · '}
                      {DIFFICULTY_LABELS[activeQ.difficulty]}
                      {!activeQ.isBattle && ` (${activeQ.basePoints} pts)`}
                    </span>
                    {(phase === 'QUESTION_CLOSED' || phase === 'BATTLE_QUESTION_CLOSED') && (
                      <span className="text-[#F16B73]">
                        {game.closedReason === 'all_answered'
                          ? 'Tout le monde a répondu !'
                          : game.closedReason === 'timeout'
                            ? 'Temps écoulé'
                            : 'Réponses fermées'}
                      </span>
                    )}
                  </div>

                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
                    {activeQ.prompt}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeQ.choices.map((c, idx) => {
                      const isCorrect =
                        showHostAnswer && game.masterQuestionAnswerIndex === idx;
                      const barColors = [
                        'bg-[#6C4BEF] text-white',
                        'bg-[#24C8B5] text-[#1A1238]',
                        'bg-[#FFB547] text-[#23194A]',
                        'bg-[#F16B73] text-white',
                      ];
                      return (
                        <div
                          key={idx}
                          className={`flex items-center gap-3 p-4 rounded-2xl font-bold ${barColors[idx]} ${
                            isCorrect ? 'ring-4 ring-[#23194A]' : ''
                          }`}
                        >
                          <span className="w-9 h-9 rounded-xl bg-black/20 flex items-center justify-center font-display font-extrabold shrink-0">
                            {ANSWER_LETTERS[idx]}
                          </span>
                          <span className="flex-1">{c}</span>
                          {isCorrect && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/10">
                    <button
                      type="button"
                      onClick={() => setShowHostAnswer((v) => !v)}
                      className="text-xs font-bold text-[#30245E] inline-flex items-center gap-1.5 hover:underline"
                    >
                      {showHostAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      {showHostAnswer ? 'Masquer la réponse (mode écran TV)' : 'Aperçu privé de la bonne réponse'}
                    </button>
                    {showHostAnswer && game.masterQuestionExplanation && (
                      <p className="text-xs text-[#4B4469]">{game.masterQuestionExplanation}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

          {/* REVEALED QUESTION */}
          {(phase === 'QUESTION_REVEALED' || phase === 'BATTLE_QUESTION_REVEALED') && revealedQ && (
            <div key={`reveal-${revealedQ.id}`} className="space-y-4 anim-reveal-enter">
              <div className="rounded-3xl bg-white text-[#23194A] p-6 sm:p-7 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <p className="text-[#148F80]">
                    Réponse officielle · {revealedQ.themeName}
                  </p>
                  {game.closedReason === 'all_answered' && (
                    <span className="text-[#6C4BEF]">Tout le monde a répondu</span>
                  )}
                  {game.closedReason === 'timeout' && (
                    <span className="text-[#F16B73]">Temps écoulé</span>
                  )}
                </div>
                <h2 className="font-display text-2xl font-extrabold">{revealedQ.prompt}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {revealedQ.choices.map((c, idx) => {
                    const correct = idx === revealedQ.correctIndex;
                    const count = game.lastQuestionResults
                      ? game.lastQuestionResults.filter((r) => r.selectedIndex === idx).length
                      : 0;
                    const totalRespondents = Math.max(1, game.lastQuestionResults?.length ?? 1);
                    const pct = Math.round((count / totalRespondents) * 100);
                    return (
                      <div
                        key={idx}
                        className={`relative overflow-hidden flex items-center gap-3 p-4 rounded-2xl font-bold border-2 ${
                          correct
                            ? 'bg-[#24C8B5]/15 border-[#24C8B5] text-[#1A1238]'
                            : 'bg-[#F3F1F8] border-transparent text-[#6E678A]'
                        }`}
                      >
                        {count > 0 && (
                          <div
                            className={`absolute inset-y-0 left-0 anim-bar-grow ${
                              correct ? 'bg-[#24C8B5]/25' : 'bg-[#6C4BEF]/12'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <span className="relative z-10 w-8 h-8 rounded-xl bg-black/10 flex items-center justify-center font-display font-extrabold shrink-0">
                          {ANSWER_LETTERS[idx]}
                        </span>
                        <span className="relative z-10 flex-1">{c}</span>
                        <span className="relative z-10 font-mono text-xs font-extrabold tabular-nums shrink-0">
                          {count}
                        </span>
                        {correct && <CheckCircle2 className="relative z-10 w-5 h-5 text-[#148F80] shrink-0" />}
                      </div>
                    );
                  })}
                </div>
                <p className="text-sm text-[#3F375E] bg-[#F4F2FA] rounded-2xl p-4 leading-relaxed">
                  {revealedQ.explanation}
                </p>
              </div>

              {game.lastQuestionResults && (
                <div className="rounded-3xl bg-[#251B4D] p-5 border border-white/10 space-y-3">
                  <h3 className="font-display text-lg font-bold text-white">Résultats de la question</h3>
                  <ul className="space-y-2">
                    {game.lastQuestionResults.map((r) => (
                      <li
                        key={r.teamId}
                        className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-bold ${r.isCorrect ? 'text-[#24C8B5]' : 'text-[#F16B73]'}`}>
                            {r.isCorrect ? '✓' : '✗'}
                          </span>
                          <span className="font-semibold text-white truncate">{r.teamName}</span>
                          {r.selectedIndex !== null ? (
                            <span className="text-xs text-[#C5BEDF]">({ANSWER_LETTERS[r.selectedIndex]})</span>
                          ) : (
                            <span className="text-xs text-[#FFB547]">(sans réponse)</span>
                          )}
                        </div>
                        <span className="font-mono font-bold text-[#FFB547] tabular-nums shrink-0">
                          {revealedQ.isBattle
                            ? r.isCorrect ? '+1 bonne' : '0'
                            : `+${r.totalEarned} pts`}
                          {r.speedBonus > 0 && (
                            <span className="ml-1.5 text-xs font-sans text-[#24C8B5]">(+{r.speedBonus})</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!revealedQ.isBattle && (
                <AnimatedTopFourLeaderboard
                  key={`top4-${revealedQ.id}`}
                  teams={game.teams}
                  reducedMotion={reducedMotion}
                  title="Top 4 en direct"
                />
              )}

              {phase === 'BATTLE_QUESTION_REVEALED' && battle?.needsTiebreaker && (
                <div className="rounded-2xl bg-[#FFB547]/20 border border-[#FFB547]/50 p-4 text-sm text-[#FFE5B8]">
                  Égalité parfaite entre les deux finalistes ! Lancez une question de départage.
                </div>
              )}
            </div>
          )}

          {/* THEME LEADERBOARD */}
          {phase === 'THEME_LEADERBOARD' && (
            <LeaderboardView
              teams={game.teams}
              mode="theme"
              title={`Classement · ${game.currentTheme?.name ?? 'Thème'}`}
            />
          )}

          {/* PREDICTIONS */}
          {(phase === 'PREDICTION_OPEN' || phase === 'PREDICTION_LOCKED') && battle && (
            <div className="space-y-4">
              <BattleVersusCard battle={battle} teams={game.teams} />

              <div className="rounded-3xl bg-[#251B4D] p-5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-display font-bold text-white">
                    Pronostics enregistrés
                  </p>
                  <span className="font-mono font-bold text-[#24C8B5] tabular-nums">
                    {battle.predictionCount} / {eligiblePredictorsCount}
                  </span>
                </div>

                {/* Finalist manual override (for ties or organizer choice) */}
                {battle.tiedCandidateIds.length > 0 && (
                  <p className="text-xs text-[#FFB547]">
                    Égalité détectée pour la qualification : vous pouvez ajuster les finalistes ci-dessous.
                  </p>
                )}
                {game.teams.length > 2 && (
                  <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-white/10">
                    <select
                      aria-label="Finaliste 1"
                      value={overrideA}
                      onChange={(e) => setOverrideA(e.target.value)}
                      className="h-10 px-2.5 rounded-xl bg-[#1A1238] text-white text-xs border border-white/15"
                    >
                      {game.teams.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Finaliste 2"
                      value={overrideB}
                      onChange={(e) => setOverrideB(e.target.value)}
                      className="h-10 px-2.5 rounded-xl bg-[#1A1238] text-white text-xs border border-white/15"
                    >
                      {game.teams.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || overrideA === overrideB}
                      onClick={() =>
                        runMasterAction(
                          'master:overrideFinalists',
                          { finalistIds: [overrideA, overrideB] },
                          'Finalistes mis à jour.'
                        )
                      }
                      className="h-10 px-3 rounded-xl bg-white/10 text-white text-xs font-bold hover:bg-white/20 disabled:opacity-40"
                    >
                      Changer les finalistes
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BATTLE INTRO / RESULT */}
          {phase === 'BATTLE_INTRO' && battle && (
            <BattleVersusCard battle={battle} teams={game.teams} />
          )}
          {phase === 'BATTLE_RESULT' && battle && (
            <BattleVersusCard battle={battle} teams={game.teams} showWinner />
          )}

          {/* FINAL LEADERBOARD */}
          {phase === 'FINAL_LEADERBOARD' && (
            <LeaderboardView teams={game.teams} mode="overall" title="Classement général" />
          )}

          {/* PODIUM */}
          {phase === 'PODIUM' && (
            <div className="space-y-4">
              <PodiumView teams={game.teams} step={game.podiumStep} reducedMotion={reducedMotion} />
              <div className="rounded-3xl bg-[#251B4D] p-4 border border-white/10 flex flex-wrap justify-center gap-2.5">
                {(
                  [
                    { id: 'INTRO', label: 'Annonce' },
                    { id: 'THIRD', label: 'Révéler 3e place' },
                    { id: 'SECOND', label: 'Révéler 2e place' },
                    { id: 'FIRST', label: 'Révéler 1re place' },
                    { id: 'COMPLETE', label: 'Podium complet' },
                  ] as Array<{ id: PodiumStep; label: string }>
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runMasterAction(
                        'master:setPodiumStep',
                        { step: s.id },
                        undefined,
                        s.id === 'FIRST' || s.id === 'COMPLETE' ? 'podium' : 'tap'
                      )
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition whitespace-nowrap ${
                      game.podiumStep === s.id
                        ? 'bg-[#FFB547] text-[#23194A]'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right sidebar: Teams live status */}
        <aside className="lg:col-span-4 rounded-3xl bg-[#251B4D] p-4 sm:p-5 border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-[#24C8B5]" />
              Équipes ({game.teams.length})
            </h2>
            {phase === 'LOBBY' && (
              <span className="text-xs font-semibold text-[#C5BEDF]">
                {game.registrationOpen ? 'Ouvert' : 'Fermé'}
              </span>
            )}
          </div>

          {game.teams.length === 0 ? (
            <p className="text-sm text-[#C5BEDF] py-6 text-center">
              Partagez le code <strong className="font-mono text-[#FFB547]">{game.code}</strong> avec les joueurs pour qu’ils rejoignent la salle.
            </p>
          ) : (
            <ul className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {game.teams.map((t) => {
                const answered = game.answeredTeamIds.includes(t.id);
                return (
                  <li
                    key={t.id}
                    className="flex items-center gap-3 rounded-2xl bg-[#1F1741] p-2.5 border border-white/5"
                  >
                    <AvatarSvg avatar={t.avatar} clan={t.clan} size={44} showClanBadge label={t.name} />
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-bold text-white text-sm truncate">
                        {t.name}
                      </p>
                      <p className="text-xs text-[#C5BEDF] truncate">
                        {t.members.join(' & ')}
                        {' · '}
                        {!t.connected ? (
                          <span className="text-[#F16B73]">Hors ligne</span>
                        ) : phase === 'LOBBY' ? (
                          <span className={t.ready ? 'text-[#24C8B5]' : 'text-[#FFB547]'}>
                            {t.ready ? 'Prêt' : 'Attente'}
                          </span>
                        ) : phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE' ? (
                          <span className={answered ? 'text-[#24C8B5]' : 'text-[#FFB547]'}>
                            {answered ? 'A répondu' : 'Réfléchit'}
                          </span>
                        ) : (
                          <span className="font-mono tabular-nums text-[#FFB547]">{t.score} pts</span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTeamToDelete({ id: t.id, name: t.name })}
                      aria-label={`Supprimer l’équipe ${t.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-[#C5BEDF] hover:text-[#F16B73] hover:bg-[#F16B73]/15 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      {/* Confirm delete team */}
      <ConfirmModal
        open={Boolean(teamToDelete)}
        title="Supprimer cette équipe ?"
        description={`Voulez-vous vraiment retirer « ${teamToDelete?.name ?? ''} » de la partie ?`}
        confirmLabel="Supprimer"
        danger
        busy={busy}
        onCancel={() => setTeamToDelete(null)}
        onConfirm={() => {
          if (!teamToDelete) return;
          const id = teamToDelete.id;
          setTeamToDelete(null);
          runMasterAction('master:removeTeam', { teamId: id }, 'Équipe retirée.');
        }}
      />

      {/* Confirm finish game */}
      <ConfirmModal
        open={confirmFinishOpen}
        title="Terminer la partie ?"
        description="Cette action affiche le podium final chez tous les joueurs."
        confirmLabel="Afficher le podium"
        busy={busy}
        onCancel={() => setConfirmFinishOpen(false)}
        onConfirm={() => {
          setConfirmFinishOpen(false);
          runMasterAction('master:finishGame', {}, undefined, 'podium');
        }}
      />

      {/* Confirm close game */}
      <ConfirmModal
        open={confirmCloseOpen}
        title="Fermer définitivement la partie ?"
        description="Tous les joueurs seront déconnectés et la partie sera supprimée de la mémoire du serveur. Exportez les résultats en JSON avant si vous souhaitez les conserver."
        confirmLabel="Fermer la partie"
        danger
        busy={busy}
        onCancel={() => setConfirmCloseOpen(false)}
        onConfirm={handleCloseGame}
      />
    </main>
  );
};
