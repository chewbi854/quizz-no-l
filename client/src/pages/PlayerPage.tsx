import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Pause,
  Swords,
  Trophy,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ANSWER_CHOICE_STYLES,
  ANSWER_LETTERS,
  DEFAULT_AVATAR,
  DEFAULT_CLAN,
  DIFFICULTY_LABELS,
} from '../../../shared/index.ts';
import type { AvatarConfig, ClanConfig, PublicGameState } from '../../../shared/types.ts';
import { AvatarEditor } from '../components/avatar/AvatarEditor.tsx';
import { AvatarSvg } from '../components/avatar/AvatarSvg.tsx';
import { ThemeIcon } from '../components/common/ThemeIcon.tsx';
import { AnimatedTopFourLeaderboard } from '../components/game/AnimatedTopFourLeaderboard.tsx';
import { BattleVersusCard } from '../components/game/BattleVersusCard.tsx';
import { KahootRankCard } from '../components/game/KahootRankCard.tsx';
import { LeaderboardView } from '../components/game/LeaderboardView.tsx';
import { PodiumView } from '../components/game/PodiumView.tsx';
import { QuestionTimer } from '../components/game/QuestionTimer.tsx';
import { SpecialAwardsPanel } from '../components/game/SpecialAwardsPanel.tsx';
import { emitWithAck, getSocket } from '../services/socket.ts';
import { formatRankFr } from '../utils/rank.ts';
import { playSound } from '../utils/sound.ts';
import { loadPlayerSession, savePlayerSession } from '../utils/storage.ts';

interface PlayerPageProps {
  initialCode?: string;
  soundEnabled: boolean;
  reducedMotion: boolean;
  serverOffsetMs?: number;
  onNavigateHome: () => void;
}

type JoinStep = 'code' | 'identity' | 'avatar';

export const PlayerPage: React.FC<PlayerPageProps> = ({
  initialCode = '',
  soundEnabled,
  reducedMotion,
  serverOffsetMs = 0,
  onNavigateHome,
}) => {
  const [joinStep, setJoinStep] = useState<JoinStep>('code');
  const [roomCode, setRoomCode] = useState(initialCode.toUpperCase().slice(0, 6));
  const [teamName, setTeamName] = useState('');
  const [avatar, setAvatar] = useState<AvatarConfig>({ ...DEFAULT_AVATAR });
  const [clan, setClan] = useState<ClanConfig>({ ...DEFAULT_CLAN });

  const [session, setSession] = useState<{ code: string; teamId: string; teamToken: string } | null>(null);
  const [gameState, setGameState] = useState<PublicGameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [submittingChoice, setSubmittingChoice] = useState<number | null>(null);
  const [selectedPrediction, setSelectedPrediction] = useState<string | null>(null);

  const prevPhaseRef = useRef<string | null>(null);

  const reconcileSession = async (targetSession?: { code: string; teamId: string; teamToken: string }) => {
    const saved = targetSession ?? loadPlayerSession();
    if (!saved) {
      setRestoring(false);
      return;
    }
    if (!targetSession && initialCode && initialCode.toUpperCase() !== saved.code.toUpperCase()) {
      setRestoring(false);
      return;
    }
    const res = await emitWithAck<{ teamId: string; state: PublicGameState }>('team:reconnect', {
      code: saved.code,
      teamToken: saved.teamToken,
    });
    if (res.ok && res.data) {
      setSession(saved);
      setGameState(res.data.state);
      setSubmittingChoice(null);
      setError(null);
      if (res.data.state.battle?.myPredictionTargetId !== undefined) {
        setSelectedPrediction(res.data.state.battle.myPredictionTargetId ?? null);
      }
    } else if (res.code === 'GAME_NOT_FOUND' || res.code === 'UNAUTHORIZED_TEAM') {
      savePlayerSession(null);
      setSession(null);
      setGameState(null);
      setNotice(
        res.code === 'GAME_NOT_FOUND'
          ? 'La partie précédente n’est plus disponible. Vous pouvez en rejoindre une nouvelle.'
          : 'Votre session précédente a expiré ou a été retirée.'
      );
    }
    setRestoring(false);
  };

  useEffect(() => {
    const socket = getSocket();

    const onState = (next: PublicGameState) => {
      setGameState(next);
      setSubmittingChoice(null);
      if (next.battle?.myPredictionTargetId !== undefined) {
        setSelectedPrediction(next.battle.myPredictionTargetId ?? null);
      }
    };

    const onRemoved = (payload: { message?: string }) => {
      savePlayerSession(null);
      setSession(null);
      setGameState(null);
      setJoinStep('code');
      setNotice(payload?.message || 'Votre équipe a été retirée de la partie.');
    };

    const onClosed = (payload: { message?: string }) => {
      savePlayerSession(null);
      setSession(null);
      setGameState(null);
      setJoinStep('code');
      setNotice(payload?.message || 'La partie a été clôturée.');
    };

    const onConnect = () => {
      void reconcileSession();
    };

    const handleWakeOrOnline = () => {
      if (document.visibilityState === 'hidden') return;
      if (!socket.connected) {
        socket.connect();
      } else {
        void reconcileSession();
      }
    };

    socket.on('game:state', onState);
    socket.on('team:removed', onRemoved);
    socket.on('game:closed', onClosed);
    socket.on('connect', onConnect);
    document.addEventListener('visibilitychange', handleWakeOrOnline);
    window.addEventListener('online', handleWakeOrOnline);

    let fallback: number | undefined;
    if (socket.connected) {
      void reconcileSession();
    } else {
      fallback = window.setTimeout(() => setRestoring(false), 2000);
    }

    return () => {
      if (fallback !== undefined) window.clearTimeout(fallback);
      socket.off('game:state', onState);
      socket.off('team:removed', onRemoved);
      socket.off('game:closed', onClosed);
      socket.off('connect', onConnect);
      document.removeEventListener('visibilitychange', handleWakeOrOnline);
      window.removeEventListener('online', handleWakeOrOnline);
    };
  }, [initialCode]);

  useEffect(() => {
    if (!gameState) return;
    const prev = prevPhaseRef.current;
    const curr = gameState.phase;
    if (prev && prev !== curr) {
      if (curr === 'QUESTION_ACTIVE' || curr === 'BATTLE_QUESTION_ACTIVE') {
        playSound(gameState.currentQuestion?.pointMultiplier === 2 ? 'doublePoints' : 'question', soundEnabled);
      } else if (curr === 'QUESTION_REVEALED' || curr === 'BATTLE_QUESTION_REVEALED') {
        if (gameState.myLastResult && !gameState.myLastResult.skipped) {
          playSound(gameState.myLastResult.isCorrect ? 'correct' : 'wrong', soundEnabled);
        }
      } else if (curr === 'BATTLE_INTRO') {
        playSound('battle', soundEnabled);
      } else if (curr === 'BATTLE_RESULT') {
        playSound('win', soundEnabled);
      } else if (curr === 'PODIUM') {
        playSound('podium', soundEnabled);
      }
    }
    prevPhaseRef.current = curr;
  }, [gameState, soundEnabled]);

  const handleCheckCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const cleaned = roomCode.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setError('Entrez un code de partie de 6 caractères.');
      return;
    }
    setBusy(true);
    const res = await emitWithAck<{
      code: string;
      registrationOpen: boolean;
      started: boolean;
      teamCount: number;
    }>('game:checkCode', { code: cleaned });
    setBusy(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Partie introuvable.');
      return;
    }
    if (!res.data.registrationOpen) {
      setError('Les inscriptions sont fermées pour cette partie.');
      return;
    }
    playSound('tap', soundEnabled);
    setRoomCode(res.data.code);
    setJoinStep('identity');
  };

  const handleIdentityNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (teamName.trim().length < 2) {
      setError('Choisissez un nom d’équipe d’au moins 2 caractères.');
      return;
    }
    playSound('tap', soundEnabled);
    setJoinStep('avatar');
  };

  const handleJoinSubmit = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    const res = await emitWithAck<{
      teamId: string;
      teamToken: string;
      state: PublicGameState;
    }>('team:join', {
      code: roomCode.trim().toUpperCase(),
      teamName: teamName.trim(),
      avatar,
      clan,
    });
    setBusy(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Impossible de rejoindre la partie.');
      return;
    }

    const nextSession = {
      code: res.data.state.code,
      teamId: res.data.teamId,
      teamToken: res.data.teamToken,
    };
    savePlayerSession(nextSession);
    setSession(nextSession);
    setGameState(res.data.state);
    playSound('join', soundEnabled);
  };

  const handleToggleReady = async () => {
    if (!session || !gameState || busy) return;
    const me = gameState.teams.find((t) => t.id === session.teamId);
    if (!me) return;
    setBusy(true);
    const res = await emitWithAck('team:setReady', {
      code: session.code,
      teamToken: session.teamToken,
      ready: !me.ready,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Impossible de modifier le statut.');
    } else {
      playSound('tap', soundEnabled);
    }
  };

  const handleSubmitAnswer = async (choiceIndex: number) => {
    if (!session || !gameState?.currentQuestion || busy || gameState.paused) return;
    if (gameState.myAnswerIndex !== null && gameState.myAnswerIndex !== undefined) return;
    setError(null);
    setSubmittingChoice(choiceIndex);
    setBusy(true);
    const res = await emitWithAck('team:submitAnswer', {
      code: session.code,
      teamToken: session.teamToken,
      questionId: gameState.currentQuestion.id,
      selectedIndex: choiceIndex,
    });
    setBusy(false);
    if (!res.ok) {
      setSubmittingChoice(null);
      setError(res.error || 'Réponse refusée par le serveur.');
      if (
        res.code === 'QUESTION_CLOSED' ||
        res.code === 'STALE_QUESTION' ||
        res.code === 'ALREADY_ANSWERED' ||
        res.code === 'GAME_PAUSED' ||
        res.code === 'DISCONNECTED'
      ) {
        void reconcileSession(session);
      }
    } else {
      playSound('tap', soundEnabled);
    }
  };

  const handleSubmitPrediction = async (targetTeamId: string) => {
    if (!session || !gameState?.battle || busy) return;
    setError(null);
    setBusy(true);
    const res = await emitWithAck('team:submitPrediction', {
      code: session.code,
      teamToken: session.teamToken,
      targetTeamId,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Pronostic refusé.');
      if (res.code === 'PREDICTIONS_CLOSED' || res.code === 'DISCONNECTED') {
        void reconcileSession(session);
      }
    } else {
      setSelectedPrediction(targetTeamId);
      playSound('tap', soundEnabled);
    }
  };

  const handleLeaveLocal = () => {
    savePlayerSession(null);
    setSession(null);
    setGameState(null);
    setJoinStep('code');
    setNotice(null);
    setError(null);
  };

  if (restoring) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center space-y-2">
        <p className="font-display text-2xl font-bold text-[#F8FAFC]">Connexion en cours…</p>
        <p className="text-sm text-[#B8C7E0]">Recherche de votre partie active.</p>
      </main>
    );
  }

  // === REGISTRATION FLOW ===
  if (!session || !gameState) {
    return (
      <main className="mx-auto max-w-xl px-4 py-6 sm:py-10 space-y-5">
        <div className="space-y-1 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#F5B82E]">
            Étape {joinStep === 'code' ? '1' : joinStep === 'identity' ? '2' : '3'} sur 3
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F8FAFC]">
            {joinStep === 'code' && 'Rejoindre Quiz Battle'}
            {joinStep === 'identity' && 'Nom de votre équipe'}
            {joinStep === 'avatar' && 'Choisissez votre avatar'}
          </h1>
        </div>

        {notice && (
          <div className="rounded-xl bg-[#16294F] border border-[#F5B82E]/60 p-3.5 text-sm text-[#F8FAFC] flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#F5B82E]" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-[#3A1926] border border-[#E1495E] p-3.5 text-sm text-[#F8FAFC] flex items-start gap-2.5"
          >
            <XCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#FB7185]" />
            <span>{error}</span>
          </div>
        )}

        {joinStep === 'code' && (
          <form onSubmit={handleCheckCode} className="rounded-2xl bg-[#16294F] p-6 border border-[#F8FAFC]/14 space-y-5">
            <div className="space-y-2">
              <label htmlFor="room-code-input" className="block text-sm font-bold text-[#F8FAFC]">
                Code de la partie (6 caractères)
              </label>
              <input
                id="room-code-input"
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={6}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="ABC234"
                className="w-full h-16 px-4 rounded-xl bg-[#0F1E3A] border-2 border-[#F8FAFC]/18 focus:border-[#F5B82E] text-center font-mono text-3xl font-bold tracking-[0.25em] text-[#F8FAFC] placeholder:text-[#F8FAFC]/25 placeholder:tracking-normal outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy || roomCode.length !== 6}
              className="w-full min-h-[56px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition"
            >
              {busy ? 'Vérification…' : 'Continuer'}
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        )}

        {joinStep === 'identity' && (
          <form onSubmit={handleIdentityNext} className="rounded-2xl bg-[#16294F] p-6 border border-[#F8FAFC]/14 space-y-5">
            <div className="space-y-2">
              <label htmlFor="team-name-input" className="block text-sm font-bold text-[#F8FAFC]">
                Nom de votre équipe
              </label>
              <input
                id="team-name-input"
                type="text"
                maxLength={24}
                required
                autoFocus
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Ex : Les Lutins du Nord"
                className="w-full h-14 px-4 rounded-xl bg-[#0F1E3A] border-2 border-[#F8FAFC]/18 focus:border-[#F5B82E] text-[#F8FAFC] text-lg font-semibold placeholder:text-[#F8FAFC]/30 outline-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setJoinStep('code')}
                className="min-h-[52px] px-4 rounded-xl bg-[#1E3563] border border-[#F8FAFC]/12 text-[#F8FAFC] font-bold inline-flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Retour
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[52px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
              >
                Choisir mon avatar
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </form>
        )}

        {joinStep === 'avatar' && (
          <div className="space-y-4 pb-24">
            <AvatarEditor
              avatar={avatar}
              clan={clan}
              onChangeAvatar={setAvatar}
              onChangeClan={setClan}
              teamName={teamName}
            />

            <div className="fixed bottom-0 left-0 right-0 z-20 bg-[#0B1426] border-t border-[#F8FAFC]/12 px-4 py-3">
              <div className="mx-auto max-w-xl flex gap-3">
                <button
                  type="button"
                  onClick={() => setJoinStep('identity')}
                  disabled={busy}
                  className="min-h-[52px] px-4 rounded-xl bg-[#16294F] border border-[#F8FAFC]/12 text-[#F8FAFC] font-bold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Retour
                </button>
                <button
                  type="button"
                  onClick={handleJoinSubmit}
                  disabled={busy}
                  className="flex-1 min-h-[52px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 transition whitespace-nowrap"
                >
                  <Check className="w-5 h-5 shrink-0" />
                  {busy ? 'Inscription…' : 'Valider et rejoindre'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  // === ACTIVE GAME PLAYER VIEW ===
  const me = gameState.teams.find((t) => t.id === session.teamId);
  const phase = gameState.phase;
  const activeQ = gameState.currentQuestion;
  const revealedQ = gameState.revealedQuestion;
  const battle = gameState.battle;
  const isFinalist = Boolean(battle && battle.finalistIds.includes(session.teamId));
  const hasAnswered = gameState.myAnswerIndex !== null && gameState.myAnswerIndex !== undefined;

  return (
    <main className="mx-auto max-w-xl px-3.5 py-3 sm:py-5 space-y-3 pb-8">
      {/* Compact team status bar */}
      {me && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#16294F] px-3 py-2 border border-[#F8FAFC]/12">
          <div className="flex items-center gap-2.5 min-w-0">
            <AvatarSvg avatar={me.avatar} clan={me.clan} size={36} showClanBadge label={me.name} />
            <div className="min-w-0">
              <p className="font-display font-bold text-[#F8FAFC] text-sm truncate leading-tight">
                {me.name}
              </p>
              <p className="text-[11px] text-[#B8C7E0] truncate tabular-nums">
                {formatRankFr(me.rank)} · {gameState.code}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono text-lg font-extrabold text-[#F5B82E] tabular-nums leading-none">
              {me.score}
            </p>
            <p className="text-[10px] font-semibold text-[#B8C7E0] uppercase">pts</p>
          </div>
        </div>
      )}

      {gameState.paused && (
        <div className="rounded-xl bg-[#F5B82E] text-[#0F1E3A] px-3.5 py-2 text-center font-display font-extrabold text-sm flex items-center justify-center gap-2">
          <Pause className="w-4 h-4 fill-current" />
          <span>Jeu en pause</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#3A1926] border border-[#E1495E] p-3 text-xs font-semibold text-[#F8FAFC] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-[#FB7185]" />
          <span>{error}</span>
        </div>
      )}

      {/* LOBBY */}
      {phase === 'LOBBY' && me && (
        <div className="space-y-4 anim-fade-up">
          <div className="rounded-2xl bg-[#16294F] p-5 border border-[#F8FAFC]/14 text-center space-y-4">
            <AvatarSvg avatar={me.avatar} clan={me.clan} size={96} showClanBadge label={me.name} />
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-extrabold text-[#F8FAFC]">Salle d’attente</h1>
              <p className="text-sm text-[#B8C7E0]">En attente du lancement sur la télé.</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleReady}
              className={`w-full min-h-[54px] rounded-xl font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${
                me.ready
                  ? 'bg-[#10B981] text-[#0B1426]'
                  : 'bg-[#F5B82E] text-[#0F1E3A]'
              }`}
            >
              {me.ready ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  Équipe prête
                </>
              ) : (
                'Nous sommes prêts'
              )}
            </button>
          </div>

          <div className="rounded-2xl bg-[#16294F] p-4 border border-[#F8FAFC]/12 space-y-2.5">
            <h2 className="text-sm font-bold text-[#B8C7E0] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#F5B82E]" />
              Équipes inscrites ({gameState.teams.length})
            </h2>
            <ul className="space-y-2">
              {gameState.teams.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#0F1E3A] border border-[#F8FAFC]/8 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarSvg avatar={t.avatar} clan={t.clan} size={34} label={t.name} />
                    <p className="font-semibold text-[#F8FAFC] text-sm truncate">{t.name}</p>
                  </div>
                  <span
                    className={`text-xs font-bold whitespace-nowrap ${
                      t.ready ? 'text-[#10B981]' : 'text-[#F5B82E]'
                    }`}
                  >
                    {t.ready ? 'Prêt' : 'Attente'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* THEME INTRO */}
      {phase === 'THEME_INTRO' && gameState.currentTheme && (
        <div className="rounded-2xl bg-[#16294F] p-8 border border-[#F8FAFC]/14 text-center space-y-4 anim-pop-in">
          <div
            className="w-20 h-20 mx-auto rounded-2xl flex items-center justify-center text-[#F8FAFC]"
            style={{ backgroundColor: gameState.currentTheme.accentColor }}
          >
            <ThemeIcon icon={gameState.currentTheme.icon} className="w-10 h-10" />
          </div>
          <p className="text-sm font-bold text-[#F5B82E]">
            Thème {gameState.currentThemeIndex + 1} sur {gameState.settings.selectedThemeIds.length}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F8FAFC]">
            {gameState.currentTheme.name}
          </h1>
          <p className="text-sm text-[#B8C7E0]">{gameState.currentTheme.description}</p>
          <p className="text-xs text-[#F5B82E] pt-1">Levez les yeux vers l’écran…</p>
        </div>
      )}

      {/* ACTIVE QUESTION — fits cleanly in 390×844 without vertical scroll */}
      {(phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE') && activeQ && (
        <div key={`active-${activeQ.id}`} className="space-y-2.5 anim-question-enter">
          {activeQ.isBattle && !isFinalist ? (
            <div className="rounded-2xl bg-[#16294F] p-6 border border-[#F8FAFC]/14 text-center space-y-4">
              <QuestionTimer
                endsAt={activeQ.endsAt}
                durationSeconds={activeQ.durationSeconds}
                answeredCount={gameState.answeredTeamIds.length}
                expectedCount={gameState.expectedAnswerCount}
                remainingCount={gameState.remainingAnswerCount}
                clockOffsetMs={serverOffsetMs}
                variant="dark"
                paused={gameState.paused}
                pausedRemainingMs={gameState.pausedRemainingMs}
              />
              <Swords className="w-11 h-11 mx-auto text-[#F5B82E]" />
              <h2 className="font-display text-2xl font-extrabold text-[#F8FAFC]">Duel en cours</h2>
              <p className="font-display text-lg font-bold text-[#F8FAFC] bg-[#0F1E3A] border border-[#F8FAFC]/10 rounded-xl p-4">
                {activeQ.prompt}
              </p>
              {selectedPrediction && (
                <p className="text-sm text-[#10B981]">
                  Votre pronostic :{' '}
                  <strong>{gameState.teams.find((t) => t.id === selectedPrediction)?.name}</strong>
                </p>
              )}
            </div>
          ) : (
            <>
              {activeQ.pointMultiplier === 2 && (
                <div className="rounded-xl bg-[#F5B82E] text-[#0F1E3A] px-4 py-1.5 flex items-center justify-center gap-2 font-display font-extrabold text-sm uppercase tracking-wider">
                  <Zap className="w-4 h-4 fill-current shrink-0" />
                  Manche Points ×2
                </div>
              )}
              <div
                className={`rounded-2xl bg-[#F8FAFC] text-[#0F1E3A] p-3.5 sm:p-4 space-y-2 ${
                  activeQ.pointMultiplier === 2 ? 'ring-3 ring-[#F5B82E]' : ''
                }`}
              >
                <QuestionTimer
                  endsAt={activeQ.endsAt}
                  durationSeconds={activeQ.durationSeconds}
                  answeredCount={gameState.answeredTeamIds.length}
                  expectedCount={gameState.expectedAnswerCount}
                  remainingCount={gameState.remainingAnswerCount}
                  clockOffsetMs={serverOffsetMs}
                  variant="light"
                  paused={gameState.paused}
                  pausedRemainingMs={gameState.pausedRemainingMs}
                />
                <div className="space-y-0.5 text-center">
                  <p className="text-xs font-bold text-[#475569]">
                    {activeQ.isBattle
                      ? activeQ.isTiebreaker
                        ? 'Question de départage'
                        : `Battle · Q${activeQ.questionNumber}/${activeQ.totalQuestions}`
                      : `${activeQ.themeName} · Q${activeQ.questionNumber}/${activeQ.totalQuestions}`}
                    {' · '}
                    {DIFFICULTY_LABELS[activeQ.difficulty]}
                    {!activeQ.isBattle && ` (${activeQ.basePoints} pts)`}
                  </p>
                  <p className="font-display text-base sm:text-lg font-extrabold leading-snug">
                    Regardez les propositions sur l’écran !
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3" data-testid="player-color-pad">
                {ANSWER_CHOICE_STYLES.map((style, idx) => {
                  const chosen = gameState.myAnswerIndex === idx || submittingChoice === idx;
                  const locked = hasAnswered;
                  return (
                    <button
                      key={style.letter}
                      type="button"
                      data-choice-color={style.colorName.toLowerCase()}
                      aria-label={`Réponse ${style.colorName} (${style.letter})`}
                      disabled={locked || busy || gameState.paused}
                      onClick={() => handleSubmitAnswer(idx)}
                      style={
                        !locked || chosen
                          ? {
                              backgroundColor: style.bg,
                              color: style.text,
                              borderColor: chosen && locked ? '#F8FAFC' : style.border,
                            }
                          : undefined
                      }
                      className={`relative min-h-[148px] sm:min-h-[168px] w-full flex flex-col items-center justify-center gap-2.5 px-3 py-4 rounded-2xl font-display font-extrabold border-b-[6px] border-x-2 border-t-2 transition-transform duration-150 ${
                        locked
                          ? chosen
                            ? 'ring-3 ring-[#F8FAFC] scale-[1.01]'
                            : 'bg-[#16294F] text-[#B8C7E0]/55 border-[#F8FAFC]/10 opacity-45'
                          : 'hover:brightness-105 active:scale-[0.96] active:translate-y-0.5 disabled:opacity-60'
                      }`}
                    >
                      <span
                        className="w-11 h-11 rounded-xl flex items-center justify-center font-display text-2xl font-black shrink-0"
                        style={
                          !locked || chosen
                            ? { backgroundColor: style.badgeBg, color: style.badgeText }
                            : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#B8C7E0' }
                        }
                      >
                        {style.letter}
                      </span>
                      <span className="text-xl sm:text-2xl tracking-tight leading-none">
                        {style.colorName}
                      </span>
                      {chosen && hasAnswered && (
                        <CheckCircle2
                          className="absolute top-2.5 right-2.5 w-6 h-6 shrink-0"
                          aria-label="Réponse enregistrée"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div className="rounded-xl bg-[#133852] border border-[#10B981] p-3 text-center text-xs sm:text-sm font-semibold text-[#F8FAFC] flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>
                    {typeof gameState.myAnswerIndex === 'number' && ANSWER_CHOICE_STYLES[gameState.myAnswerIndex]
                      ? `${ANSWER_CHOICE_STYLES[gameState.myAnswerIndex].colorName} validé`
                      : 'Validé'}
                    {' — '}
                    {gameState.remainingAnswerCount === 0
                      ? 'tout le monde a répondu'
                      : gameState.remainingAnswerCount === 1
                        ? 'encore 1 équipe'
                        : `encore ${gameState.remainingAnswerCount} équipes`}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* CLOSED */}
      {(phase === 'QUESTION_CLOSED' || phase === 'BATTLE_QUESTION_CLOSED') && (
        <div
          key={`closed-${activeQ?.id || phase}`}
          className="rounded-2xl bg-[#16294F] p-8 border border-[#F8FAFC]/14 text-center space-y-3 anim-pop-in"
        >
          <Clock className="w-11 h-11 mx-auto text-[#F5B82E]" />
          <h2 className="font-display text-2xl font-extrabold text-[#F8FAFC]">
            {gameState.closedReason === 'all_answered'
              ? 'Tout le monde a répondu'
              : gameState.closedReason === 'timeout'
                ? 'Temps écoulé'
                : 'Réponses clôturées'}
          </h2>
          <p className="text-sm text-[#B8C7E0]">
            Regardez l’écran principal pour la révélation !
          </p>
        </div>
      )}

      {/* REVEALED */}
      {(phase === 'QUESTION_REVEALED' || phase === 'BATTLE_QUESTION_REVEALED') && revealedQ && (
        <div key={`reveal-${revealedQ.id}`} className="space-y-4 anim-question-enter">
          {me && (
            <KahootRankCard
              me={me}
              teams={gameState.teams}
              result={!revealedQ.isBattle || isFinalist ? gameState.myLastResult ?? null : null}
              isBattle={revealedQ.isBattle}
              closedReason={gameState.closedReason}
            />
          )}

          <div className="rounded-2xl bg-[#F8FAFC] text-[#0F1E3A] p-4 sm:p-5 space-y-2.5">
            <p className="text-xs font-bold inline-flex items-center gap-2 text-[#15803D]">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: ANSWER_CHOICE_STYLES[revealedQ.correctIndex]?.bg }}
                aria-hidden="true"
              />
              Bonne réponse : {ANSWER_CHOICE_STYLES[revealedQ.correctIndex]?.colorName} ({ANSWER_LETTERS[revealedQ.correctIndex]})
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold">
              {revealedQ.choices[revealedQ.correctIndex]}
            </p>
            <p className="text-sm text-[#44403C] leading-relaxed">{revealedQ.explanation}</p>
            <p className="pt-2 border-t border-[#1C1917]/10 text-xs font-bold text-[#0F1E3A]">
              Levez la tête et discutez-en à table !
            </p>
          </div>

          {!revealedQ.isBattle && (
            <AnimatedTopFourLeaderboard
              key={`top4-${revealedQ.id}`}
              teams={gameState.teams}
              highlightTeamId={session.teamId}
              reducedMotion={reducedMotion}
              title="Top 4 après cette question"
            />
          )}
        </div>
      )}

      {phase === 'THEME_LEADERBOARD' && (
        <div className="space-y-4 anim-fade-up">
          <LeaderboardView
            teams={gameState.teams}
            mode="theme"
            highlightTeamId={session.teamId}
            title={`Classement · ${gameState.currentTheme?.name ?? 'Thème'}`}
          />
        </div>
      )}

      {(phase === 'PREDICTION_OPEN' || phase === 'PREDICTION_LOCKED') && battle && (
        <div className="space-y-4 anim-fade-up">
          <BattleVersusCard battle={battle} teams={gameState.teams} />

          {isFinalist ? (
            <div className="rounded-2xl bg-[#16294F] border border-[#F5B82E]/60 p-5 text-center space-y-2">
              <Swords className="w-10 h-10 mx-auto text-[#F5B82E]" />
              <h3 className="font-display text-xl font-extrabold text-[#F8FAFC]">Vous êtes en Battle !</h3>
              <p className="text-sm text-[#B8C7E0]">
                Les autres équipes font leur pronostic. Préparez-vous pour le duel !
              </p>
            </div>
          ) : phase === 'PREDICTION_LOCKED' ? (
            <div className="rounded-2xl bg-[#16294F] border border-[#F8FAFC]/14 p-5 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 mx-auto text-[#10B981]" />
              <h3 className="font-display text-xl font-bold text-[#F8FAFC]">Pronostics verrouillés</h3>
              <p className="text-sm text-[#B8C7E0]">
                {selectedPrediction
                  ? `Votre choix : ${gameState.teams.find((t) => t.id === selectedPrediction)?.name}`
                  : 'Aucun pronostic enregistré.'}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#16294F] border border-[#F8FAFC]/14 p-5 space-y-4">
              <div className="text-center space-y-1">
                <h3 className="font-display text-xl font-extrabold text-[#F8FAFC]">Qui va gagner la Battle ?</h3>
                <p className="text-xs text-[#B8C7E0]">
                  Pronostic : <strong className="text-[#10B981]">+{battle.predictionBonusPoints} pts</strong> si vous avez raison.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {battle.finalistIds.map((fid) => {
                  const target = gameState.teams.find((t) => t.id === fid);
                  if (!target) return null;
                  const active = selectedPrediction === fid;
                  return (
                    <button
                      key={fid}
                      type="button"
                      disabled={busy}
                      onClick={() => handleSubmitPrediction(fid)}
                      className={`min-h-[120px] flex flex-col items-center justify-center gap-2 p-3 rounded-xl border-2 transition active:scale-[0.98] ${
                        active
                          ? 'bg-[#133852] border-[#10B981]'
                          : 'bg-[#0F1E3A] border-[#F8FAFC]/14 hover:border-[#F8FAFC]/35'
                      }`}
                    >
                      <AvatarSvg avatar={target.avatar} clan={target.clan} size={56} showClanBadge label={target.name} />
                      <span className="font-display font-bold text-sm text-[#F8FAFC] leading-tight text-center">
                        {target.name}
                      </span>
                      {active && <span className="text-[11px] font-bold text-[#10B981]">Choisi</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {phase === 'BATTLE_INTRO' && battle && (
        <div className="space-y-4 anim-pop-in">
          <BattleVersusCard battle={battle} teams={gameState.teams} />
          <p className="text-center text-sm text-[#F5B82E] font-semibold">
            {isFinalist
              ? 'Concentration maximale : la première question arrive.'
              : 'Encouragez les finalistes !'}
          </p>
        </div>
      )}

      {phase === 'BATTLE_RESULT' && battle && (
        <div className="space-y-4 anim-pop-in">
          <BattleVersusCard battle={battle} teams={gameState.teams} showWinner />
        </div>
      )}

      {phase === 'FINAL_LEADERBOARD' && (
        <div className="space-y-5 anim-fade-up">
          <LeaderboardView
            teams={gameState.teams}
            mode="overall"
            highlightTeamId={session.teamId}
            title="Classement général"
          />
          <SpecialAwardsPanel awards={gameState.specialAwards} compact />
        </div>
      )}

      {phase === 'PODIUM' && (
        <div className="space-y-5 anim-fade-up">
          <PodiumView teams={gameState.teams} step={gameState.podiumStep} reducedMotion={reducedMotion} />
          {(gameState.podiumStep === 'FIRST' || gameState.podiumStep === 'COMPLETE') && (
            <SpecialAwardsPanel awards={gameState.specialAwards} compact />
          )}
          {gameState.podiumStep === 'COMPLETE' && (
            <button
              type="button"
              onClick={() => {
                handleLeaveLocal();
                onNavigateHome();
              }}
              className="w-full min-h-[52px] rounded-xl bg-[#16294F] border border-[#F8FAFC]/18 text-[#F8FAFC] font-bold hover:bg-[#1E3563] transition inline-flex items-center justify-center gap-2"
            >
              <Crown className="w-4 h-4 text-[#F5B82E]" />
              Retour à l’accueil
            </button>
          )}
        </div>
      )}

      {me &&
        phase !== 'LOBBY' &&
        phase !== 'QUESTION_ACTIVE' &&
        phase !== 'BATTLE_QUESTION_ACTIVE' &&
        phase !== 'QUESTION_REVEALED' &&
        phase !== 'THEME_LEADERBOARD' &&
        phase !== 'FINAL_LEADERBOARD' &&
        phase !== 'PODIUM' && (
          <div className="text-center text-xs text-[#B8C7E0] pt-2 inline-flex w-full items-center justify-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[#F5B82E]" />
            <span>
              Classement général : {formatRankFr(me.rank)} sur {gameState.teams.length}
            </span>
          </div>
        )}
    </main>
  );
};
