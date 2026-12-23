import { PhaseCurtain } from '../components/common/PhaseCurtain.tsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Pause,
  Smartphone,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import {
  ANSWER_CHOICE_STYLES,
  ANSWER_LETTERS,
  DIFFICULTY_LABELS,
} from '../../../shared/index.ts';
import type { PublicGameState } from '../../../shared/types.ts';
import { AvatarSvg } from '../components/avatar/AvatarSvg.tsx';
import { QrCodeImage } from '../components/common/QrCodeImage.tsx';
import { ThemeIcon } from '../components/common/ThemeIcon.tsx';
import { AnimatedTopFourLeaderboard } from '../components/game/AnimatedTopFourLeaderboard.tsx';
import { BattleVersusCard } from '../components/game/BattleVersusCard.tsx';
import { LeaderboardView } from '../components/game/LeaderboardView.tsx';
import { PodiumView } from '../components/game/PodiumView.tsx';
import { QuestionTimer } from '../components/game/QuestionTimer.tsx';
import { SpecialAwardsPanel } from '../components/game/SpecialAwardsPanel.tsx';
import type { ConnectionState } from '../hooks/useSocketConnection.ts';
import { useWakeLock } from '../hooks/useWakeLock.ts';
import { emitWithAck, getSocket, SERVER_URL } from '../services/socket.ts';
import { ensureAudioUnlocked, playSound } from '../utils/sound.ts';
import {
  isAiStudioPreviewOrigin,
  loadMasterSession,
  loadPublicAppUrl,
  normalizePublicBaseUrl,
  resolveShareBaseUrl,
  saveMasterSession,
} from '../utils/storage.ts';

interface MasterPageProps {
  autoCreate?: boolean;
  connectionStatus: ConnectionState;
  soundEnabled: boolean;
  reducedMotion: boolean;
  serverOffsetMs?: number;
}

export const MasterPage: React.FC<MasterPageProps> = ({
  autoCreate = false,
  connectionStatus,
  soundEnabled,
  reducedMotion,
  serverOffsetMs = 0,
}) => {
  const [session, setSession] = useState<{ code: string; masterToken: string } | null>(null);
  const [game, setGame] = useState<PublicGameState | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [closedMessage, setClosedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visibleAdjustmentAt, setVisibleAdjustmentAt] = useState<number | null>(null);

  const creatingRef = useRef(false);
  const closedRef = useRef(false);
  const lastPhaseRef = useRef<string>('');
  const lastQuestionIdRef = useRef<string>('');

  useWakeLock(!closedMessage);

  useEffect(() => {
    const socket = getSocket();
    let cancelled = false;
    let slowNoticeTimer: number | undefined;

    const createNewRoom = async () => {
      if (creatingRef.current || closedRef.current || !socket.connected) return;
      creatingRef.current = true;
      setError(null);
      setClosedMessage(null);

      const res = await emitWithAck<{
        code: string;
        masterToken: string;
        state: PublicGameState;
      }>('master:createGame');

      if (cancelled) return;

      if (!res.ok || !res.data) {
        creatingRef.current = false;
        setError(res.error || 'Impossible de créer la partie.');
        setInitializing(false);
        return;
      }

      const nextSession = { code: res.data.code, masterToken: res.data.masterToken };
      saveMasterSession(nextSession);
      setSession(nextSession);

      const displayRes = await emitWithAck<PublicGameState>('master:connectDisplay', nextSession);
      if (cancelled) return;

      if (displayRes.ok && displayRes.data) {
        setGame(displayRes.data);
      } else {
        setGame(res.data.state);
      }
      setInitializing(false);
    };

    const connectOrCreate = async () => {
      if (closedRef.current || !socket.connected) return;
      const saved = loadMasterSession();
      if (saved) {
        const res = await emitWithAck<PublicGameState>('master:connectDisplay', saved);
        if (cancelled) return;

        if (res.ok && res.data) {
          setSession(saved);
          setGame(res.data);
          setError(null);
          setInitializing(false);
          return;
        }
        if (res.code === 'GAME_NOT_FOUND' || res.code === 'UNAUTHORIZED') {
          saveMasterSession(null);
          await createNewRoom();
          return;
        }
      }

      await createNewRoom();
    };

    const onDisplayState = (next: PublicGameState) => {
      setGame(next);
      setError(null);
      setClosedMessage(null);
    };

    const onClosed = (payload?: { message?: string }) => {
      closedRef.current = true;
      saveMasterSession(null);
      setSession(null);
      setGame(null);
      setClosedMessage(
        payload?.message || 'La partie est terminée. Rechargez cette page pour en ouvrir une nouvelle.'
      );
      setInitializing(false);
    };

    const onConnect = () => {
      if (slowNoticeTimer !== undefined) {
        window.clearTimeout(slowNoticeTimer);
        slowNoticeTimer = undefined;
      }
      if (!closedRef.current) {
        void connectOrCreate();
      }
    };

    const handleWakeOrOnline = () => {
      if (closedRef.current || document.visibilityState === 'hidden') return;
      if (!socket.connected) {
        socket.connect();
      } else {
        void connectOrCreate();
      }
    };

    socket.on('game:displayState', onDisplayState);
    socket.on('game:closed', onClosed);
    socket.on('connect', onConnect);
    document.addEventListener('visibilitychange', handleWakeOrOnline);
    window.addEventListener('online', handleWakeOrOnline);

    if (socket.connected) {
      void connectOrCreate();
    } else {
      slowNoticeTimer = window.setTimeout(() => {
        if (!cancelled && !socket.connected) {
          const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
          const isNetlifySelf =
            currentOrigin.includes('.netlify.app') &&
            SERVER_URL.replace(/\/+$/, '') === currentOrigin.replace(/\/+$/, '');
          setError(
            isNetlifySelf
              ? 'Serveur multijoueur non configuré (VITE_SERVER_URL).'
              : `Connexion au serveur en cours (${SERVER_URL})…`
          );
        }
      }, 6000);
    }

    return () => {
      cancelled = true;
      if (slowNoticeTimer !== undefined) window.clearTimeout(slowNoticeTimer);
      socket.off('game:displayState', onDisplayState);
      socket.off('game:closed', onClosed);
      socket.off('connect', onConnect);
      document.removeEventListener('visibilitychange', handleWakeOrOnline);
      window.removeEventListener('online', handleWakeOrOnline);
    };
  }, [autoCreate]);

  useEffect(() => {
    ensureAudioUnlocked();
  }, []);

  // Show manual score adjustments briefly for full table transparency
  useEffect(() => {
    const at = game?.lastScoreAdjustment?.at;
    if (!at) return;
    if (Date.now() - at > 10_000) return;
    setVisibleAdjustmentAt(at);
    const timer = window.setTimeout(() => {
      setVisibleAdjustmentAt((curr) => (curr === at ? null : curr));
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [game?.lastScoreAdjustment?.at]);

  // TV game-show audio cues when phases advance from the remote
  useEffect(() => {
    if (!game) return;
    const prevPhase = lastPhaseRef.current;
    const currPhase = game.phase;
    const currQId = game.currentQuestion?.id || '';

    if (prevPhase && prevPhase !== currPhase) {
      if (currPhase === 'THEME_INTRO') {
        playSound(prevPhase === 'LOBBY' ? 'jingle' : 'theme', soundEnabled);
      } else if (currPhase === 'QUESTION_ACTIVE' || currPhase === 'BATTLE_QUESTION_ACTIVE') {
        playSound(
          game.currentQuestion?.pointMultiplier === 2 ? 'doublePoints' : 'question',
          soundEnabled
        );
      } else if (currPhase === 'QUESTION_CLOSED' || currPhase === 'BATTLE_QUESTION_CLOSED') {
        if (game.closedReason === 'timeout') {
          playSound('timeup', soundEnabled);
        }
      } else if (currPhase === 'BATTLE_INTRO' || currPhase === 'PREDICTION_OPEN') {
        playSound('battle', soundEnabled);
      } else if (currPhase === 'BATTLE_RESULT') {
        playSound('win', soundEnabled);
      } else if (currPhase === 'PODIUM') {
        playSound('podium', soundEnabled);
      } else if (currPhase === 'QUESTION_REVEALED' || currPhase === 'BATTLE_QUESTION_REVEALED') {
        if (game.closedReason === 'timeout' && prevPhase !== 'QUESTION_CLOSED' && prevPhase !== 'BATTLE_QUESTION_CLOSED') {
          playSound('timeup', soundEnabled);
        } else if (game.closedReason !== 'skipped') {
          playSound('reveal', soundEnabled);
        }
      }
    } else if (
      currQId &&
      currQId !== lastQuestionIdRef.current &&
      (currPhase === 'QUESTION_ACTIVE' || currPhase === 'BATTLE_QUESTION_ACTIVE')
    ) {
      playSound(
        game.currentQuestion?.pointMultiplier === 2 ? 'doublePoints' : 'question',
        soundEnabled
      );
    }

    lastPhaseRef.current = currPhase;
    lastQuestionIdRef.current = currQId;
  }, [game, soundEnabled]);

  const rawEnvPublicUrl = normalizePublicBaseUrl(
    (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) || ''
  );
  const envPublicUrl =
    rawEnvPublicUrl && !isAiStudioPreviewOrigin(rawEnvPublicUrl) ? rawEnvPublicUrl : '';
  const customPublicUrl = loadPublicAppUrl();
  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareBaseUrl = resolveShareBaseUrl({
    browserOrigin,
    customPublicUrl,
    envPublicUrl,
  });

  const playerInviteUrl = session && shareBaseUrl ? `${shareBaseUrl}/inviter?code=${session.code}` : '';
  const remotePairingUrl =
    session && shareBaseUrl
      ? `${shareBaseUrl}/telecommande#code=${session.code}&key=${session.masterToken}`
      : '';

  const fastestCorrect = useMemo(() => {
    const results = game?.lastQuestionResults;
    if (!results) return null;
    const winners = results
      .filter((r) => r.isCorrect && r.responseMs !== null && !r.skipped)
      .sort((a, b) => (a.responseMs ?? Infinity) - (b.responseMs ?? Infinity));
    return winners[0] ?? null;
  }, [game?.lastQuestionResults]);

  // === LOADING STATE (zero buttons) ===
  if (initializing) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#F5B82E] text-[#0F1E3A] flex items-center justify-center font-display text-3xl font-black">
          Q
        </div>
        <h1 className="font-display text-4xl font-extrabold text-[#F8FAFC]">Quiz Battle</h1>
        <p className="text-lg text-[#B8C7E0]">
          {error || 'Préparation de l’écran du salon…'}
        </p>
      </main>
    );
  }

  // === CLOSED STATE (zero buttons) ===
  if (closedMessage) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-[#16294F] border border-[#F8FAFC]/15 flex items-center justify-center font-display text-3xl font-black text-[#F5B82E]">
          Q
        </div>
        <h1 className="font-display text-4xl font-extrabold text-[#F8FAFC]">Quiz Battle</h1>
        <p className="text-lg text-[#B8C7E0] max-w-md">{closedMessage}</p>
      </main>
    );
  }

  // === ERROR STATE (zero buttons) ===
  if (!session || !game) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12 text-center space-y-5">
        <div className="max-w-lg rounded-2xl bg-[#3A1926] border border-[#E1495E] p-6 text-[#F8FAFC] space-y-3">
          <div className="flex items-center justify-center gap-2 font-display text-xl font-bold">
            <AlertCircle className="w-6 h-6 text-[#FB7185]" />
            <span>Impossible d’ouvrir la partie</span>
          </div>
          <p className="text-sm text-[#F8FAFC]/90">{error || 'Connexion au serveur interrompue.'}</p>
          <p className="text-xs text-[#B8C7E0]">Rechargez la page dans quelques secondes.</p>
        </div>
      </main>
    );
  }

  const phase = game.phase;
  const activeQ = game.currentQuestion;
  const revealedQ = game.revealedQuestion;
  const battle = game.battle;
  const expectedAnswerersCount =
    phase === 'BATTLE_QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_CLOSED'
      ? 2
      : game.teams.length;
  const eligiblePredictorsCount = battle
    ? game.teams.filter((t) => !battle.finalistIds.includes(t.id)).length
    : 0;
  const answeredIds = new Set(game.answeredTeamIds || []);
  const orderedTeams = [...game.teams].sort((a, b) => a.rank - b.rank);
  const showScoreAdj =
    Boolean(game.lastScoreAdjustment) && game.lastScoreAdjustment?.at === visibleAdjustmentAt;

  return (
    <main className="min-h-screen w-full px-6 sm:px-10 py-5 flex flex-col justify-between gap-5 max-w-[1440px] mx-auto">
      <PhaseCurtain phase={game.phase} />
      {/* Minimal non-interactive TV header (NO buttons) */}
      <header className="flex items-center justify-between gap-4 border-b border-[#F8FAFC]/12 pb-3.5">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl bg-[#F5B82E] text-[#0F1E3A] flex items-center justify-center font-display text-xl font-black shrink-0"
            aria-hidden="true"
          >
            Q
          </div>
          <div className="leading-tight">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#F8FAFC] tracking-tight">
              Quiz Battle
            </p>
            {game.currentTheme && phase !== 'LOBBY' && phase !== 'PODIUM' && (
              <p className="text-xs sm:text-sm font-semibold text-[#F5B82E]">
                Thème {game.currentThemeIndex + 1}/{game.settings.selectedThemeIds.length} ·{' '}
                {game.currentTheme.name}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-5">
          {phase !== 'LOBBY' && (
            <div className="text-right">
              <p className="text-[11px] font-semibold text-[#B8C7E0] uppercase tracking-wider">
                Code
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.18em] text-[#F5B82E] tabular-nums leading-none">
                {game.code}
              </p>
            </div>
          )}
          <div className="hidden sm:flex items-center gap-2 text-sm font-semibold text-[#B8C7E0]">
            <Users className="w-4 h-4 text-[#F5B82E]" />
            <span className="tabular-nums text-[#F8FAFC]">{game.teams.length}</span>
            <span>équipe{game.teams.length > 1 ? 's' : ''}</span>
          </div>
        </div>
      </header>

      {connectionStatus === 'disconnected' && (
        <div role="alert" className="rounded-xl bg-[#3A1926] border border-[#E1495E] px-5 py-2.5 text-sm font-semibold text-[#F8FAFC] text-center">
          Connexion au serveur perdue — reconnexion en cours…
        </div>
      )}

      {game.paused && (
        <div
          data-testid="tv-pause-banner"
          className="rounded-xl bg-[#F5B82E] text-[#0F1E3A] px-5 py-2.5 text-center font-display text-xl font-extrabold flex items-center justify-center gap-2.5"
        >
          <Pause className="w-5 h-5 fill-current" />
          <span>PAUSE — En attente de l’animateur</span>
        </div>
      )}

      {showScoreAdj && game.lastScoreAdjustment && (
        <div
          data-testid="tv-score-adjustment"
          className="rounded-xl bg-[#1E3563] border border-[#F5B82E] px-5 py-2 text-center text-sm font-bold text-[#F8FAFC] anim-pop-in"
        >
          Score ajusté : <span className="text-[#F5B82E]">{game.lastScoreAdjustment.teamName}</span>{' '}
          ({game.lastScoreAdjustment.delta > 0 ? '+' : ''}
          {game.lastScoreAdjustment.delta} pts → {game.lastScoreAdjustment.newScore} pts)
        </div>
      )}

      {/* Main TV stage */}
      <div className="flex-1 flex flex-col justify-center">
        {/* === LOBBY === */}
        {phase === 'LOBBY' && (
          <div className="space-y-6 anim-fade-up">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div
                className={`rounded-2xl bg-[#16294F] border border-[#F8FAFC]/14 p-6 sm:p-8 flex flex-col justify-center items-center text-center space-y-3 ${
                  game.remoteConnected ? 'lg:col-span-7' : 'lg:col-span-5'
                }`}
              >
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#F5B82E]">
                  Code de la partie
                </p>
                <p
                  data-testid="tv-room-code"
                  className="font-mono text-5xl sm:text-6xl xl:text-7xl font-extrabold tracking-[0.2em] text-[#F8FAFC] tabular-nums"
                >
                  {game.code}
                </p>
                <p className="text-sm sm:text-base text-[#B8C7E0]">
                  <strong className="text-[#F8FAFC]">{game.settings.questionsPerTheme} questions</strong> par thème
                </p>
                {game.remoteConnected && (
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#10B981] pt-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Télécommande connectée
                  </p>
                )}
              </div>

              <div
                className={`rounded-2xl bg-[#16294F] border border-[#10B981]/60 p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3 ${
                  game.remoteConnected ? 'lg:col-span-5' : 'lg:col-span-4'
                }`}
              >
                <p className="font-display text-xl font-extrabold text-[#F8FAFC]">
                  Joueurs · Rejoindre
                </p>
                {playerInviteUrl && (
                  <QrCodeImage
                    value={playerInviteUrl}
                    size={168}
                    alt="QR code pour rejoindre la partie"
                  />
                )}
                {playerInviteUrl && (
                  <p className="text-xs font-mono text-[#B8C7E0] break-all max-w-xs">
                    {playerInviteUrl.replace(/^https?:\/\//, '')}
                  </p>
                )}
              </div>

              {!game.remoteConnected && (
                <div
                  data-testid="remote-qr-card"
                  className="lg:col-span-3 rounded-2xl bg-[#16294F] border border-[#F5B82E]/60 p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3"
                >
                  <p className="font-display text-lg font-extrabold text-[#F5B82E] inline-flex items-center gap-1.5">
                    <Smartphone className="w-5 h-5" />
                    Télécommande
                  </p>
                  {remotePairingUrl && (
                    <QrCodeImage
                      value={remotePairingUrl}
                      size={148}
                      alt="QR code privé pour appairer la télécommande du présentateur"
                    />
                  )}
                  <p className="text-xs text-[#B8C7E0] leading-snug">
                    Scannez avec votre téléphone pour piloter la partie
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#16294F] border border-[#F8FAFC]/12 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F8FAFC] flex items-center gap-2.5">
                  <Users className="w-6 h-6 text-[#F5B82E]" />
                  Équipes inscrites ({game.teams.length})
                </h2>
                {!game.registrationOpen && (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FB7185]">
                    <Lock className="w-4 h-4" />
                    Inscriptions fermées
                  </span>
                )}
              </div>

              {game.teams.length === 0 ? (
                <p className="py-8 text-center text-lg text-[#B8C7E0]">
                  Scannez le QR code « Joueurs » pour créer votre équipe !
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                  {game.teams.map((team) => (
                    <div
                      key={team.id}
                      className="rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/10 p-3.5 flex flex-col items-center text-center gap-2 anim-pop-in"
                    >
                      <AvatarSvg
                        avatar={team.avatar}
                        clan={team.clan}
                        size={68}
                        showClanBadge
                        label={team.name}
                      />
                      <p className="font-display font-bold text-base text-[#F8FAFC] truncate max-w-full">
                        {team.name}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* === THEME INTRO === */}
        {phase === 'THEME_INTRO' && game.currentTheme && (
          <div className="max-w-3xl mx-auto w-full rounded-2xl bg-[#16294F] p-10 sm:p-14 border border-[#F8FAFC]/16 text-center space-y-5 anim-pop-in">
            <div
              className="w-28 h-28 sm:w-32 sm:h-32 mx-auto rounded-2xl flex items-center justify-center text-[#F8FAFC]"
              style={{ backgroundColor: game.currentTheme.accentColor }}
            >
              <ThemeIcon icon={game.currentTheme.icon} className="w-16 h-16" />
            </div>
            <p className="text-base sm:text-lg font-bold uppercase tracking-[0.16em] text-[#F5B82E]">
              Manche {game.currentThemeIndex + 1} sur {game.settings.selectedThemeIds.length}
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-extrabold text-[#F8FAFC]">
              {game.currentTheme.name}
            </h1>
            <p className="text-lg sm:text-xl text-[#B8C7E0] max-w-xl mx-auto">
              {game.currentTheme.description}
            </p>
          </div>
        )}

        {/* === ACTIVE / CLOSED QUESTION === */}
        {(phase === 'QUESTION_ACTIVE' ||
          phase === 'QUESTION_CLOSED' ||
          phase === 'BATTLE_QUESTION_ACTIVE' ||
          phase === 'BATTLE_QUESTION_CLOSED') &&
          activeQ && (
            <div key={`tv-q-${activeQ.id}`} className="space-y-5 anim-question-enter">
              {activeQ.pointMultiplier === 2 && (
                <div
                  data-testid="double-points-banner"
                  className="rounded-xl bg-[#F5B82E] text-[#0F1E3A] px-6 py-3 flex items-center justify-center gap-3 anim-pop-in"
                >
                  <Zap className="w-7 h-7 fill-current shrink-0" />
                  <span className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wider">
                    Manche Points ×2
                  </span>
                  <Zap className="w-7 h-7 fill-current shrink-0" />
                </div>
              )}
              <div
                className={`rounded-2xl bg-[#F8FAFC] text-[#1C1917] p-7 sm:p-10 space-y-6 ${
                  activeQ.pointMultiplier === 2 ? 'ring-4 ring-[#F5B82E]' : 'border border-[#F8FAFC]/20'
                }`}
              >
                <QuestionTimer
                  endsAt={activeQ.endsAt}
                  durationSeconds={activeQ.durationSeconds}
                  answeredCount={game.answeredTeamIds.length}
                  expectedCount={game.expectedAnswerCount || expectedAnswerersCount}
                  remainingCount={game.remainingAnswerCount}
                  clockOffsetMs={serverOffsetMs}
                  variant="light"
                  paused={game.paused}
                  pausedRemainingMs={game.pausedRemainingMs}
                  playTickSound={
                    soundEnabled &&
                    !game.paused &&
                    (phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE')
                  }
                />

                <div className="flex flex-wrap items-center justify-between gap-3 text-sm sm:text-base font-bold">
                  <span className="text-[#44403C] inline-flex items-center gap-2">
                    {activeQ.isBattle && <Swords className="w-5 h-5 text-[#E1495E]" />}
                    {activeQ.isBattle
                      ? activeQ.isTiebreaker
                        ? 'Battle · Question de départage'
                        : `Battle · Question ${activeQ.questionNumber}/${activeQ.totalQuestions}`
                      : `${activeQ.themeName} · Question ${activeQ.questionNumber}/${activeQ.totalQuestions}`}
                    {' · '}
                    {DIFFICULTY_LABELS[activeQ.difficulty]}
                    {!activeQ.isBattle && ` (${activeQ.basePoints} pts)`}
                  </span>

                  {(phase === 'QUESTION_CLOSED' || phase === 'BATTLE_QUESTION_CLOSED') && (
                    <span className="text-[#B91C1C] font-extrabold">
                      {game.closedReason === 'all_answered'
                        ? 'Tout le monde a répondu'
                        : game.closedReason === 'timeout'
                          ? 'Temps écoulé'
                          : 'Réponses fermées'}
                    </span>
                  )}
                </div>

                <h1 className="font-display text-3xl sm:text-4xl xl:text-5xl font-extrabold leading-tight text-[#1C1917]">
                  {activeQ.prompt}
                </h1>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 qb-answers">
                  {activeQ.choices.map((choice, idx) => {
                    const style = ANSWER_CHOICE_STYLES[idx];
                    return (
                      <div
                        key={idx}
                        data-choice-color={style.colorName.toLowerCase()}
                        className="rounded-xl px-5 py-5 sm:py-6 flex items-center gap-4 border-b-[5px] border-x border-t"
                        style={{
                          backgroundColor: style.bg,
                          color: style.text,
                          borderColor: style.border,
                        }}
                      >
                        <div className="flex flex-col items-center shrink-0 gap-1">
                          <span
                            className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-2xl font-black"
                            style={{ backgroundColor: style.badgeBg, color: style.badgeText }}
                          >
                            {ANSWER_LETTERS[idx]}
                          </span>
                          <span className="text-[11px] font-extrabold uppercase tracking-wider leading-none opacity-95">
                            {style.colorName}
                          </span>
                        </div>
                        <span className="font-display font-bold text-xl sm:text-2xl leading-snug">
                          {choice}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {game.teams.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {game.teams
                    .filter((t) => !activeQ.isBattle || !battle || battle.finalistIds.includes(t.id))
                    .map((team) => {
                      const done = answeredIds.has(team.id);
                      return (
                        <div
                          key={team.id}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-bold transition-colors ${
                            done
                              ? 'bg-[#133852] border-[#10B981] text-[#F8FAFC]'
                              : 'bg-[#16294F] border-[#F8FAFC]/12 text-[#B8C7E0]'
                          }`}
                        >
                          <AvatarSvg avatar={team.avatar} clan={team.clan} size={28} label={team.name} />
                          <span className="max-w-[140px] truncate">{team.name}</span>
                          {done ? (
                            <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-[#F5B82E] shrink-0" />
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

        {/* === QUESTION REVEALED === */}
        {(phase === 'QUESTION_REVEALED' || phase === 'BATTLE_QUESTION_REVEALED') && revealedQ && (
          <div key={`tv-rev-${revealedQ.id}`} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start anim-question-enter">
            <div className={`${phase === 'QUESTION_REVEALED' ? 'lg:col-span-7' : 'lg:col-span-12 max-w-4xl mx-auto w-full'} rounded-2xl bg-[#F8FAFC] text-[#1C1917] p-7 sm:p-9 space-y-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-[#44403C]">
                <span>
                  {revealedQ.isBattle
                    ? revealedQ.isTiebreaker
                      ? 'Battle · Départage'
                      : `Battle · Question ${revealedQ.questionNumber}/${revealedQ.totalQuestions}`
                    : `${revealedQ.themeName} · Question ${revealedQ.questionNumber}/${revealedQ.totalQuestions}`}
                  {' · '}
                  {DIFFICULTY_LABELS[revealedQ.difficulty]}
                </span>
                <div className="flex items-center gap-2">
                  {game.closedReason === 'skipped' && (
                    <span className="rounded-lg bg-[#E7E0D3] text-[#44403C] px-2.5 py-1 text-xs font-extrabold uppercase">
                      Question passée
                    </span>
                  )}
                  {revealedQ.pointMultiplier === 2 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#F5B82E] text-[#0F1E3A] px-2.5 py-1 text-xs font-extrabold uppercase">
                      <Zap className="w-3.5 h-3.5 fill-current" />
                      Points ×2
                    </span>
                  )}
                </div>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl xl:text-4xl font-extrabold leading-tight">
                {revealedQ.prompt}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 qb-answers">
                {revealedQ.choices.map((choice, idx) => {
                  const isCorrect = idx === revealedQ.correctIndex;
                  const style = ANSWER_CHOICE_STYLES[idx];
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl px-4 py-4 flex items-center gap-3 border-2 ${
                        isCorrect
                          ? 'bg-[#DCFCE7] border-[#15803D] text-[#14532D]'
                          : 'bg-[#E2E8F0]/70 border-transparent text-[#64748B] opacity-70'
                      }`}
                    >
                      <span
                        className="w-10 h-10 rounded-lg flex items-center justify-center font-display text-xl font-extrabold shrink-0"
                        style={
                          isCorrect
                            ? { backgroundColor: '#15803D', color: '#F8FAFC' }
                            : { backgroundColor: style.bg, color: style.text, opacity: 0.7 }
                        }
                      >
                        {isCorrect ? <Check className="w-6 h-6" /> : ANSWER_LETTERS[idx]}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider leading-none mb-0.5 opacity-85">
                          {style.colorName}
                        </p>
                        <span className="font-display font-bold text-lg sm:text-xl leading-snug block">
                          {choice}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {fastestCorrect && (
                <div
                  data-testid="tv-fastest-callout"
                  className="rounded-xl bg-[#0F1E3A] text-[#F8FAFC] px-4 py-2.5 flex items-center justify-between gap-3 text-sm font-bold"
                >
                  <span className="text-[#F5B82E]">Plus rapide</span>
                  <span className="truncate">
                    {fastestCorrect.teamName} ·{' '}
                    <span className="font-mono tabular-nums text-[#10B981]">
                      {((fastestCorrect.responseMs ?? 0) / 1000).toFixed(1).replace('.', ',')} s
                    </span>
                  </span>
                </div>
              )}

              <div className="rounded-xl bg-[#EDE8DD] p-4 text-base text-[#292524] leading-relaxed">
                <strong className="text-[#0F1E3A]">À savoir : </strong>
                {revealedQ.explanation}
              </div>
            </div>

            {phase === 'QUESTION_REVEALED' && (
              <div className="lg:col-span-5">
                <AnimatedTopFourLeaderboard
                  teams={orderedTeams}
                  title="Top 4 en direct"
                  reducedMotion={reducedMotion}
                  soundEnabled={soundEnabled}
                />
              </div>
            )}
          </div>
        )}

        {/* === THEME LEADERBOARD === */}
        {phase === 'THEME_LEADERBOARD' && game.currentTheme && (
          <div className="max-w-3xl mx-auto w-full space-y-4 anim-fade-up">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F8FAFC] text-center">
              Classement · {game.currentTheme.name}
            </h1>
            <LeaderboardView teams={game.teams} mode="theme" />
          </div>
        )}

        {/* === PREDICTIONS === */}
        {(phase === 'PREDICTION_OPEN' || phase === 'PREDICTION_LOCKED') && battle && (
          <div className="max-w-3xl mx-auto w-full space-y-5 anim-fade-up">
            <BattleVersusCard battle={battle} teams={game.teams} />
            <div className="rounded-2xl bg-[#16294F] border border-[#F8FAFC]/12 p-5 text-center space-y-1">
              <p className="font-display text-2xl font-extrabold text-[#F5B82E]">
                {phase === 'PREDICTION_OPEN'
                  ? 'Faites vos pronostics sur votre téléphone !'
                  : 'Pronostics verrouillés — place au duel.'}
              </p>
              {eligiblePredictorsCount > 0 && (
                <p className="text-base text-[#B8C7E0] tabular-nums">
                  {battle.predictionCount} / {eligiblePredictorsCount} pronostic
                  {battle.predictionCount > 1 ? 's' : ''} enregistré
                  {battle.predictionCount > 1 ? 's' : ''}
                </p>
              )}
            </div>
          </div>
        )}

        {phase === 'BATTLE_INTRO' && battle && (
          <div className="max-w-3xl mx-auto w-full anim-pop-in">
            <BattleVersusCard battle={battle} teams={game.teams} />
          </div>
        )}

        {phase === 'BATTLE_RESULT' && battle && (
          <div className="max-w-3xl mx-auto w-full anim-pop-in">
            <BattleVersusCard battle={battle} teams={game.teams} showWinner />
          </div>
        )}

        {phase === 'FINAL_LEADERBOARD' && (
          <div className="max-w-3xl mx-auto w-full space-y-6 anim-fade-up">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F8FAFC] text-center">
              Classement général final
            </h1>
            <LeaderboardView teams={game.teams} mode="overall" />
            <SpecialAwardsPanel awards={game.specialAwards} />
          </div>
        )}

        {phase === 'PODIUM' && (
          <div className="max-w-4xl mx-auto w-full space-y-6">
            <PodiumView
              teams={game.teams}
              step={game.podiumStep}
              reducedMotion={reducedMotion}
            />
            {(game.podiumStep === 'FIRST' || game.podiumStep === 'COMPLETE') && (
              <SpecialAwardsPanel awards={game.specialAwards} />
            )}
          </div>
        )}
      </div>

      <footer className="h-2" aria-hidden="true" />
    </main>
  );
};
