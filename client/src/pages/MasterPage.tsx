import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Smartphone,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { ANSWER_LETTERS, DIFFICULTY_LABELS } from '../../../shared/index.ts';
import type { PublicGameState } from '../../../shared/types.ts';
import { AvatarSvg } from '../components/avatar/AvatarSvg.tsx';
import { QrCodeImage } from '../components/common/QrCodeImage.tsx';
import { ThemeIcon } from '../components/common/ThemeIcon.tsx';
import { AnimatedTopFourLeaderboard } from '../components/game/AnimatedTopFourLeaderboard.tsx';
import { BattleVersusCard } from '../components/game/BattleVersusCard.tsx';
import { LeaderboardView } from '../components/game/LeaderboardView.tsx';
import { PodiumView } from '../components/game/PodiumView.tsx';
import { QuestionTimer } from '../components/game/QuestionTimer.tsx';
import type { ConnectionState } from '../hooks/useSocketConnection.ts';
import { emitWithAck, getSocket, SERVER_URL } from '../services/socket.ts';
import { playSound } from '../utils/sound.ts';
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

const CHOICE_COLORS = [
  'bg-[#3B82F6] text-white',
  'bg-[#F59E0B] text-[#23194A]',
  'bg-[#EC4899] text-white',
  'bg-[#10B981] text-[#112A24]',
];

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

  const creatingRef = useRef(false);
  const closedRef = useRef(false);
  const lastPhaseRef = useRef<string>('');
  const lastQuestionIdRef = useRef<string>('');

  useEffect(() => {
    const socket = getSocket();
    let cancelled = false;

    const createNewRoom = async () => {
      if (creatingRef.current || closedRef.current) return;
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
        if (res.code === 'DISCONNECTED') {
          const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
          const isNetlifySelf =
            currentOrigin.includes('.netlify.app') &&
            SERVER_URL.replace(/\/+$/, '') === currentOrigin.replace(/\/+$/, '');
          if (isNetlifySelf) {
            setError(
              'Aucun serveur multijoueur n’est configuré sur Netlify : vérifiez la variable VITE_SERVER_URL.'
            );
          } else {
            setError(
              `Serveur multijoueur injoignable (${SERVER_URL}). Patientez quelques secondes pendant son réveil puis rechargez la page.`
            );
          }
        } else {
          setError(res.error || 'Impossible de créer la partie.');
        }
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
      if (closedRef.current) return;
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
      if (!closedRef.current) {
        connectOrCreate();
      }
    };

    socket.on('game:displayState', onDisplayState);
    socket.on('game:closed', onClosed);
    socket.on('connect', onConnect);

    if (socket.connected) {
      connectOrCreate();
    } else {
      const fallback = window.setTimeout(() => {
        if (!cancelled && !socket.connected) {
          connectOrCreate();
        }
      }, 2200);
      return () => {
        cancelled = true;
        window.clearTimeout(fallback);
        socket.off('game:displayState', onDisplayState);
        socket.off('game:closed', onClosed);
        socket.off('connect', onConnect);
      };
    }

    return () => {
      cancelled = true;
      socket.off('game:displayState', onDisplayState);
      socket.off('game:closed', onClosed);
      socket.off('connect', onConnect);
    };
  }, [autoCreate]);

  // Subtle game-show audio cues when phases advance from the remote
  useEffect(() => {
    if (!game) return;
    const prevPhase = lastPhaseRef.current;
    const currPhase = game.phase;
    const currQId = game.currentQuestion?.id || '';

    if (prevPhase && prevPhase !== currPhase) {
      if (currPhase === 'QUESTION_ACTIVE' || currPhase === 'BATTLE_QUESTION_ACTIVE') {
        playSound('question', soundEnabled);
      } else if (currPhase === 'BATTLE_INTRO' || currPhase === 'PREDICTION_OPEN') {
        playSound('battle', soundEnabled);
      } else if (currPhase === 'BATTLE_RESULT') {
        playSound('win', soundEnabled);
      } else if (currPhase === 'PODIUM') {
        playSound('podium', soundEnabled);
      } else if (currPhase === 'QUESTION_REVEALED' || currPhase === 'BATTLE_QUESTION_REVEALED') {
        playSound('tap', soundEnabled);
      }
    } else if (currQId && currQId !== lastQuestionIdRef.current && (currPhase === 'QUESTION_ACTIVE' || currPhase === 'BATTLE_QUESTION_ACTIVE')) {
      playSound('question', soundEnabled);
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

  // === LOADING STATE (zero buttons) ===
  if (initializing) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#FFB547] text-[#23194A] flex items-center justify-center shadow-xl">
          <Sparkles className="w-8 h-8" />
        </div>
        <h1 className="font-display text-4xl font-extrabold text-white">Quiz Battle</h1>
        <p className="text-lg text-[#C5BEDF]">Préparation de l’écran du salon...</p>
      </main>
    );
  }

  // === CLOSED STATE (zero buttons) ===
  if (closedMessage) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-[#251B4D] border border-white/15 flex items-center justify-center">
          <Sparkles className="w-8 h-8 text-[#FFB547]" />
        </div>
        <h1 className="font-display text-4xl font-extrabold text-white">Quiz Battle</h1>
        <p className="text-lg text-[#C5BEDF] max-w-md">{closedMessage}</p>
      </main>
    );
  }

  // === ERROR STATE (zero buttons) ===
  if (!session || !game) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12 text-center space-y-5">
        <div className="max-w-lg rounded-3xl bg-[#F16B73]/20 border border-[#F16B73]/50 p-6 text-white space-y-3">
          <div className="flex items-center justify-center gap-2 text-[#FFD2D5] font-display text-xl font-bold">
            <AlertCircle className="w-6 h-6 text-[#F16B73]" />
            <span>Impossible d’ouvrir la partie</span>
          </div>
          <p className="text-sm text-[#FFE4E6]">{error || 'Connexion au serveur interrompue.'}</p>
          <p className="text-xs text-[#C5BEDF]">Rechargez la page dans quelques secondes pour réessayer.</p>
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

  return (
    <main className="min-h-screen w-full px-6 sm:px-10 py-5 sm:py-6 flex flex-col justify-between gap-5 max-w-[1440px] mx-auto">
      {/* Minimal non-interactive TV header (NO buttons) */}
      <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFB547] text-[#23194A] flex items-center justify-center shadow-md shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Quiz Battle
            </p>
            {game.currentTheme && phase !== 'LOBBY' && phase !== 'PODIUM' && (
              <p className="text-xs sm:text-sm font-semibold text-[#24C8B5]">
                Thème {game.currentThemeIndex + 1}/{game.settings.selectedThemeIds.length} ·{' '}
                {game.currentTheme.name}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-5">
          {phase !== 'LOBBY' && (
            <div className="text-right">
              <p className="text-[11px] font-semibold text-[#C5BEDF] uppercase tracking-wider">
                Code
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.18em] text-[#FFB547] tabular-nums leading-none">
                {game.code}
              </p>
            </div>
          )}
          <div className="hidden sm:flex items-center gap-2 text-sm font-semibold text-[#C5BEDF]">
            <Users className="w-4 h-4 text-[#24C8B5]" />
            <span className="tabular-nums text-white">{game.teams.length}</span>
            <span>équipe{game.teams.length > 1 ? 's' : ''}</span>
          </div>
        </div>
      </header>

      {connectionStatus === 'disconnected' && (
        <div role="alert" className="rounded-2xl bg-[#F16B73]/20 border border-[#F16B73]/50 px-5 py-3 text-sm font-semibold text-[#FFE4E6] text-center">
          Connexion au serveur perdue — reconnexion automatique en cours...
        </div>
      )}

      {/* Main TV stage */}
      <div className="flex-1 flex flex-col justify-center">
        {/* === LOBBY === */}
        {phase === 'LOBBY' && (
          <div className="space-y-6 anim-fade-up">
            {/* Top row: Giant room code + Players QR + Private Remote QR (hides once connected) */}
            <div
              className={`grid grid-cols-1 gap-5 items-stretch ${
                game.remoteConnected ? 'lg:grid-cols-12' : 'lg:grid-cols-12'
              }`}
            >
              {/* Room code panel */}
              <div
                className={`rounded-3xl bg-[#251B4D] border border-white/10 p-6 sm:p-8 flex flex-col justify-center items-center text-center space-y-3 ${
                  game.remoteConnected ? 'lg:col-span-7' : 'lg:col-span-5'
                }`}
              >
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#24C8B5]">
                  Code de la partie
                </p>
                <p
                  data-testid="tv-room-code"
                  className="font-mono text-5xl sm:text-6xl xl:text-7xl font-extrabold tracking-[0.2em] text-[#FFB547] tabular-nums"
                >
                  {game.code}
                </p>
                <p className="text-sm sm:text-base text-[#C5BEDF]">
                  Auto : <strong className="text-white">{game.settings.questionsPerTheme} questions</strong> par thème
                </p>
                {game.remoteConnected && (
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#D6FCF7] pt-2">
                    <CheckCircle2 className="w-4 h-4 text-[#24C8B5]" />
                    Télécommande connectée
                  </p>
                )}
              </div>

              {/* Players QR code */}
              <div
                className={`rounded-3xl bg-[#251B4D] border border-[#24C8B5]/40 p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3 ${
                  game.remoteConnected ? 'lg:col-span-5' : 'lg:col-span-4'
                }`}
              >
                <p className="font-display text-xl font-extrabold text-white">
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
                  <p className="text-xs font-mono text-[#C5BEDF] break-all max-w-xs">
                    {playerInviteUrl.replace(/^https?:\/\//, '')}
                  </p>
                )}
              </div>

              {/* Remote pairing QR code — hidden automatically once the phone connects */}
              {!game.remoteConnected && (
                <div
                  data-testid="remote-qr-card"
                  className="lg:col-span-3 rounded-3xl bg-[#1E1542] border border-[#FFB547]/50 p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3"
                >
                  <p className="font-display text-lg font-extrabold text-[#FFB547] inline-flex items-center gap-1.5">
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
                  <p className="text-xs text-[#FFE2B2] leading-snug">
                    Scannez avec votre téléphone pour piloter la partie
                  </p>
                </div>
              )}
            </div>

            {/* Live teams grid */}
            <div className="rounded-3xl bg-[#251B4D]/90 border border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
                  <Users className="w-6 h-6 text-[#24C8B5]" />
                  Équipes inscrites ({game.teams.length})
                </h2>
                {!game.registrationOpen && (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F16B73]">
                    <Lock className="w-4 h-4" />
                    Inscriptions fermées
                  </span>
                )}
              </div>

              {game.teams.length === 0 ? (
                <p className="py-8 text-center text-lg text-[#C5BEDF]">
                  Scannez le QR code « Joueurs » pour créer votre équipe !
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                  {game.teams.map((team) => (
                    <div
                      key={team.id}
                      className="rounded-2xl bg-[#1A1238] border border-white/10 p-3.5 flex flex-col items-center text-center gap-2 anim-pop-in"
                    >
                      <AvatarSvg
                        avatar={team.avatar}
                        clan={team.clan}
                        size={68}
                        showClanBadge
                        label={team.name}
                      />
                      <p className="font-display font-bold text-base text-white truncate max-w-full">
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
          <div className="max-w-3xl mx-auto w-full rounded-3xl bg-[#251B4D] p-10 sm:p-14 border border-white/15 text-center space-y-5 shadow-2xl anim-pop-in">
            <div
              className="w-28 h-28 sm:w-32 sm:h-32 mx-auto rounded-3xl flex items-center justify-center text-white shadow-xl"
              style={{ backgroundColor: game.currentTheme.accentColor }}
            >
              <ThemeIcon icon={game.currentTheme.icon} className="w-16 h-16" />
            </div>
            <p className="text-base sm:text-lg font-bold uppercase tracking-[0.16em] text-[#24C8B5]">
              Manche {game.currentThemeIndex + 1} sur {game.settings.selectedThemeIds.length}
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-extrabold text-white">
              {game.currentTheme.name}
            </h1>
            <p className="text-lg sm:text-xl text-[#C5BEDF] max-w-xl mx-auto">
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
              <div className="rounded-3xl bg-white text-[#23194A] p-7 sm:p-10 shadow-2xl space-y-6">
                <QuestionTimer
                  endsAt={activeQ.endsAt}
                  durationSeconds={activeQ.durationSeconds}
                  answeredCount={game.answeredTeamIds.length}
                  expectedCount={game.expectedAnswerCount || expectedAnswerersCount}
                  remainingCount={game.remainingAnswerCount}
                  clockOffsetMs={serverOffsetMs}
                  variant="light"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 text-sm sm:text-base font-bold">
                  <span className="text-[#6C4BEF] inline-flex items-center gap-2">
                    {activeQ.isBattle && <Swords className="w-5 h-5 text-[#F16B73]" />}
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
                    <span className="text-[#F16B73] font-extrabold">
                      {game.closedReason === 'all_answered'
                        ? 'Tout le monde a répondu !'
                        : game.closedReason === 'timeout'
                          ? 'Temps écoulé !'
                          : 'Réponses fermées'}
                    </span>
                  )}
                </div>

                <h1 className="font-display text-3xl sm:text-4xl xl:text-5xl font-extrabold leading-tight text-[#23194A]">
                  {activeQ.prompt}
                </h1>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  {activeQ.choices.map((choice, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl px-5 py-5 sm:py-6 flex items-center gap-4 shadow-md ${CHOICE_COLORS[idx]}`}
                    >
                      <span className="w-11 h-11 rounded-xl bg-black/15 flex items-center justify-center font-display text-2xl font-extrabold shrink-0">
                        {ANSWER_LETTERS[idx]}
                      </span>
                      <span className="font-display font-bold text-xl sm:text-2xl leading-snug">
                        {choice}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live answer status strip (names only, zero choices leaked) */}
              {game.teams.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {game.teams
                    .filter((t) => !activeQ.isBattle || !battle || battle.finalistIds.includes(t.id))
                    .map((team) => {
                      const done = answeredIds.has(team.id);
                      return (
                        <div
                          key={team.id}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-sm font-bold transition-all ${
                            done
                              ? 'bg-[#24C8B5]/20 border-[#24C8B5] text-[#D6FCF7]'
                              : 'bg-[#251B4D] border-white/10 text-[#C5BEDF]'
                          }`}
                        >
                          <AvatarSvg avatar={team.avatar} clan={team.clan} size={28} label={team.name} />
                          <span className="max-w-[140px] truncate">{team.name}</span>
                          {done ? (
                            <Check className="w-4 h-4 text-[#24C8B5] shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-[#FFB547] shrink-0 opacity-80" />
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
            <div className={`${phase === 'QUESTION_REVEALED' ? 'lg:col-span-7' : 'lg:col-span-12 max-w-4xl mx-auto w-full'} rounded-3xl bg-white text-[#23194A] p-7 sm:p-9 shadow-2xl space-y-5`}>
              <p className="text-sm font-bold text-[#6C4BEF]">
                {revealedQ.isBattle
                  ? revealedQ.isTiebreaker
                    ? 'Battle · Départage'
                    : `Battle · Question ${revealedQ.questionNumber}/${revealedQ.totalQuestions}`
                  : `${revealedQ.themeName} · Question ${revealedQ.questionNumber}/${revealedQ.totalQuestions}`}
                {' · '}
                {DIFFICULTY_LABELS[revealedQ.difficulty]}
              </p>

              <h1 className="font-display text-2xl sm:text-3xl xl:text-4xl font-extrabold leading-tight">
                {revealedQ.prompt}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {revealedQ.choices.map((choice, idx) => {
                  const isCorrect = idx === revealedQ.correctIndex;
                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl px-4 py-4 flex items-center gap-3 border-2 transition ${
                        isCorrect
                          ? 'bg-[#24C8B5]/20 border-[#12998A] text-[#0F3F3A] shadow-md'
                          : 'bg-[#F3F1FA] border-transparent text-[#6A6288] opacity-65'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-display text-xl font-extrabold shrink-0 ${
                          isCorrect ? 'bg-[#24C8B5] text-[#1A1238]' : 'bg-black/10 text-[#6A6288]'
                        }`}
                      >
                        {isCorrect ? <Check className="w-6 h-6" /> : ANSWER_LETTERS[idx]}
                      </span>
                      <span className="font-display font-bold text-lg sm:text-xl leading-snug">
                        {choice}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[#F4F1FC] p-4 sm:p-5 text-base text-[#30245E] leading-relaxed">
                <strong className="text-[#6C4BEF]">À savoir : </strong>
                {revealedQ.explanation}
              </div>
            </div>

            {phase === 'QUESTION_REVEALED' && (
              <div className="lg:col-span-5">
                <AnimatedTopFourLeaderboard
                  teams={orderedTeams}
                  title="Top 4 en direct"
                  reducedMotion={reducedMotion}
                />
              </div>
            )}
          </div>
        )}

        {/* === THEME LEADERBOARD === */}
        {phase === 'THEME_LEADERBOARD' && game.currentTheme && (
          <div className="max-w-3xl mx-auto w-full space-y-4 anim-fade-up">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white text-center">
              Classement · {game.currentTheme.name}
            </h1>
            <LeaderboardView teams={game.teams} mode="theme" />
          </div>
        )}

        {/* === PREDICTIONS === */}
        {(phase === 'PREDICTION_OPEN' || phase === 'PREDICTION_LOCKED') && battle && (
          <div className="max-w-3xl mx-auto w-full space-y-5 anim-fade-up">
            <BattleVersusCard battle={battle} teams={game.teams} />
            <div className="rounded-2xl bg-[#251B4D] border border-white/10 p-5 text-center space-y-1">
              <p className="font-display text-2xl font-extrabold text-[#FFB547]">
                {phase === 'PREDICTION_OPEN'
                  ? 'Faites vos pronostics sur votre téléphone !'
                  : 'Pronostics verrouillés ! Place au duel.'}
              </p>
              {eligiblePredictorsCount > 0 && (
                <p className="text-base text-[#C5BEDF] tabular-nums">
                  {battle.predictionCount} / {eligiblePredictorsCount} pronostic
                  {battle.predictionCount > 1 ? 's' : ''} enregistré
                  {battle.predictionCount > 1 ? 's' : ''}
                </p>
              )}
            </div>
          </div>
        )}

        {/* === BATTLE INTRO === */}
        {phase === 'BATTLE_INTRO' && battle && (
          <div className="max-w-3xl mx-auto w-full anim-pop-in">
            <BattleVersusCard battle={battle} teams={game.teams} />
          </div>
        )}

        {/* === BATTLE RESULT === */}
        {phase === 'BATTLE_RESULT' && battle && (
          <div className="max-w-3xl mx-auto w-full anim-pop-in">
            <BattleVersusCard battle={battle} teams={game.teams} showWinner />
          </div>
        )}

        {/* === FINAL LEADERBOARD === */}
        {phase === 'FINAL_LEADERBOARD' && (
          <div className="max-w-3xl mx-auto w-full space-y-4 anim-fade-up">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white text-center">
              Classement général final
            </h1>
            <LeaderboardView teams={game.teams} mode="overall" />
          </div>
        )}

        {/* === PODIUM === */}
        {phase === 'PODIUM' && (
          <div className="max-w-4xl mx-auto w-full">
            <PodiumView
              teams={game.teams}
              step={game.podiumStep}
              reducedMotion={reducedMotion}
            />
          </div>
        )}
      </div>

      <footer className="h-2" aria-hidden="true" />
    </main>
  );
};
