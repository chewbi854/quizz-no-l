import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  Pause,
  Play,
  Settings,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Zap,
} from 'lucide-react';
import {
  ANSWER_LETTERS,
  computeAutoQuestionsPerTheme,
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
import { QuestionTimer } from '../components/game/QuestionTimer.tsx';
import { useWakeLock } from '../hooks/useWakeLock.ts';
import { emitWithAck, getSocket } from '../services/socket.ts';
import { playSound } from '../utils/sound.ts';
import {
  isAiStudioPreviewOrigin,
  loadPublicAppUrl,
  loadRemoteSession,
  normalizePublicBaseUrl,
  resolveShareBaseUrl,
  saveRemoteSession,
} from '../utils/storage.ts';

interface RemotePageProps {
  initialCode?: string;
  initialKey?: string;
  soundEnabled: boolean;
  serverOffsetMs?: number;
}

const PHASE_LABELS: Record<string, string> = {
  LOBBY: 'Inscriptions',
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

const DoublePointsToggle: React.FC<{
  enabled: boolean;
  label: string;
  disabled: boolean;
  onToggle: () => void;
}> = ({ enabled, label, disabled, onToggle }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onToggle}
    className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition active:scale-[0.98] border ${
      enabled
        ? 'bg-[#F5B82E] border-[#F8FAFC] text-[#0F1E3A]'
        : 'bg-[#0F1E3A] border-[#F5B82E]/60 text-[#F5B82E] hover:bg-[#1E3563]'
    }`}
  >
    <Zap className="w-4 h-4 shrink-0" />
    {enabled ? 'Points ×2 activé · Annuler' : label}
  </button>
);

export const RemotePage: React.FC<RemotePageProps> = ({
  initialCode = '',
  initialKey = '',
  soundEnabled,
  serverOffsetMs = 0,
}) => {
  const [session, setSession] = useState<{ code: string; masterToken: string } | null>(null);
  const [game, setGame] = useState<MasterGameState | null>(null);
  const [connecting, setConnecting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState(initialCode);
  const [manualKey, setManualKey] = useState(initialKey);

  const [teamToDelete, setTeamToDelete] = useState<{ id: string; name: string } | null>(null);
  const [confirmSkipOpen, setConfirmSkipOpen] = useState(false);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const [overrideA, setOverrideA] = useState('');
  const [overrideB, setOverrideB] = useState('');

  const toastTimerRef = useRef<number | undefined>(undefined);
  const copiedTimerRef = useRef<number | undefined>(undefined);
  const lastBattleThemeRef = useRef<string>('');
  const lastQuestionIdRef = useRef<string>('');

  useWakeLock(Boolean(session));

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== undefined) window.clearTimeout(toastTimerRef.current);
      if (copiedTimerRef.current !== undefined) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== undefined) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  useEffect(() => {
    const socket = getSocket();

    const connectPairing = async () => {
      const saved = loadRemoteSession();
      // Prefer active saved session unless URL explicitly targets a different room code
      const hasUrlTarget = Boolean(initialCode && initialKey);
      const urlDiffers =
        hasUrlTarget && (!saved || saved.code.toUpperCase() !== initialCode.toUpperCase());
      const target = urlDiffers
        ? { code: initialCode, masterToken: initialKey }
        : saved ?? (hasUrlTarget ? { code: initialCode, masterToken: initialKey } : null);

      if (!target) {
        setConnecting(false);
        return;
      }

      const res = await emitWithAck<MasterGameState>('master:connectRemote', {
        code: target.code,
        masterToken: target.masterToken,
      });

      if (res.ok && res.data) {
        saveRemoteSession(target);
        setSession(target);
        setGame(res.data);
        setError(null);
      } else {
        if (res.code === 'GAME_NOT_FOUND' || res.code === 'UNAUTHORIZED') {
          saveRemoteSession(null);
          setSession(null);
          setGame(null);
        }
        setError(res.error || 'Lien de télécommande invalide ou expiré.');
      }
      setConnecting(false);
    };

    const onMasterState = (next: MasterGameState) => {
      setGame(next);
    };

    const onClosed = () => {
      saveRemoteSession(null);
      setSession(null);
      setGame(null);
      setError('La partie a été clôturée.');
    };

    const onConnect = () => {
      void connectPairing();
    };

    const handleWakeOrOnline = () => {
      if (document.visibilityState === 'hidden') return;
      if (!socket.connected) {
        socket.connect();
      } else {
        void connectPairing();
      }
    };

    socket.on('game:masterState', onMasterState);
    socket.on('game:closed', onClosed);
    socket.on('connect', onConnect);
    document.addEventListener('visibilitychange', handleWakeOrOnline);
    window.addEventListener('online', handleWakeOrOnline);

    let timer: number | undefined;
    if (socket.connected) {
      void connectPairing();
    } else {
      timer = window.setTimeout(() => setConnecting(false), 2000);
    }

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      socket.off('game:masterState', onMasterState);
      socket.off('game:closed', onClosed);
      socket.off('connect', onConnect);
      document.removeEventListener('visibilitychange', handleWakeOrOnline);
      window.removeEventListener('online', handleWakeOrOnline);
    };
  }, [initialCode, initialKey]);

  // Reset private answer preview when the active question changes (even on auto-reveal)
  useEffect(() => {
    const qId = game?.currentQuestion?.id ?? '';
    if (qId !== lastQuestionIdRef.current) {
      lastQuestionIdRef.current = qId;
      setShowAnswer(false);
    }
  }, [game?.currentQuestion?.id]);

  // Reset finalist override selects whenever a new theme's Battle starts
  useEffect(() => {
    const bTheme = game?.battle?.themeId ?? '';
    if (bTheme !== lastBattleThemeRef.current) {
      lastBattleThemeRef.current = bTheme;
      setOverrideA(game?.battle?.finalistIds[0] ?? '');
      setOverrideB(game?.battle?.finalistIds[1] ?? '');
    }
  }, [game?.battle?.themeId, game?.battle?.finalistIds]);

  const handleManualPair = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = manualCode.trim().toUpperCase();
    const masterToken = manualKey.trim();
    if (code.length !== 6 || masterToken.length < 16) {
      setError('Scannez le QR code affiché sur le PC pour connecter la télécommande.');
      return;
    }
    setBusy(true);
    const res = await emitWithAck<MasterGameState>('master:connectRemote', { code, masterToken });
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Connexion impossible.');
      return;
    }
    const nextSession = { code, masterToken };
    saveRemoteSession(nextSession);
    setSession(nextSession);
    setGame(res.data);
    showToast('Télécommande connectée');
  };

  const runAction = async (
    event: string,
    extraPayload: Record<string, unknown> = {},
    toastMessage?: string
  ) => {
    if (!session || busy) return;
    setError(null);
    setBusy(true);
    const res = await emitWithAck<MasterGameState>(event, {
      code: session.code,
      masterToken: session.masterToken,
      ...extraPayload,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Action refusée par le serveur.');
      return;
    }
    if (res.data) {
      setGame(res.data);
    }
    playSound('tap', soundEnabled);
    if (toastMessage) showToast(toastMessage);
  };

  const handleToggleTheme = (themeId: string) => {
    if (!game) return;
    const current = game.settings.selectedThemeIds;
    const exists = current.includes(themeId);
    if (exists && current.length <= 1) {
      showToast('Gardez au moins un thème.');
      return;
    }
    const next = exists ? current.filter((id) => id !== themeId) : [...current, themeId];
    void runAction('master:updateSettings', { settings: { selectedThemeIds: next } });
  };

  const handleMoveTheme = (index: number, dir: -1 | 1) => {
    if (!game) return;
    const arr = [...game.settings.selectedThemeIds];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    void runAction('master:updateSettings', { settings: { selectedThemeIds: arr } });
  };

  const handleCopyInvite = async () => {
    if (!game) return;
    const rawEnvPublicUrl = normalizePublicBaseUrl(
      (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) || ''
    );
    const envPublicUrl =
      rawEnvPublicUrl && !isAiStudioPreviewOrigin(rawEnvPublicUrl) ? rawEnvPublicUrl : '';
    const base = resolveShareBaseUrl({
      browserOrigin: window.location.origin,
      customPublicUrl: loadPublicAppUrl(),
      envPublicUrl,
    });
    const url = `${base}/inviter?code=${game.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast('Lien joueurs copié');
      if (copiedTimerRef.current !== undefined) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast(url);
    }
  };

  const handleExportJson = async () => {
    if (!session) return;
    const res = await emitWithAck<ExportedGameResult>('master:exportResults', {
      code: session.code,
      masterToken: session.masterToken,
    });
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
    showToast('Sauvegarde téléchargée');
  };

  const handleCloseGame = async () => {
    if (!session) return;
    setConfirmCloseOpen(false);
    await emitWithAck('master:closeGame', {
      code: session.code,
      masterToken: session.masterToken,
    });
    saveRemoteSession(null);
    setSession(null);
    setGame(null);
    showToast('Partie clôturée.');
  };

  if (connecting) {
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center space-y-2">
        <p className="font-display text-2xl font-bold text-[#F8FAFC]">Connexion télécommande…</p>
        <p className="text-sm text-[#B8C7E0]">Synchronisation avec l’écran principal.</p>
      </main>
    );
  }

  if (!session || !game) {
    return (
      <main className="mx-auto max-w-md px-4 py-12 space-y-6">
        <div className="text-center space-y-2">
          <Smartphone className="w-10 h-10 text-[#F5B82E] mx-auto" />
          <h1 className="font-display text-3xl font-extrabold text-[#F8FAFC]">Télécommande</h1>
          <p className="text-sm text-[#B8C7E0]">
            Scannez le QR code « Télécommande » affiché sur votre PC.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-[#3A1926] border border-[#E1495E] p-3.5 text-sm text-[#F8FAFC] flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#FB7185] mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleManualPair} className="rounded-2xl bg-[#16294F] p-5 border border-[#F8FAFC]/14 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="rc-code" className="block text-xs font-semibold text-[#B8C7E0]">
              Code de partie
            </label>
            <input
              id="rc-code"
              type="text"
              maxLength={6}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ABC234"
              className="w-full h-12 px-4 rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/18 text-[#F8FAFC] font-mono text-lg tracking-widest outline-none focus:border-[#F5B82E]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rc-key" className="block text-xs font-semibold text-[#B8C7E0]">
              Clé de télécommande
            </label>
            <input
              id="rc-key"
              type="password"
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="Clé du QR code"
              className="w-full h-12 px-4 rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/18 text-[#F8FAFC] text-sm outline-none focus:border-[#F5B82E]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[52px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-base hover:brightness-105 disabled:opacity-50 transition"
          >
            {busy ? 'Connexion…' : 'Connecter la télécommande'}
          </button>
        </form>
      </main>
    );
  }

  const phase = game.phase;
  const activeQ = game.currentQuestion;
  const revealedQ = game.revealedQuestion;
  const battle = game.battle;
  const autoQCount = computeAutoQuestionsPerTheme(game.teams.length);
  const canStart = game.teams.length >= MIN_TEAMS_TO_START && game.settings.selectedThemeIds.length > 0;
  const hasMoreThemes = game.currentThemeIndex + 1 < game.settings.selectedThemeIds.length;
  const hasMoreThemeQuestions = activeQ
    ? activeQ.questionNumber < activeQ.totalQuestions
    : revealedQ
      ? revealedQ.questionNumber < revealedQ.totalQuestions
      : false;
  const hasMoreBattleQuestions = battle
    ? battle.currentBattleQuestionNumber < battle.totalBattleQuestions
    : false;

  const isQuestionInProgress =
    phase === 'QUESTION_ACTIVE' ||
    phase === 'QUESTION_CLOSED' ||
    phase === 'BATTLE_QUESTION_ACTIVE' ||
    phase === 'BATTLE_QUESTION_CLOSED';

  const currentQuestionDisplay = revealedQ ?? activeQ;

  return (
    <main className="mx-auto max-w-lg px-4 py-3.5 pb-14 space-y-3.5">
      {/* Compact status strip */}
      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#16294F] px-3.5 py-2.5 border border-[#F8FAFC]/12">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#F5B82E] truncate">
            {PHASE_LABELS[phase] || phase}
            {game.paused ? ' · EN PAUSE' : ''}
          </p>
          <p className="font-mono text-2xl font-extrabold text-[#F8FAFC] tracking-[0.16em] leading-tight">
            {game.code}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="min-h-[40px] px-3 rounded-lg bg-[#1E3563] border border-[#F8FAFC]/12 text-[#F8FAFC] text-xs font-bold inline-flex items-center gap-1.5"
            aria-label="Copier le lien joueurs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
            Lien
          </button>
          <button
            type="button"
            onClick={() => setConfirmCloseOpen(true)}
            className="min-h-[40px] px-3 rounded-lg bg-[#3A1926] border border-[#E1495E]/60 text-[#F29C9C] text-xs font-bold"
          >
            Fermer
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-[#1A352B] border border-[#10B981] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-[#3A1926] border border-[#E1495E] px-3.5 py-2.5 text-xs text-[#F8FAFC] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#FB7185] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* === PRIMARY THUMB ACTION === */}
      <div className="rounded-2xl bg-[#16294F] p-4 border border-[#F8FAFC]/16 space-y-2.5">
        {phase === 'LOBBY' && (
          <>
            <div className="flex items-center justify-between text-xs text-[#B8C7E0]">
              <span className="font-bold text-[#F8FAFC]">
                {game.teams.length} équipe{game.teams.length > 1 ? 's' : ''}
              </span>
              <span className="tabular-nums text-[#F5B82E] font-semibold">
                {autoQCount} questions / thème
              </span>
            </div>
            <button
              type="button"
              disabled={!canStart || busy}
              onClick={() => void runAction('master:startGame', {}, 'Partie lancée')}
              className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-40 active:scale-[0.98] transition"
            >
              <Play className="w-5 h-5 fill-current" />
              Lancer la partie
            </button>
          </>
        )}

        {phase === 'THEME_INTRO' && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setShowAnswer(false);
                void runAction('master:launchQuestion');
              }}
              className="w-full min-h-[60px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Play className="w-5 h-5 fill-current" />
              {game.nextQuestionDoublePoints ? 'Lancer Q1 (POINTS ×2)' : 'Lancer la question 1'}
            </button>
            <DoublePointsToggle
              enabled={game.nextQuestionDoublePoints}
              label="Points ×2 sur la question 1"
              disabled={busy}
              onToggle={() =>
                void runAction(
                  'master:setDoublePoints',
                  { enabled: !game.nextQuestionDoublePoints },
                  !game.nextQuestionDoublePoints ? 'Prochaine question en POINTS ×2' : 'Points ×2 annulé'
                )
              }
            />
          </>
        )}

        {(phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE') && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('master:closeAnswers')}
            className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Lock className="w-5 h-5" />
            Fermer les réponses
          </button>
        )}

        {(phase === 'QUESTION_CLOSED' || phase === 'BATTLE_QUESTION_CLOSED') && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('master:revealAnswer')}
            className="w-full min-h-[58px] rounded-xl bg-[#10B981] text-[#0B1426] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Eye className="w-5 h-5" />
            Révéler la bonne réponse
          </button>
        )}

        {isQuestionInProgress && (
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  'master:togglePause',
                  {},
                  game.paused ? 'Reprise du jeu' : 'Jeu en pause'
                )
              }
              className={`min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border ${
                game.paused
                  ? 'bg-[#10B981] border-[#10B981] text-[#0B1426]'
                  : 'bg-[#0F1E3A] border-[#F8FAFC]/18 text-[#F8FAFC]'
              }`}
            >
              {game.paused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
              {game.paused ? 'Reprendre' : 'Pause'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmSkipOpen(true)}
              className="min-h-[44px] rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/18 text-[#B8C7E0] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:text-[#F8FAFC]"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Passer
            </button>
          </div>
        )}

        {phase === 'QUESTION_REVEALED' && (
          hasMoreThemeQuestions ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowAnswer(false);
                  void runAction('master:launchQuestion');
                }}
                className="w-full min-h-[60px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
              >
                <Play className="w-5 h-5 fill-current" />
                {game.nextQuestionDoublePoints ? 'Question suivante (×2)' : 'Question suivante'}
              </button>
              <DoublePointsToggle
                enabled={game.nextQuestionDoublePoints}
                label="Points ×2 sur la question suivante"
                disabled={busy}
                onToggle={() =>
                  void runAction(
                    'master:setDoublePoints',
                    { enabled: !game.nextQuestionDoublePoints },
                    !game.nextQuestionDoublePoints ? 'Prochaine question en POINTS ×2' : 'Points ×2 annulé'
                  )
                }
              />
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('master:showThemeLeaderboard')}
              className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Trophy className="w-5 h-5" />
              Classement du thème
            </button>
          )
        )}

        {phase === 'THEME_LEADERBOARD' && (
          game.teams.length >= 2 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('master:startPredictions')}
              className="w-full min-h-[58px] rounded-xl bg-[#E1495E] text-[#F8FAFC] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Swords className="w-5 h-5" />
              Ouvrir les pronostics
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(hasMoreThemes ? 'master:nextTheme' : 'master:showFinalLeaderboard')}
              className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl"
            >
              {hasMoreThemes ? 'Thème suivant' : 'Classement général'}
            </button>
          )
        )}

        {phase === 'PREDICTION_OPEN' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('master:lockPredictions')}
            className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2"
          >
            <Lock className="w-5 h-5" />
            Fermer les pronostics ({battle?.predictionCount ?? 0})
          </button>
        )}

        {phase === 'PREDICTION_LOCKED' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('master:startBattleIntro')}
            className="w-full min-h-[58px] rounded-xl bg-[#E1495E] text-[#F8FAFC] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2"
          >
            <Swords className="w-5 h-5" />
            Lancer la Battle
          </button>
        )}

        {phase === 'BATTLE_INTRO' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setShowAnswer(false);
              void runAction('master:launchBattleQuestion');
            }}
            className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-current" />
            Question de Battle 1
          </button>
        )}

        {phase === 'BATTLE_QUESTION_REVEALED' && battle && (
          <div className="space-y-2.5">
            {hasMoreBattleQuestions && !battle.isTiebreaker ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowAnswer(false);
                  void runAction('master:launchBattleQuestion');
                }}
                className="w-full min-h-[56px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 fill-current" />
                Question de Battle suivante
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('master:revealBattleResult')}
                className="w-full min-h-[56px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2"
              >
                <Trophy className="w-5 h-5" />
                Annoncer le vainqueur
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setShowAnswer(false);
                void runAction('master:launchTiebreaker');
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/15 text-[#F8FAFC] text-sm font-bold"
            >
              Question de départage (Expert)
            </button>
          </div>
        )}

        {phase === 'BATTLE_RESULT' && battle && (
          battle.needsTiebreaker && !battle.winnerTeamId ? (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowAnswer(false);
                  void runAction('master:launchTiebreaker');
                }}
                className="w-full min-h-[56px] rounded-xl bg-[#E1495E] text-[#F8FAFC] font-display font-extrabold text-lg"
              >
                Question de départage (Expert)
              </button>
              <div className="grid grid-cols-2 gap-2">
                {battle.finalistIds.map((id) => {
                  const t = game.teams.find((x) => x.id === id);
                  if (!t) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction('master:revealBattleResult', { manualWinnerId: id })}
                      className="min-h-[44px] px-2 rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/15 text-[#F8FAFC] text-xs font-bold truncate"
                    >
                      Victoire {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(hasMoreThemes ? 'master:nextTheme' : 'master:showFinalLeaderboard')}
              className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl"
            >
              {hasMoreThemes ? 'Thème suivant' : 'Classement général'}
            </button>
          )
        )}

        {phase === 'FINAL_LEADERBOARD' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction('master:finishGame')}
            className="w-full min-h-[58px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2"
          >
            <Trophy className="w-5 h-5" />
            Lancer le podium
          </button>
        )}

        {phase === 'PODIUM' && (
          <div className="grid grid-cols-3 gap-2">
            {(['INTRO', 'THIRD', 'SECOND', 'FIRST', 'COMPLETE'] as PodiumStep[]).map((step) => {
              const label =
                step === 'INTRO' ? 'Intro' : step === 'THIRD' ? '3e' : step === 'SECOND' ? '2e' : step === 'FIRST' ? '1er' : 'Complet';
              const active = game.podiumStep === step;
              return (
                <button
                  key={step}
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('master:setPodiumStep', { step })}
                  className={`min-h-[46px] rounded-xl font-bold text-sm transition border ${
                    active
                      ? 'bg-[#F5B82E] border-[#F5B82E] text-[#0F1E3A]'
                      : 'bg-[#0F1E3A] border-[#F8FAFC]/14 text-[#F8FAFC]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* === PRIVATE QUESTION PREVIEW === */}
      {currentQuestionDisplay && (
        <div className="rounded-2xl bg-[#16294F] p-4 border border-[#F8FAFC]/12 space-y-3">
          {activeQ && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#B8C7E0]">
                {activeQ.isBattle ? 'Battle' : activeQ.themeName} · Q{activeQ.questionNumber}/{activeQ.totalQuestions} · {DIFFICULTY_LABELS[activeQ.difficulty]}
              </div>
              {phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE' ? (
                <QuestionTimer
                  endsAt={activeQ.endsAt}
                  durationSeconds={activeQ.durationSeconds}
                  answeredCount={game.answeredDetails.length}
                  expectedCount={game.expectedAnswerCount}
                  remainingCount={game.remainingAnswerCount}
                  clockOffsetMs={serverOffsetMs}
                  variant="dark"
                  paused={game.paused}
                  pausedRemainingMs={game.pausedRemainingMs}
                />
              ) : null}
            </div>
          )}

          <p className="font-display font-bold text-[#F8FAFC] text-base leading-snug">
            {currentQuestionDisplay.prompt}
          </p>

          <button
            type="button"
            onClick={() => setShowAnswer((v) => !v)}
            className="min-h-[40px] px-3 rounded-lg bg-[#0F1E3A] border border-[#F8FAFC]/14 text-xs font-bold text-[#F5B82E] inline-flex items-center gap-1.5"
          >
            {showAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showAnswer ? 'Masquer la bonne réponse' : 'Voir la bonne réponse (privé)'}
          </button>

          {(showAnswer || revealedQ) && game.masterQuestionAnswerIndex !== null && (
            <div className="rounded-xl bg-[#1A352B] border border-[#10B981] p-3 text-sm space-y-1">
              <p className="font-bold text-[#F8FAFC]">
                {ANSWER_LETTERS[game.masterQuestionAnswerIndex]}. {currentQuestionDisplay.choices[game.masterQuestionAnswerIndex]}
              </p>
              {game.masterQuestionExplanation && (
                <p className="text-xs text-[#B8C7E0]">{game.masterQuestionExplanation}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* === FINALIST OVERRIDE ON TIE === */}
      {battle && (phase === 'PREDICTION_OPEN' || phase === 'PREDICTION_LOCKED') && battle.tiedCandidateIds.length > 1 && (
        <div className="rounded-2xl bg-[#16294F] border border-[#F5B82E]/60 p-4 space-y-3">
          <p className="text-xs font-bold text-[#F5B82E]">
            Égalité pour la Battle : choisissez les 2 finalistes si besoin.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={overrideA}
              onChange={(e) => setOverrideA(e.target.value)}
              className="h-10 px-2 rounded-lg bg-[#0F1E3A] text-[#F8FAFC] text-xs border border-[#F8FAFC]/15"
            >
              {game.teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <select
              value={overrideB}
              onChange={(e) => setOverrideB(e.target.value)}
              className="h-10 px-2 rounded-lg bg-[#0F1E3A] text-[#F8FAFC] text-xs border border-[#F8FAFC]/15"
            >
              {game.teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={!overrideA || !overrideB || overrideA === overrideB || busy}
            onClick={() => void runAction('master:overrideFinalists', { finalistIds: [overrideA, overrideB] }, 'Finalistes mis à jour')}
            className="w-full min-h-[42px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-bold text-xs disabled:opacity-40"
          >
            Valider les finalistes
          </button>
        </div>
      )}

      {/* === LOBBY SETTINGS (COLLAPSIBLE) === */}
      {phase === 'LOBBY' && (
        <div className="rounded-2xl bg-[#16294F] border border-[#F8FAFC]/12 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-left"
          >
            <span className="font-display font-bold text-[#F8FAFC] text-sm inline-flex items-center gap-2">
              <Settings className="w-4 h-4 text-[#F5B82E]" />
              Réglages & thèmes ({game.settings.selectedThemeIds.length})
            </span>
            <span className="text-xs font-semibold text-[#B8C7E0]">
              {showSettings ? 'Masquer' : 'Modifier'}
            </span>
          </button>

          {showSettings && (
            <div className="px-4 pb-4 space-y-4 border-t border-[#F8FAFC]/12 pt-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[#B8C7E0] font-semibold block">Chrono</span>
                  <select
                    value={game.settings.questionTimerSeconds}
                    onChange={(e) => void runAction('master:updateSettings', { settings: { questionTimerSeconds: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0F1E3A] text-[#F8FAFC] border border-[#F8FAFC]/15"
                  >
                    {QUESTION_TIMER_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>{sec === 0 ? 'Sans chrono' : `${sec}s`}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#B8C7E0] font-semibold block">Questions Battle</span>
                  <select
                    value={game.settings.battleQuestionsCount}
                    onChange={(e) => void runAction('master:updateSettings', { settings: { battleQuestionsCount: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0F1E3A] text-[#F8FAFC] border border-[#F8FAFC]/15"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n} question{n > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#B8C7E0] font-semibold block">Bonus Battle</span>
                  <select
                    value={game.settings.battleBonusPoints}
                    onChange={(e) => void runAction('master:updateSettings', { settings: { battleBonusPoints: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0F1E3A] text-[#F8FAFC] border border-[#F8FAFC]/15"
                  >
                    {[200, 300, 400, 500].map((pts) => (
                      <option key={pts} value={pts}>+{pts} pts</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#B8C7E0] font-semibold block">Bonus pronostic</span>
                  <select
                    value={game.settings.predictionBonusPoints}
                    onChange={(e) => void runAction('master:updateSettings', { settings: { predictionBonusPoints: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0F1E3A] text-[#F8FAFC] border border-[#F8FAFC]/15"
                  >
                    {[0, 50, 100, 150, 200].map((pts) => (
                      <option key={pts} value={pts}>+{pts} pts</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={game.settings.speedBonusEnabled}
                  onChange={(e) => void runAction('master:updateSettings', { settings: { speedBonusEnabled: e.target.checked } })}
                  className="w-4 h-4 accent-[#F5B82E]"
                />
                Bonus de rapidité (départage sans égalité)
              </label>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#B8C7E0]">Thèmes (toucher pour activer/retirer)</p>
                <div className="grid grid-cols-2 gap-2">
                  {game.availableThemes.map((t) => {
                    const active = game.settings.selectedThemeIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleToggleTheme(t.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-2 text-left border transition ${
                          active
                            ? 'bg-[#1E3563] border-[#F5B82E] text-[#F8FAFC]'
                            : 'bg-[#0F1E3A] border-[#F8FAFC]/10 text-[#B8C7E0]'
                        }`}
                      >
                        <ThemeIcon icon={t.icon} className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {game.settings.selectedThemeIds.length > 1 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#B8C7E0]">Ordre</p>
                  {game.settings.selectedThemeIds.map((id, idx) => {
                    const t = game.availableThemes.find((x) => x.id === id);
                    if (!t) return null;
                    return (
                      <div key={id} className="flex items-center justify-between bg-[#0F1E3A] border border-[#F8FAFC]/10 rounded-lg px-3 py-1.5 text-xs">
                        <span className="text-[#F8FAFC] font-semibold truncate">{idx + 1}. {t.name}</span>
                        <div className="flex gap-1">
                          <button type="button" disabled={idx === 0} onClick={() => handleMoveTheme(idx, -1)} className="p-1 text-[#B8C7E0] disabled:opacity-25">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" disabled={idx === game.settings.selectedThemeIds.length - 1} onClick={() => handleMoveTheme(idx, 1)} className="p-1 text-[#B8C7E0] disabled:opacity-25">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* === TEAMS + TABLE ARBITRATION (SCORE ADJUST, LATECOMERS, BACKUP) === */}
      <div className="rounded-2xl bg-[#16294F] p-4 border border-[#F8FAFC]/12 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#F8FAFC] inline-flex items-center gap-2">
            <Users className="w-4 h-4 text-[#F5B82E]" />
            Équipes ({game.teams.length})
          </h2>
          {phase !== 'LOBBY' && phase !== 'PODIUM' && (
            <button
              type="button"
              onClick={() => setConfirmFinishOpen(true)}
              className="text-xs font-bold text-[#F5B82E]"
            >
              Terminer la partie
            </button>
          )}
        </div>

        {game.teams.length === 0 ? (
          <p className="text-xs text-[#B8C7E0] py-1">En attente des équipes sur leurs téléphones…</p>
        ) : (
          <ul className="space-y-2">
            {game.teams.map((t) => {
              const editing = editingTeamId === t.id;
              return (
                <li key={t.id} className="bg-[#0F1E3A] border border-[#F8FAFC]/10 rounded-xl px-3 py-2 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarSvg avatar={t.avatar} clan={t.clan} size={34} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#F8FAFC] truncate">
                          {t.name}
                          {!t.connected && (
                            <span className="ml-1.5 text-[10px] font-semibold text-[#FB7185]">(hors ligne)</span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#B8C7E0] tabular-nums">
                          {t.score} pts · {phase === 'LOBBY' ? (t.ready ? 'Prêt' : 'Attente') : t.hasAnsweredCurrent ? 'A répondu' : 'En cours'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingTeamId(editing ? null : t.id)}
                        className={`p-2 rounded-lg ${editing ? 'bg-[#F5B82E] text-[#0F1E3A]' : 'text-[#B8C7E0] hover:text-[#F8FAFC]'}`}
                        aria-label={`Ajuster le score de ${t.name}`}
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamToDelete({ id: t.id, name: t.name })}
                        className="p-2 text-[#FB7185]/80 hover:text-[#FB7185]"
                        aria-label={`Retirer ${t.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {editing && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-[#F8FAFC]/10">
                      {([-100, -50, 50, 100] as const).map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              'master:adjustScore',
                              { teamId: t.id, delta },
                              `${t.name} : ${delta > 0 ? `+${delta}` : delta} pts`
                            )
                          }
                          className={`min-h-[38px] rounded-lg font-mono text-xs font-extrabold border ${
                            delta > 0
                              ? 'bg-[#1A352B] border-[#10B981]/60 text-[#F8FAFC]'
                              : 'bg-[#3A1926] border-[#E1495E]/60 text-[#F29C9C]'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#F8FAFC]/10">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void runAction(
                'master:setRegistration',
                { open: !game.registrationOpen },
                game.registrationOpen ? 'Inscriptions fermées' : 'Inscriptions ouvertes'
              )
            }
            className="min-h-[42px] px-2 rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/14 text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            {game.registrationOpen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5 text-[#10B981]" />}
            {game.registrationOpen ? 'Fermer inscr.' : 'Retardataires OK'}
          </button>
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="min-h-[42px] px-2 rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/14 text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Sauvegarde JSON
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmSkipOpen}
        title="Passer cette question ?"
        description="La question sera annulée sans impact sur les scores ni les séries."
        confirmLabel="Passer la question"
        onCancel={() => setConfirmSkipOpen(false)}
        onConfirm={() => {
          setConfirmSkipOpen(false);
          void runAction('master:skipQuestion', {}, 'Question passée');
        }}
      />

      <ConfirmModal
        open={Boolean(teamToDelete)}
        title="Retirer cette équipe ?"
        description={`Voulez-vous vraiment retirer « ${teamToDelete?.name ?? ''} » de la partie ?`}
        confirmLabel="Retirer"
        danger
        onCancel={() => setTeamToDelete(null)}
        onConfirm={() => {
          if (teamToDelete) void runAction('master:removeTeam', { teamId: teamToDelete.id }, 'Équipe retirée');
          setTeamToDelete(null);
        }}
      />

      <ConfirmModal
        open={confirmFinishOpen}
        title="Terminer la partie ?"
        description="Passer directement au podium final ?"
        confirmLabel="Lancer le podium"
        onCancel={() => setConfirmFinishOpen(false)}
        onConfirm={() => {
          setConfirmFinishOpen(false);
          void runAction('master:finishGame');
        }}
      />

      <ConfirmModal
        open={confirmCloseOpen}
        title="Fermer la partie ?"
        description="Toutes les équipes seront déconnectées."
        confirmLabel="Fermer la partie"
        danger
        onCancel={() => setConfirmCloseOpen(false)}
        onConfirm={() => void handleCloseGame()}
      />
    </main>
  );
};
