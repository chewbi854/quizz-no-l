import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Swords,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import {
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
  const [member1, setMember1] = useState('');
  const [member2, setMember2] = useState('');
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

  // Restore saved session on mount & reconnect on socket reconnect
  useEffect(() => {
    const socket = getSocket();

    const attemptRestore = async () => {
      const saved = loadPlayerSession();
      if (!saved) {
        setRestoring(false);
        return;
      }
      // If URL explicitly specifies a different code, let user join the new game
      if (initialCode && initialCode.toUpperCase() !== saved.code.toUpperCase()) {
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
        setError(null);
      } else if (res.code === 'GAME_NOT_FOUND' || res.code === 'UNAUTHORIZED_TEAM') {
        savePlayerSession(null);
        setSession(null);
        setGameState(null);
        setNotice(
          res.code === 'GAME_NOT_FOUND'
            ? 'La partie précédente n’est plus disponible sur le serveur. Vous pouvez en rejoindre une nouvelle.'
            : 'Votre session précédente a expiré ou a été retirée par le maître de jeu.'
        );
      }
      setRestoring(false);
    };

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
      setNotice(payload?.message || 'La partie a été clôturée par le maître de jeu.');
    };

    const onConnect = () => {
      attemptRestore();
    };

    socket.on('game:state', onState);
    socket.on('team:removed', onRemoved);
    socket.on('game:closed', onClosed);
    socket.on('connect', onConnect);

    if (socket.connected) {
      attemptRestore();
    } else {
      const fallback = window.setTimeout(() => setRestoring(false), 1800);
      return () => {
        window.clearTimeout(fallback);
        socket.off('game:state', onState);
        socket.off('team:removed', onRemoved);
        socket.off('game:closed', onClosed);
        socket.off('connect', onConnect);
      };
    }

    return () => {
      socket.off('game:state', onState);
      socket.off('team:removed', onRemoved);
      socket.off('game:closed', onClosed);
      socket.off('connect', onConnect);
    };
  }, [initialCode]);

  // Trigger subtle audio feedback on phase transitions
  useEffect(() => {
    if (!gameState) return;
    const prev = prevPhaseRef.current;
    const curr = gameState.phase;
    if (prev && prev !== curr) {
      if (curr === 'QUESTION_ACTIVE' || curr === 'BATTLE_QUESTION_ACTIVE') {
        playSound('question', soundEnabled);
      } else if (curr === 'QUESTION_REVEALED' || curr === 'BATTLE_QUESTION_REVEALED') {
        if (gameState.myLastResult) {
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
    if (!res.data.registrationOpen || res.data.started) {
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
    if (member1.trim().length < 1) {
      setError('Indiquez le prénom du premier membre.');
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
      member1: member1.trim(),
      member2: member2.trim(),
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
    if (!session || !gameState?.currentQuestion || busy) return;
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
      <main className="mx-auto max-w-lg px-4 py-16 text-center space-y-3">
        <p className="font-display text-2xl font-bold text-white">Connexion en cours...</p>
        <p className="text-sm text-[#C5BEDF]">Recherche de votre partie active sur le serveur.</p>
      </main>
    );
  }

  // === REGISTRATION FLOW ===
  if (!session || !gameState) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-6 sm:py-10 space-y-6">
        <div className="space-y-1 text-center">
          <p className="text-xs font-semibold text-[#24C8B5]">
            Inscription équipe · Étape {joinStep === 'code' ? '1' : joinStep === 'identity' ? '2' : '3'} sur 3
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            {joinStep === 'code' && 'Rejoindre Quiz Battle'}
            {joinStep === 'identity' && 'Votre équipe'}
            {joinStep === 'avatar' && 'Personnalisez votre avatar'}
          </h1>
        </div>

        {notice && (
          <div className="rounded-2xl bg-[#FFB547]/15 border border-[#FFB547]/40 p-4 text-sm text-[#FFE2B2] flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#FFB547]" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-[#F16B73]/20 border border-[#F16B73]/50 p-4 text-sm text-white flex items-start gap-3"
          >
            <XCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#F16B73]" />
            <span>{error}</span>
          </div>
        )}

        {joinStep === 'code' && (
          <form onSubmit={handleCheckCode} className="rounded-3xl bg-[#251B4D] p-6 sm:p-8 border border-white/10 space-y-6">
            <div className="space-y-2">
              <label htmlFor="room-code-input" className="block text-sm font-bold text-white">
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
                placeholder="Ex : ABC234"
                className="w-full h-16 px-4 rounded-2xl bg-[#1A1238] border-2 border-white/15 focus:border-[#24C8B5] text-center font-mono text-3xl font-bold tracking-[0.25em] text-white placeholder:text-white/25 placeholder:tracking-normal outline-none"
              />
              <p className="text-xs text-[#C5BEDF] text-center">
                Demandez le code affiché sur l’écran du maître de jeu.
              </p>
            </div>

            <button
              type="submit"
              disabled={busy || roomCode.length !== 6}
              className="w-full min-h-[56px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition"
            >
              {busy ? 'Vérification...' : 'Continuer'}
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        )}

        {joinStep === 'identity' && (
          <form onSubmit={handleIdentityNext} className="rounded-3xl bg-[#251B4D] p-6 sm:p-8 border border-white/10 space-y-5">
            <div className="space-y-2">
              <label htmlFor="team-name-input" className="block text-sm font-bold text-white">
                Nom de votre équipe ou clan
              </label>
              <input
                id="team-name-input"
                type="text"
                maxLength={24}
                required
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Ex : Les Lutins du Nord"
                className="w-full h-14 px-4 rounded-2xl bg-[#1A1238] border-2 border-white/15 focus:border-[#24C8B5] text-white text-lg font-semibold placeholder:text-white/30 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="member1-input" className="block text-sm font-bold text-white">
                  Prénom joueur 1
                </label>
                <input
                  id="member1-input"
                  type="text"
                  maxLength={20}
                  required
                  value={member1}
                  onChange={(e) => setMember1(e.target.value)}
                  placeholder="Ex : Camille"
                  className="w-full h-14 px-4 rounded-2xl bg-[#1A1238] border-2 border-white/15 focus:border-[#24C8B5] text-white text-base placeholder:text-white/30 outline-none"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="member2-input" className="block text-sm font-bold text-[#C5BEDF]">
                  Prénom joueur 2 (optionnel)
                </label>
                <input
                  id="member2-input"
                  type="text"
                  maxLength={20}
                  value={member2}
                  onChange={(e) => setMember2(e.target.value)}
                  placeholder="Ex : Lucas"
                  className="w-full h-14 px-4 rounded-2xl bg-[#1A1238] border-2 border-white/15 focus:border-[#24C8B5] text-white text-base placeholder:text-white/30 outline-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setJoinStep('code')}
                className="min-h-[54px] px-5 rounded-2xl bg-white/10 text-white font-bold inline-flex items-center gap-2 hover:bg-white/20 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Retour
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[54px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition"
              >
                Créer mon avatar
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </form>
        )}

        {joinStep === 'avatar' && (
          <div className="space-y-5 pb-24">
            <AvatarEditor
              avatar={avatar}
              clan={clan}
              onChangeAvatar={setAvatar}
              onChangeClan={setClan}
              teamName={teamName}
            />

            <div className="fixed bottom-0 left-0 right-0 z-20 bg-[#251B4D]/95 backdrop-blur-md border-t border-white/10 px-4 py-3">
              <div className="mx-auto max-w-2xl flex gap-3">
                <button
                  type="button"
                  onClick={() => setJoinStep('identity')}
                  disabled={busy}
                  className="min-h-[52px] px-4 sm:px-5 rounded-2xl bg-white/10 text-white font-bold inline-flex items-center gap-2 hover:bg-white/20 transition whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Retour
                </button>
                <button
                  type="button"
                  onClick={handleJoinSubmit}
                  disabled={busy}
                  className="flex-1 min-h-[52px] rounded-2xl bg-[#24C8B5] text-[#1A1238] font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 shadow-lg hover:brightness-105 active:scale-[0.98] disabled:opacity-60 transition whitespace-nowrap"
                >
                  <Check className="w-5 h-5 shrink-0" />
                  {busy ? 'Inscription...' : 'Valider et rejoindre'}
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
    <main className="mx-auto max-w-xl px-4 py-4 sm:py-6 space-y-5 pb-10">
      {/* Compact team status bar */}
      {me && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#251B4D] px-3.5 py-2.5 border border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <AvatarSvg avatar={me.avatar} clan={me.clan} size={42} showClanBadge label={me.name} />
            <div className="min-w-0">
              <p className="font-display font-bold text-white text-sm sm:text-base truncate leading-tight">
                {me.name}
              </p>
              <p className="text-xs text-[#C5BEDF] truncate tabular-nums">
                {formatRankFr(me.rank)} · Partie {gameState.code}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono text-xl font-bold text-[#FFB547] tabular-nums leading-none">
              {me.score}
            </p>
            <p className="text-[11px] font-semibold text-[#C5BEDF]">points</p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#F16B73]/20 border border-[#F16B73]/50 p-3.5 text-sm text-white flex items-center gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-[#F16B73]" />
          <span>{error}</span>
        </div>
      )}

      {/* LOBBY */}
      {phase === 'LOBBY' && me && (
        <div className="space-y-5 anim-fade-up">
          <div className="rounded-3xl bg-[#251B4D] p-6 border border-white/10 text-center space-y-4">
            <AvatarSvg avatar={me.avatar} clan={me.clan} size={104} showClanBadge label={me.name} />
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-extrabold text-white">Salle d’attente</h1>
              <p className="text-sm text-[#C5BEDF]">
                {me.members.join(' & ')} — en attente du lancement par le maître de jeu.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleToggleReady}
              className={`w-full min-h-[56px] rounded-2xl font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${
                me.ready
                  ? 'bg-[#24C8B5] text-[#1A1238]'
                  : 'bg-[#6C4BEF] text-white hover:brightness-110'
              }`}
            >
              {me.ready ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  Équipe prête !
                </>
              ) : (
                'Indiquer que nous sommes prêts'
              )}
            </button>
          </div>

          <div className="rounded-3xl bg-[#251B4D] p-5 border border-white/10 space-y-3">
            <h2 className="text-sm font-bold text-[#C5BEDF] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#24C8B5]" />
              Équipes inscrites ({gameState.teams.length})
            </h2>
            <ul className="space-y-2.5">
              {gameState.teams.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarSvg avatar={t.avatar} clan={t.clan} size={38} label={t.name} />
                    <div className="min-w-0">
                      <p className="font-semibold text-white text-sm truncate">{t.name}</p>
                      <p className="text-xs text-[#C5BEDF] truncate">{t.members.join(' & ')}</p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold whitespace-nowrap ${
                      t.ready ? 'text-[#24C8B5]' : 'text-[#FFB547]'
                    }`}
                  >
                    {t.ready ? 'Prêt' : 'En attente'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* THEME INTRO */}
      {phase === 'THEME_INTRO' && gameState.currentTheme && (
        <div className="rounded-3xl bg-[#251B4D] p-8 border border-white/15 text-center space-y-4 anim-pop-in">
          <div
            className="w-20 h-20 mx-auto rounded-3xl flex items-center justify-center text-white shadow-lg"
            style={{ backgroundColor: gameState.currentTheme.accentColor }}
          >
            <ThemeIcon icon={gameState.currentTheme.icon} className="w-10 h-10" />
          </div>
          <p className="text-sm font-semibold text-[#24C8B5]">
            Thème {gameState.currentThemeIndex + 1} sur {gameState.settings.selectedThemeIds.length}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            {gameState.currentTheme.name}
          </h1>
          <p className="text-sm text-[#C5BEDF]">{gameState.currentTheme.description}</p>
          <p className="text-xs text-[#FFB547] pt-2">Préparez-vous, la question arrive...</p>
        </div>
      )}

      {/* ACTIVE QUESTION (Normal or Battle) */}
      {(phase === 'QUESTION_ACTIVE' || phase === 'BATTLE_QUESTION_ACTIVE') && activeQ && (
        <div key={`active-${activeQ.id}`} className="space-y-4 anim-question-enter">
          {activeQ.isBattle && !isFinalist ? (
            <div className="rounded-3xl bg-[#251B4D] p-7 border border-white/15 text-center space-y-4">
              <QuestionTimer
                endsAt={activeQ.endsAt}
                durationSeconds={activeQ.durationSeconds}
                answeredCount={gameState.answeredTeamIds.length}
                expectedCount={gameState.expectedAnswerCount}
                remainingCount={gameState.remainingAnswerCount}
                clockOffsetMs={serverOffsetMs}
                variant="dark"
              />
              <Swords className="w-12 h-12 mx-auto text-[#FFB547]" />
              <h2 className="font-display text-2xl font-extrabold text-white">Duel en cours !</h2>
              <p className="text-sm text-[#C5BEDF]">
                Les deux finalistes répondent en direct à la question de Battle :
              </p>
              <p className="font-display text-xl font-bold text-white bg-white/5 rounded-2xl p-4">
                {activeQ.prompt}
              </p>
              {selectedPrediction && (
                <p className="text-sm text-[#24C8B5]">
                  Votre pronostic :{' '}
                  <strong>{gameState.teams.find((t) => t.id === selectedPrediction)?.name}</strong>
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="rounded-3xl bg-white text-[#23194A] p-5 sm:p-6 shadow-xl space-y-4">
                <QuestionTimer
                  endsAt={activeQ.endsAt}
                  durationSeconds={activeQ.durationSeconds}
                  answeredCount={gameState.answeredTeamIds.length}
                  expectedCount={gameState.expectedAnswerCount}
                  remainingCount={gameState.remainingAnswerCount}
                  clockOffsetMs={serverOffsetMs}
                  variant="light"
                />
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#6C4BEF]">
                    {activeQ.isBattle
                      ? activeQ.isTiebreaker
                        ? 'Question de départage'
                        : `Battle · Question ${activeQ.questionNumber}/${activeQ.totalQuestions}`
                      : `${activeQ.themeName} · Question ${activeQ.questionNumber}/${activeQ.totalQuestions}`}
                    {' · '}
                    {DIFFICULTY_LABELS[activeQ.difficulty]}
                    {!activeQ.isBattle && ` (${activeQ.basePoints} pts)`}
                  </p>
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold leading-snug">
                    {activeQ.prompt}
                  </h1>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {activeQ.choices.map((choice, idx) => {
                  const chosen = gameState.myAnswerIndex === idx || submittingChoice === idx;
                  const locked = hasAnswered;
                  const colors = [
                    'bg-[#6C4BEF] text-white',
                    'bg-[#24C8B5] text-[#1A1238]',
                    'bg-[#FFB547] text-[#23194A]',
                    'bg-[#F16B73] text-white',
                  ];
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={locked || busy}
                      onClick={() => handleSubmitAnswer(idx)}
                      className={`min-h-[64px] w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-left font-bold text-base sm:text-lg transition-transform duration-150 shadow-md ${
                        locked
                          ? chosen
                            ? `${colors[idx]} ring-4 ring-white scale-[1.01]`
                            : 'bg-[#251B4D] text-[#C5BEDF]/75 border border-white/10 opacity-65'
                          : `${colors[idx]} hover:brightness-105 active:scale-[0.98]`
                      }`}
                    >
                      <span className="w-9 h-9 rounded-xl bg-black/20 flex items-center justify-center font-display font-extrabold shrink-0">
                        {ANSWER_LETTERS[idx]}
                      </span>
                      <span className="flex-1 leading-snug">{choice}</span>
                      {chosen && hasAnswered && (
                        <CheckCircle2 className="w-6 h-6 shrink-0" aria-label="Réponse enregistrée" />
                      )}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div className="rounded-2xl bg-[#24C8B5]/15 border border-[#24C8B5]/40 p-4 text-center text-sm font-semibold text-[#C9FAF3] flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#24C8B5] shrink-0" />
                  <span>
                    {gameState.remainingAnswerCount === 0
                      ? 'Réponse validée ! Tout le monde a répondu...'
                      : gameState.remainingAnswerCount === 1
                        ? 'Réponse validée ! Encore 1 équipe à répondre.'
                        : `Réponse validée ! Encore ${gameState.remainingAnswerCount} équipes à répondre.`}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* CLOSED (waiting reveal) */}
      {(phase === 'QUESTION_CLOSED' || phase === 'BATTLE_QUESTION_CLOSED') && (
        <div
          key={`closed-${activeQ?.id || phase}`}
          className="rounded-3xl bg-[#251B4D] p-8 border border-white/15 text-center space-y-4 anim-pop-in"
        >
          <Clock className="w-12 h-12 mx-auto text-[#FFB547]" />
          <h2 className="font-display text-2xl font-extrabold text-white">
            {gameState.closedReason === 'all_answered'
              ? 'Tout le monde a répondu !'
              : gameState.closedReason === 'timeout'
                ? 'Temps écoulé !'
                : 'Réponses clôturées !'}
          </h2>
          <p className="text-sm text-[#C5BEDF]">
            {gameState.closedReason === 'all_answered'
              ? 'Révélation immédiate du résultat...'
              : hasAnswered
                ? 'Votre réponse est bien enregistrée. Place à la révélation !'
                : 'Le temps de réponse est terminé. Regardez la bonne réponse à l’écran.'}
          </p>
        </div>
      )}

      {/* REVEALED */}
      {(phase === 'QUESTION_REVEALED' || phase === 'BATTLE_QUESTION_REVEALED') && revealedQ && (
        <div key={`reveal-${revealedQ.id}`} className="space-y-4 anim-question-enter">
          {me ? (
            <KahootRankCard
              me={me}
              teams={gameState.teams}
              result={!revealedQ.isBattle || isFinalist ? gameState.myLastResult ?? null : null}
              isBattle={revealedQ.isBattle}
              closedReason={gameState.closedReason}
            />
          ) : null}

          <div className="rounded-3xl bg-white text-[#23194A] p-5 space-y-3 shadow-lg">
            <p className="text-xs font-bold text-[#24C8B5]">
              Bonne réponse : {ANSWER_LETTERS[revealedQ.correctIndex]}
            </p>
            <p className="font-display text-xl font-extrabold">
              {revealedQ.choices[revealedQ.correctIndex]}
            </p>
            <p className="text-sm text-[#4B4469] leading-relaxed">{revealedQ.explanation}</p>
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

      {/* THEME LEADERBOARD */}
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

      {/* PREDICTIONS */}
      {(phase === 'PREDICTION_OPEN' || phase === 'PREDICTION_LOCKED') && battle && (
        <div className="space-y-4 anim-fade-up">
          <BattleVersusCard battle={battle} teams={gameState.teams} />

          {isFinalist ? (
            <div className="rounded-3xl bg-[#FFB547]/15 border border-[#FFB547]/40 p-6 text-center space-y-2">
              <Swords className="w-10 h-10 mx-auto text-[#FFB547]" />
              <h3 className="font-display text-xl font-extrabold text-white">Vous êtes en Battle !</h3>
              <p className="text-sm text-[#FFE6BA]">
                Les autres équipes font leur pronostic. Vous ne pouvez pas parier sur votre propre duel. Préparez-vous !
              </p>
            </div>
          ) : phase === 'PREDICTION_LOCKED' ? (
            <div className="rounded-3xl bg-[#251B4D] border border-white/15 p-6 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 mx-auto text-[#24C8B5]" />
              <h3 className="font-display text-xl font-bold text-white">Pronostics verrouillés</h3>
              <p className="text-sm text-[#C5BEDF]">
                {selectedPrediction
                  ? `Votre choix : ${gameState.teams.find((t) => t.id === selectedPrediction)?.name}`
                  : 'Aucun pronostic enregistré.'}
              </p>
            </div>
          ) : (
            <div className="rounded-3xl bg-[#251B4D] border border-white/15 p-5 space-y-4">
              <div className="text-center space-y-1">
                <h3 className="font-display text-xl font-extrabold text-white">Qui va remporter la Battle ?</h3>
                <p className="text-xs text-[#C5BEDF]">
                  Pronostic gratuit : <strong className="text-[#24C8B5]">+{battle.predictionBonusPoints} pts</strong> si vous avez raison, aucune perte sinon.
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
                      className={`min-h-[120px] flex flex-col items-center justify-center gap-2 p-3 rounded-2xl border-2 transition active:scale-[0.98] ${
                        active
                          ? 'bg-[#24C8B5]/20 border-[#24C8B5] ring-2 ring-[#24C8B5]'
                          : 'bg-white/5 border-white/15 hover:border-white/40'
                      }`}
                    >
                      <AvatarSvg avatar={target.avatar} clan={target.clan} size={58} showClanBadge label={target.name} />
                      <span className="font-display font-bold text-sm text-white leading-tight text-center">
                        {target.name}
                      </span>
                      {active && <span className="text-[11px] font-bold text-[#24C8B5]">Choisi</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BATTLE INTRO & RESULT */}
      {phase === 'BATTLE_INTRO' && battle && (
        <div className="space-y-4 anim-pop-in">
          <BattleVersusCard battle={battle} teams={gameState.teams} />
          <p className="text-center text-sm text-[#FFB547] font-semibold">
            {isFinalist
              ? 'Concentration maximale : la première question de duel arrive !'
              : 'Encouragez les finalistes !'}
          </p>
        </div>
      )}

      {phase === 'BATTLE_RESULT' && battle && (
        <div className="space-y-4 anim-pop-in">
          <BattleVersusCard battle={battle} teams={gameState.teams} showWinner />
        </div>
      )}

      {/* FINAL LEADERBOARD */}
      {phase === 'FINAL_LEADERBOARD' && (
        <div className="space-y-4 anim-fade-up">
          <LeaderboardView
            teams={gameState.teams}
            mode="overall"
            highlightTeamId={session.teamId}
            title="Classement général"
          />
        </div>
      )}

      {/* PODIUM */}
      {phase === 'PODIUM' && (
        <div className="space-y-5 anim-fade-up">
          <PodiumView teams={gameState.teams} step={gameState.podiumStep} reducedMotion={reducedMotion} />
          {gameState.podiumStep === 'COMPLETE' && (
            <button
              type="button"
              onClick={() => {
                handleLeaveLocal();
                onNavigateHome();
              }}
              className="w-full min-h-[52px] rounded-2xl bg-white/10 text-white font-bold hover:bg-white/20 transition inline-flex items-center justify-center gap-2"
            >
              <Crown className="w-4 h-4 text-[#FFB547]" />
              Retour à l’accueil
            </button>
          )}
        </div>
      )}

      {/* Small rank reminder on non-leaderboard screens */}
      {me &&
        phase !== 'LOBBY' &&
        phase !== 'QUESTION_REVEALED' &&
        phase !== 'THEME_LEADERBOARD' &&
        phase !== 'FINAL_LEADERBOARD' &&
        phase !== 'PODIUM' && (
          <div className="text-center text-xs text-[#C5BEDF] pt-2 inline-flex w-full items-center justify-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[#FFB547]" />
            <span>
              Classement général : {formatRankFr(me.rank)} sur {gameState.teams.length}
            </span>
          </div>
        )}
    </main>
  );
};
