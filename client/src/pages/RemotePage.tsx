import React, { useEffect, useState } from 'react';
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
  Play,
  Settings,
  Smartphone,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  Users,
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

  const [manualCode, setManualCode] = useState(initialCode);
  const [manualKey, setManualKey] = useState(initialKey);

  const [teamToDelete, setTeamToDelete] = useState<{ id: string; name: string } | null>(null);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const [overrideA, setOverrideA] = useState('');
  const [overrideB, setOverrideB] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  };

  useEffect(() => {
    const socket = getSocket();

    const connectPairing = async () => {
      const target =
        initialCode && initialKey
          ? { code: initialCode, masterToken: initialKey }
          : loadRemoteSession();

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
      if (next.battle) {
        setOverrideA((prev) => prev || next.battle!.finalistIds[0]);
        setOverrideB((prev) => prev || next.battle!.finalistIds[1]);
      }
    };

    const onClosed = () => {
      saveRemoteSession(null);
      setSession(null);
      setGame(null);
      setError('La partie a été clôturée.');
    };

    const onConnect = () => {
      connectPairing();
    };

    socket.on('game:masterState', onMasterState);
    socket.on('game:closed', onClosed);
    socket.on('connect', onConnect);

    if (socket.connected) {
      connectPairing();
    } else {
      const timer = window.setTimeout(() => setConnecting(false), 1800);
      return () => {
        window.clearTimeout(timer);
        socket.off('game:masterState', onMasterState);
        socket.off('game:closed', onClosed);
        socket.off('connect', onConnect);
      };
    }

    return () => {
      socket.off('game:masterState', onMasterState);
      socket.off('game:closed', onClosed);
      socket.off('connect', onConnect);
    };
  }, [initialCode, initialKey]);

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
    showToast('Télécommande connectée !');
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
    runAction('master:updateSettings', { settings: { selectedThemeIds: next } });
  };

  const handleMoveTheme = (index: number, dir: -1 | 1) => {
    if (!game) return;
    const arr = [...game.settings.selectedThemeIds];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    runAction('master:updateSettings', { settings: { selectedThemeIds: arr } });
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
      showToast('Lien joueurs copié !');
      window.setTimeout(() => setCopied(false), 1800);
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
    showToast('Résultats exportés !');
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
        <p className="font-display text-2xl font-bold text-white">Connexion télécommande...</p>
        <p className="text-sm text-[#C5BEDF]">Synchronisation avec l’écran principal.</p>
      </main>
    );
  }

  if (!session || !game) {
    return (
      <main className="mx-auto max-w-md px-4 py-12 space-y-6">
        <div className="text-center space-y-2">
          <Smartphone className="w-10 h-10 text-[#FFB547] mx-auto" />
          <h1 className="font-display text-3xl font-extrabold text-white">Télécommande</h1>
          <p className="text-sm text-[#C5BEDF]">
            Scannez le QR code « Télécommande » affiché sur votre PC pour piloter la partie.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl bg-[#F16B73]/20 border border-[#F16B73]/50 p-3.5 text-sm text-white flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#F16B73] mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleManualPair} className="rounded-3xl bg-[#251B4D] p-5 border border-white/10 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="rc-code" className="block text-xs font-semibold text-[#C5BEDF]">
              Code de partie
            </label>
            <input
              id="rc-code"
              type="text"
              maxLength={6}
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ABC234"
              className="w-full h-12 px-4 rounded-xl bg-[#1A1238] border border-white/15 text-white font-mono text-lg tracking-widest outline-none focus:border-[#24C8B5]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rc-key" className="block text-xs font-semibold text-[#C5BEDF]">
              Clé de télécommande
            </label>
            <input
              id="rc-key"
              type="password"
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="Clé du QR code"
              className="w-full h-12 px-4 rounded-xl bg-[#1A1238] border border-white/15 text-white text-sm outline-none focus:border-[#24C8B5]"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[52px] rounded-2xl bg-[#FFB547] text-[#1A1238] font-display font-extrabold text-base hover:brightness-105 disabled:opacity-50 transition"
          >
            {busy ? 'Connexion...' : 'Connecter la télécommande'}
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
  const hasMoreThemeQuestions =
    activeQ ? activeQ.questionNumber < activeQ.totalQuestions : revealedQ ? revealedQ.questionNumber < revealedQ.totalQuestions : false;
  const hasMoreBattleQuestions =
    battle ? battle.currentBattleQuestionNumber < battle.totalBattleQuestions : false;

  const currentQuestionDisplay = revealedQ ?? activeQ;

  return (
    <main className="mx-auto max-w-lg px-4 py-4 pb-14 space-y-4">
      {/* Compact top status strip */}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#251B4D] px-4 py-3 border border-white/10">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#24C8B5]">
            {PHASE_LABELS[phase] || phase}
          </p>
          <p className="font-mono text-2xl font-extrabold text-[#FFB547] tracking-[0.18em] leading-tight">
            {game.code}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="min-h-[40px] px-3 rounded-xl bg-white/10 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-white/20"
            aria-label="Copier le lien joueurs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#24C8B5]" /> : <Copy className="w-3.5 h-3.5" />}
            Lien
          </button>
          <button
            type="button"
            onClick={() => setConfirmCloseOpen(true)}
            className="min-h-[40px] px-3 rounded-xl bg-[#F16B73]/20 text-[#FFB5BA] text-xs font-bold hover:bg-[#F16B73]/30"
          >
            Fermer
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-[#24C8B5]/20 border border-[#24C8B5]/50 px-3.5 py-2 text-xs font-semibold text-white flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#24C8B5] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-[#F16B73]/20 border border-[#F16B73]/50 px-3.5 py-2.5 text-xs text-white flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#F16B73] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* === PRIMARY THUMB ACTION === */}
      <div className="rounded-3xl bg-[#251B4D] p-4 border border-white/15 space-y-3">
        {phase === 'LOBBY' && (
          <>
            <div className="flex items-center justify-between text-xs text-[#C5BEDF]">
              <span className="font-bold text-white">{game.teams.length} équipe{game.teams.length > 1 ? 's' : ''}</span>
              <span className="tabular-nums text-[#24C8B5] font-semibold">
                Auto : {autoQCount} questions / thème
              </span>
            </div>
            <button
              type="button"
              disabled={!canStart || busy}
              onClick={() => runAction('master:startGame', {}, 'Partie lancée !')}
              className="w-full min-h-[60px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-40 active:scale-[0.98] transition"
            >
              <Play className="w-5 h-5 fill-current" />
              Lancer la partie
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('master:setRegistration', { open: !game.registrationOpen })}
              className="w-full min-h-[46px] rounded-xl bg-white/10 text-white text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-white/15"
            >
              {game.registrationOpen ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              {game.registrationOpen ? 'Fermer les inscriptions' : 'Rouvrir les inscriptions'}
            </button>
          </>
        )}

        {phase === 'THEME_INTRO' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setShowAnswer(false);
              runAction('master:launchQuestion');
            }}
            className="w-full min-h-[62px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Play className="w-5 h-5 fill-current" />
            Lancer la question 1
          </button>
        )}

        {(phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE') && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction('master:closeAnswers')}
            className="w-full min-h-[62px] rounded-2xl bg-[#FFB547] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Lock className="w-5 h-5" />
            Fermer les réponses
          </button>
        )}

        {(phase === 'QUESTION_CLOSED' || phase === 'BATTLE_QUESTION_CLOSED') && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction('master:revealAnswer')}
            className="w-full min-h-[62px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Eye className="w-5 h-5" />
            Révéler la bonne réponse
          </button>
        )}

        {phase === 'QUESTION_REVEALED' && (
          hasMoreThemeQuestions ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setShowAnswer(false);
                runAction('master:launchQuestion');
              }}
              className="w-full min-h-[62px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Play className="w-5 h-5 fill-current" />
              Question suivante
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('master:showThemeLeaderboard')}
              className="w-full min-h-[62px] rounded-2xl bg-[#FFB547] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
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
              onClick={() => runAction('master:startPredictions')}
              className="w-full min-h-[62px] rounded-2xl bg-[#F16B73] text-white font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Swords className="w-5 h-5" />
              Ouvrir les pronostics
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(hasMoreThemes ? 'master:nextTheme' : 'master:showFinalLeaderboard')}
              className="w-full min-h-[62px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-xl"
            >
              {hasMoreThemes ? 'Thème suivant' : 'Classement général'}
            </button>
          )
        )}

        {phase === 'PREDICTION_OPEN' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction('master:lockPredictions')}
            className="w-full min-h-[62px] rounded-2xl bg-[#FFB547] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Lock className="w-5 h-5" />
            Fermer les pronostics ({battle?.predictionCount ?? 0})
          </button>
        )}

        {phase === 'PREDICTION_LOCKED' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction('master:startBattleIntro')}
            className="w-full min-h-[62px] rounded-2xl bg-[#F16B73] text-white font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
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
              runAction('master:launchBattleQuestion');
            }}
            className="w-full min-h-[62px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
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
                  runAction('master:launchBattleQuestion');
                }}
                className="w-full min-h-[60px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 fill-current" />
                Question de Battle suivante
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction('master:revealBattleResult')}
                className="w-full min-h-[60px] rounded-2xl bg-[#FFB547] text-[#1A1238] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2"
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
                runAction('master:launchTiebreaker');
              }}
              className="w-full min-h-[46px] rounded-xl bg-white/10 text-white text-sm font-bold"
            >
              Lancer une question de départage (Expert)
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
                  runAction('master:launchTiebreaker');
                }}
                className="w-full min-h-[60px] rounded-2xl bg-[#F16B73] text-white font-display font-extrabold text-lg"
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
                      onClick={() => runAction('master:revealBattleResult', { manualWinnerId: id })}
                      className="min-h-[44px] px-2 rounded-xl bg-white/10 text-white text-xs font-bold truncate"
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
              onClick={() => runAction(hasMoreThemes ? 'master:nextTheme' : 'master:showFinalLeaderboard')}
              className="w-full min-h-[62px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-xl"
            >
              {hasMoreThemes ? 'Thème suivant' : 'Classement général'}
            </button>
          )
        )}

        {phase === 'FINAL_LEADERBOARD' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction('master:finishGame')}
            className="w-full min-h-[62px] rounded-2xl bg-[#FFB547] text-[#1A1238] font-display font-extrabold text-xl inline-flex items-center justify-center gap-2"
          >
            <Trophy className="w-5 h-5" />
            Lancer le podium
          </button>
        )}

        {phase === 'PODIUM' && (
          <div className="space-y-3">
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
                    onClick={() => runAction('master:setPodiumStep', { step })}
                    className={`min-h-[48px] rounded-xl font-bold text-sm transition ${
                      active ? 'bg-[#FFB547] text-[#1A1238]' : 'bg-white/10 text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleExportJson}
              className="w-full min-h-[46px] rounded-xl bg-white/10 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              Exporter les résultats (JSON)
            </button>
          </div>
        )}
      </div>

      {/* === PRIVATE QUESTION PREVIEW (PHONE ONLY) === */}
      {currentQuestionDisplay && (
        <div className="rounded-3xl bg-[#2A1F55] p-4 border border-white/10 space-y-3">
          {activeQ && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#C5BEDF]">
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
                />
              ) : null}
            </div>
          )}

          <p className="font-display font-bold text-white text-base leading-snug">
            {currentQuestionDisplay.prompt}
          </p>

          <button
            type="button"
            onClick={() => setShowAnswer((v) => !v)}
            className="min-h-[40px] px-3 rounded-xl bg-white/10 text-xs font-bold text-[#24C8B5] inline-flex items-center gap-1.5"
          >
            {showAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showAnswer ? 'Masquer la bonne réponse' : 'Voir la bonne réponse (privé)'}
          </button>

          {(showAnswer || revealedQ) && game.masterQuestionAnswerIndex !== null && (
            <div className="rounded-2xl bg-[#10B981]/20 border border-[#10B981]/50 p-3 text-sm space-y-1">
              <p className="font-bold text-[#A7F3D0]">
                {ANSWER_LETTERS[game.masterQuestionAnswerIndex]}. {currentQuestionDisplay.choices[game.masterQuestionAnswerIndex]}
              </p>
              {game.masterQuestionExplanation && (
                <p className="text-xs text-white/85">{game.masterQuestionExplanation}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* === FINALIST OVERRIDE ON TIE === */}
      {battle && (phase === 'PREDICTION_OPEN' || phase === 'PREDICTION_LOCKED') && battle.tiedCandidateIds.length > 1 && (
        <div className="rounded-2xl bg-[#FFB547]/15 border border-[#FFB547]/40 p-4 space-y-3">
          <p className="text-xs font-bold text-[#FFE2B2]">
            Égalité pour la Battle : choisissez les 2 finalistes si besoin.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={overrideA}
              onChange={(e) => setOverrideA(e.target.value)}
              className="h-10 px-2 rounded-xl bg-[#1A1238] text-white text-xs border border-white/15"
            >
              {game.teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <select
              value={overrideB}
              onChange={(e) => setOverrideB(e.target.value)}
              className="h-10 px-2 rounded-xl bg-[#1A1238] text-white text-xs border border-white/15"
            >
              {game.teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={!overrideA || !overrideB || overrideA === overrideB || busy}
            onClick={() => runAction('master:overrideFinalists', { finalistIds: [overrideA, overrideB] }, 'Finalistes mis à jour')}
            className="w-full min-h-[42px] rounded-xl bg-[#FFB547] text-[#1A1238] font-bold text-xs disabled:opacity-40"
          >
            Valider les finalistes
          </button>
        </div>
      )}

      {/* === LOBBY SETTINGS (COLLAPSIBLE) === */}
      {phase === 'LOBBY' && (
        <div className="rounded-3xl bg-[#251B4D] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left"
          >
            <span className="font-display font-bold text-white text-sm inline-flex items-center gap-2">
              <Settings className="w-4 h-4 text-[#FFB547]" />
              Réglages & thèmes ({game.settings.selectedThemeIds.length})
            </span>
            <span className="text-xs font-semibold text-[#24C8B5]">
              {showSettings ? 'Masquer' : 'Modifier'}
            </span>
          </button>

          {showSettings && (
            <div className="px-4 pb-4 space-y-4 border-t border-white/10 pt-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[#C5BEDF] font-semibold block">Chrono</span>
                  <select
                    value={game.settings.questionTimerSeconds}
                    onChange={(e) => runAction('master:updateSettings', { settings: { questionTimerSeconds: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-xl bg-[#1A1238] text-white border border-white/15"
                  >
                    {QUESTION_TIMER_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>{sec === 0 ? 'Sans chrono' : `${sec}s`}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#C5BEDF] font-semibold block">Questions Battle</span>
                  <select
                    value={game.settings.battleQuestionsCount}
                    onChange={(e) => runAction('master:updateSettings', { settings: { battleQuestionsCount: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-xl bg-[#1A1238] text-white border border-white/15"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n} question{n > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#C5BEDF] font-semibold block">Bonus Battle</span>
                  <select
                    value={game.settings.battleBonusPoints}
                    onChange={(e) => runAction('master:updateSettings', { settings: { battleBonusPoints: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-xl bg-[#1A1238] text-white border border-white/15"
                  >
                    {[200, 300, 400, 500].map((pts) => (
                      <option key={pts} value={pts}>+{pts} pts</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#C5BEDF] font-semibold block">Bonus pronostic</span>
                  <select
                    value={game.settings.predictionBonusPoints}
                    onChange={(e) => runAction('master:updateSettings', { settings: { predictionBonusPoints: Number(e.target.value) } })}
                    className="w-full h-10 px-2.5 rounded-xl bg-[#1A1238] text-white border border-white/15"
                  >
                    {[0, 50, 100, 150, 200].map((pts) => (
                      <option key={pts} value={pts}>+{pts} pts</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={game.settings.speedBonusEnabled}
                  onChange={(e) => runAction('master:updateSettings', { settings: { speedBonusEnabled: e.target.checked } })}
                  className="w-4 h-4 accent-[#24C8B5]"
                />
                Bonus de rapidité (départage sans égalité)
              </label>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#C5BEDF]">Thèmes (toucher pour activer/retirer)</p>
                <div className="grid grid-cols-2 gap-2">
                  {game.availableThemes.map((t) => {
                    const active = game.settings.selectedThemeIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleToggleTheme(t.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 text-left transition ${
                          active ? 'bg-[#6C4BEF] text-white' : 'bg-white/5 text-[#C5BEDF]'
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
                  <p className="text-xs font-semibold text-[#C5BEDF]">Ordre</p>
                  {game.settings.selectedThemeIds.map((id, idx) => {
                    const t = game.availableThemes.find((x) => x.id === id);
                    if (!t) return null;
                    return (
                      <div key={id} className="flex items-center justify-between bg-[#1A1238] rounded-xl px-3 py-1.5 text-xs">
                        <span className="text-white font-semibold truncate">{idx + 1}. {t.name}</span>
                        <div className="flex gap-1">
                          <button type="button" disabled={idx === 0} onClick={() => handleMoveTheme(idx, -1)} className="p-1 text-[#C5BEDF] disabled:opacity-25">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" disabled={idx === game.settings.selectedThemeIds.length - 1} onClick={() => handleMoveTheme(idx, 1)} className="p-1 text-[#C5BEDF] disabled:opacity-25">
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

      {/* === TEAMS LIST === */}
      <div className="rounded-3xl bg-[#251B4D] p-4 border border-white/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white inline-flex items-center gap-2">
            <Users className="w-4 h-4 text-[#24C8B5]" />
            Équipes ({game.teams.length})
          </h2>
          {phase !== 'LOBBY' && phase !== 'PODIUM' && (
            <button
              type="button"
              onClick={() => setConfirmFinishOpen(true)}
              className="text-xs font-semibold text-[#FFB547]"
            >
              Terminer la partie
            </button>
          )}
        </div>
        {game.teams.length === 0 ? (
          <p className="text-xs text-[#C5BEDF] py-2">En attente des équipes sur leurs téléphones...</p>
        ) : (
          <ul className="space-y-2">
            {game.teams.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2.5 bg-white/5 rounded-xl px-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarSvg avatar={t.avatar} clan={t.clan} size={34} />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{t.name}</p>
                    <p className="text-[11px] text-[#C5BEDF] tabular-nums">
                      {t.score} pts · {phase === 'LOBBY' ? (t.ready ? 'Prêt' : 'Attente') : t.hasAnsweredCurrent ? 'A répondu' : 'En cours'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTeamToDelete({ id: t.id, name: t.name })}
                  className="p-2 text-[#F16B73]/80 hover:text-[#F16B73]"
                  aria-label={`Retirer ${t.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmModal
        open={Boolean(teamToDelete)}
        title="Retirer cette équipe ?"
        description={`Voulez-vous vraiment retirer « ${teamToDelete?.name ?? ''} » de la partie ?`}
        confirmLabel="Retirer"
        danger
        onCancel={() => setTeamToDelete(null)}
        onConfirm={() => {
          if (teamToDelete) runAction('master:removeTeam', { teamId: teamToDelete.id }, 'Équipe retirée');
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
          runAction('master:finishGame');
        }}
      />

      <ConfirmModal
        open={confirmCloseOpen}
        title="Fermer la partie ?"
        description="Toutes les équipes seront déconnectées."
        confirmLabel="Fermer la partie"
        danger
        onCancel={() => setConfirmCloseOpen(false)}
        onConfirm={handleCloseGame}
      />
    </main>
  );
};
