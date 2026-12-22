import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_AVATAR, DEFAULT_CLAN } from '../../shared/index.ts';
import { GameError, GameManager } from './gameManager.ts';
import {
  computePredictionWinners,
  determineBattleWinner,
  generateRoomCode,
  scoreQuestion,
  selectBattleFinalists,
  sortTeamsByOverallRank,
} from './gameLogic.ts';
import { QUESTION_BANK } from './questionBank.ts';

test('generateRoomCode produces unique 6-char unambiguous codes', () => {
  const existing = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    const code = generateRoomCode(existing);
    assert.equal(code.length, 6);
    assert.doesNotMatch(code, /[01OI]/);
    assert.equal(existing.has(code), false);
    existing.add(code);
  }
});

test('scoreQuestion awards base + continuous strictly decreasing speed bonus ordered by server timestamp', () => {
  const q = QUESTION_BANK[0];
  const teams = [
    { id: 't1', name: 'Alpha' },
    { id: 't2', name: 'Beta' },
    { id: 't3', name: 'Gamma' },
  ];
  const answers = new Map([
    ['t2', { teamId: 't2', teamName: 'Beta', selectedIndex: q.correctIndex, receivedAt: 1000, responseMs: 3000 }],
    ['t1', { teamId: 't1', teamName: 'Alpha', selectedIndex: q.correctIndex, receivedAt: 1200, responseMs: 9000 }],
    ['t3', { teamId: 't3', teamName: 'Gamma', selectedIndex: (q.correctIndex + 1) % 4, receivedAt: 900, responseMs: 400 }],
  ]);

  const results = scoreQuestion(q, teams, answers, {
    speedBonusEnabled: true,
    isBattle: false,
    questionDurationMs: 30_000,
  });
  const r1 = results.find((r) => r.teamId === 't1')!;
  const r2 = results.find((r) => r.teamId === 't2')!;
  const r3 = results.find((r) => r.teamId === 't3')!;

  assert.equal(r2.basePoints, 100);
  assert.equal(r2.speedBonus, 90);
  assert.equal(r2.totalEarned, 190);
  assert.equal(r1.speedBonus, 70);
  assert.equal(r1.totalEarned, 170);
  assert.ok(r2.totalEarned > r1.totalEarned);
  assert.equal(r3.totalEarned, 0);
  assert.equal(r3.isCorrect, false);
});

test('scoreQuestion guarantees zero ties even when 8 correct teams arrive at the exact same millisecond', () => {
  const q = QUESTION_BANK[0];
  const teams = Array.from({ length: 8 }, (_, idx) => ({
    id: `t${idx + 1}`,
    name: `Équipe ${idx + 1}`,
  }));
  const answers = new Map(
    teams.map((t) => [
      t.id,
      {
        teamId: t.id,
        teamName: t.name,
        selectedIndex: q.correctIndex,
        receivedAt: 5000,
        responseMs: 2500,
      },
    ])
  );

  const results = scoreQuestion(q, teams, answers, {
    speedBonusEnabled: true,
    isBattle: false,
    questionDurationMs: 30_000,
  });
  const earned = results.map((r) => r.totalEarned);
  assert.equal(new Set(earned).size, 8);
  const sortedBySpeed = [...results].sort((a, b) => (a.speedRank ?? 99) - (b.speedRank ?? 99));
  for (let i = 1; i < sortedBySpeed.length; i += 1) {
    assert.ok(sortedBySpeed[i - 1].speedBonus > sortedBySpeed[i].speedBonus);
    assert.ok(sortedBySpeed[i].speedBonus >= 0);
  }
});

test('sortTeamsByOverallRank breaks equal scores by correct count then cumulative responseMs', () => {
  const ranked = sortTeamsByOverallRank([
    { id: 'slow', name: 'Slow', score: 300, themeScore: 300, themeCorrectCount: 2, themeTotalResponseMs: 6000, totalResponseMs: 6000, totalCorrectCount: 2, joinedAt: 1 },
    { id: 'fast', name: 'Fast', score: 300, themeScore: 300, themeCorrectCount: 2, themeTotalResponseMs: 2800, totalResponseMs: 2800, totalCorrectCount: 2, joinedAt: 2 },
    { id: 'more', name: 'More', score: 300, themeScore: 300, themeCorrectCount: 3, themeTotalResponseMs: 9000, totalResponseMs: 9000, totalCorrectCount: 3, joinedAt: 3 },
  ]);
  assert.deepEqual(
    ranked.map((t) => t.id),
    ['more', 'fast', 'slow']
  );
});

test('scoreQuestion respects speedBonusEnabled = false', () => {
  const q = QUESTION_BANK[0];
  const answers = new Map([
    ['t1', { teamId: 't1', teamName: 'Alpha', selectedIndex: q.correctIndex, receivedAt: 100, responseMs: 100 }],
  ]);
  const results = scoreQuestion(q, [{ id: 't1', name: 'Alpha' }], answers, {
    speedBonusEnabled: false,
    isBattle: false,
  });
  assert.equal(results[0].speedBonus, 0);
  assert.equal(results[0].totalEarned, 100);
});

test('selectBattleFinalists selects top 2 by theme points, correct count, then speed', () => {
  const selection = selectBattleFinalists([
    { id: 'a', name: 'A', score: 1000, themeScore: 100, themeCorrectCount: 1, themeTotalResponseMs: 1000, totalCorrectCount: 5, joinedAt: 1 },
    { id: 'b', name: 'B', score: 200, themeScore: 300, themeCorrectCount: 2, themeTotalResponseMs: 2500, totalCorrectCount: 2, joinedAt: 2 },
    { id: 'c', name: 'C', score: 100, themeScore: 300, themeCorrectCount: 2, themeTotalResponseMs: 1200, totalCorrectCount: 2, joinedAt: 3 },
  ]);
  assert.deepEqual(selection.finalists, ['c', 'b']);
  assert.deepEqual(selection.tiedCandidateIds, []);
});

test('determineBattleWinner and computePredictionWinners work accurately', () => {
  const win = determineBattleWinner([
    { teamId: 'f1', teamName: 'F1', correctCount: 2, totalResponseMs: 4000 },
    { teamId: 'f2', teamName: 'F2', correctCount: 1, totalResponseMs: 1500 },
  ]);
  assert.equal(win.winnerTeamId, 'f1');
  assert.equal(win.reason, 'correct');

  const speedWin = determineBattleWinner([
    { teamId: 'f1', teamName: 'F1', correctCount: 1, totalResponseMs: 3200 },
    { teamId: 'f2', teamName: 'F2', correctCount: 1, totalResponseMs: 2100 },
  ]);
  assert.equal(speedWin.winnerTeamId, 'f2');
  assert.equal(speedWin.reason, 'speed');

  const preds = new Map([
    ['spect1', 'f2'],
    ['spect2', 'f1'],
    ['f2', 'f2'], // Finalist should be ignored
  ]);
  assert.deepEqual(computePredictionWinners(preds, ['f1', 'f2'], 'f2'), ['spect1']);
});

test('full authoritative GameManager lifecycle protects answers, double submits, and unauthorized actions', () => {
  const gm = new GameManager();
  const { code, masterToken } = gm.createGame('master-sock');

  const t1 = gm.joinTeam(
    { code, teamName: 'Les Lutins', member1: 'Léa', member2: 'Tom', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's1'
  );
  const t2 = gm.joinTeam(
    { code, teamName: 'Les Sapins', member1: 'Marc', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's2'
  );
  const t3 = gm.joinTeam(
    { code, teamName: 'Les Étoiles', member1: 'Nadia', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's3'
  );

  // Duplicate team name rejected
  assert.throws(
    () => gm.joinTeam({ code, teamName: 'les lutins', member1: 'Bob', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's4'),
    (err: unknown) => err instanceof GameError && err.code === 'DUPLICATE_NAME'
  );

  // Unauthorized master action rejected
  assert.throws(
    () => gm.startGame(code, 'fake-token-1234567890'),
    (err: unknown) => err instanceof GameError && err.code === 'UNAUTHORIZED'
  );

  gm.updateSettings(code, masterToken, {
    questionsPerTheme: 2,
    battleQuestionsCount: 1,
    selectedThemeIds: ['geographie'],
    battleBonusPoints: 300,
    predictionBonusPoints: 100,
  });

  gm.startGame(code, masterToken);

  // Registration is now closed
  assert.throws(
    () => gm.joinTeam({ code, teamName: 'Late', member1: 'Paul', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's5'),
    (err: unknown) => err instanceof GameError
  );

  // Launch Q1
  gm.launchNextQuestion(code, masterToken);
  const publicBeforeReveal = gm.getPublicState(code, t1.teamId);
  assert.ok(publicBeforeReveal.currentQuestion);
  assert.equal('correctIndex' in publicBeforeReveal.currentQuestion, false);
  assert.equal(publicBeforeReveal.revealedQuestion, null);

  const q1Id = publicBeforeReveal.currentQuestion.id;
  const q1Answer = QUESTION_BANK.find((q) => q.id === q1Id)!.correctIndex;
  const wrongAnswer = (q1Answer + 1) % 4;

  gm.submitAnswer(code, t1.teamToken, q1Id, q1Answer);
  // Double answer blocked
  assert.throws(
    () => gm.submitAnswer(code, t1.teamToken, q1Id, q1Answer),
    (err: unknown) => err instanceof GameError && err.code === 'ALREADY_ANSWERED'
  );
  gm.submitAnswer(code, t2.teamToken, q1Id, q1Answer);
  gm.submitAnswer(code, t3.teamToken, q1Id, wrongAnswer);

  gm.closeAnswers(code, masterToken);
  // Late answer blocked
  assert.throws(
    () => gm.submitAnswer(code, t3.teamToken, q1Id, q1Answer),
    (err: unknown) => err instanceof GameError && err.code === 'QUESTION_CLOSED'
  );

  gm.revealAnswer(code, masterToken);
  const scoreAfterQ1 = gm.getPublicState(code).teams.find((t) => t.id === t1.teamId)!.score;
  // Calling reveal twice must NOT double score
  gm.revealAnswer(code, masterToken);
  const scoreAfterDoubleReveal = gm.getPublicState(code).teams.find((t) => t.id === t1.teamId)!.score;
  assert.equal(scoreAfterQ1, scoreAfterDoubleReveal);
  assert.ok(scoreAfterQ1 > 0);

  // Launch Q2
  gm.launchNextQuestion(code, masterToken);
  const q2Id = gm.getPublicState(code).currentQuestion!.id;
  const q2Answer = QUESTION_BANK.find((q) => q.id === q2Id)!.correctIndex;
  assert.notEqual(q1Id, q2Id);
  gm.submitAnswer(code, t1.teamToken, q2Id, q2Answer);
  gm.submitAnswer(code, t2.teamToken, q2Id, q2Answer);
  gm.closeAnswers(code, masterToken);
  gm.revealAnswer(code, masterToken);

  gm.showThemeLeaderboard(code, masterToken);
  gm.startBattlePredictions(code, masterToken);

  const battleState = gm.getPublicState(code).battle!;
  assert.deepEqual([...battleState.finalistIds].sort(), [t1.teamId, t2.teamId].sort());

  // Finalist cannot predict
  assert.throws(
    () => gm.submitPrediction(code, t1.teamToken, t1.teamId),
    (err: unknown) => err instanceof GameError && err.code === 'FINALIST_CANNOT_PREDICT'
  );
  // Third team predicts t1
  gm.submitPrediction(code, t3.teamToken, t1.teamId);
  gm.lockPredictions(code, masterToken);
  gm.startBattleIntro(code, masterToken);

  gm.launchNextBattleQuestion(code, masterToken);
  const bqId = gm.getPublicState(code).currentQuestion!.id;
  const bqAnswer = QUESTION_BANK.find((q) => q.id === bqId)!.correctIndex;
  gm.submitAnswer(code, t1.teamToken, bqId, bqAnswer);
  gm.submitAnswer(code, t2.teamToken, bqId, (bqAnswer + 1) % 4);
  gm.closeAnswers(code, masterToken);
  gm.revealAnswer(code, masterToken);

  const beforeBattleBonusT1 = gm.getPublicState(code).teams.find((t) => t.id === t1.teamId)!.score;
  const beforePredBonusT3 = gm.getPublicState(code).teams.find((t) => t.id === t3.teamId)!.score;

  gm.revealBattleResult(code, masterToken);
  const afterBattle = gm.getPublicState(code);
  assert.equal(afterBattle.battle!.winnerTeamId, t1.teamId);
  assert.equal(afterBattle.teams.find((t) => t.id === t1.teamId)!.score, beforeBattleBonusT1 + 300);
  assert.equal(afterBattle.teams.find((t) => t.id === t3.teamId)!.score, beforePredBonusT3 + 100);

  // Reconnect team restores exact state
  const restored = gm.reconnectTeam(code, t1.teamToken, 's1-reconnected');
  assert.equal(restored.teamId, t1.teamId);

  // Finish game & export JSON
  gm.finishGame(code, masterToken);
  gm.setPodiumStep(code, masterToken, 'COMPLETE');
  const exported = gm.exportResults(code, masterToken);
  assert.equal(exported.podium.length, 3);
  assert.equal(exported.podium[0].teamName, 'Les Lutins');
});

test('remainingAnswerCount tracks pending teams and auto-reveals when everyone answers', () => {
  const gm = new GameManager({ autoRevealDelayMs: 0 });
  const { code, masterToken } = gm.createGame('master-auto');
  const t1 = gm.joinTeam(
    { code, teamName: 'Alpha', member1: 'A', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's1'
  );
  const t2 = gm.joinTeam(
    { code, teamName: 'Beta', member1: 'B', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's2'
  );
  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionsPerTheme: 2,
    questionTimerSeconds: 20,
  });
  gm.startGame(code, masterToken);
  gm.launchNextQuestion(code, masterToken);

  const s0 = gm.getPublicState(code);
  assert.equal(s0.expectedAnswerCount, 2);
  assert.equal(s0.remainingAnswerCount, 2);
  assert.ok(s0.currentQuestion?.endsAt);

  const qId = s0.currentQuestion!.id;
  const correctIdx = QUESTION_BANK.find((q) => q.id === qId)!.correctIndex;
  const r1 = gm.submitAnswer(code, t1.teamToken, qId, correctIdx);
  assert.equal(r1.allAnswered, false);
  const s1 = gm.getPublicState(code);
  assert.equal(s1.phase, 'QUESTION_ACTIVE');
  assert.equal(s1.remainingAnswerCount, 1);

  const r2 = gm.submitAnswer(code, t2.teamToken, qId, (correctIdx + 1) % 4);
  assert.equal(r2.allAnswered, true);
  const s2 = gm.getPublicState(code);
  assert.equal(s2.phase, 'QUESTION_REVEALED');
  assert.equal(s2.closedReason, 'all_answered');
  assert.ok(s2.teams.find((t) => t.id === t1.teamId)!.score > 0);
  assert.equal(s2.teams.find((t) => t.id === t2.teamId)!.score, 0);
  gm.closeGame(code, masterToken);
});

test('questionTimerSeconds=0 disables automatic timer', () => {
  const gm = new GameManager();
  const { code, masterToken } = gm.createGame('master-notimer');
  gm.joinTeam(
    { code, teamName: 'Alpha', member1: 'A', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's1'
  );
  gm.joinTeam(
    { code, teamName: 'Beta', member1: 'B', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's2'
  );
  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionTimerSeconds: 0,
  });
  gm.startGame(code, masterToken);
  gm.launchNextQuestion(code, masterToken);
  const state = gm.getPublicState(code);
  assert.equal(state.currentQuestion?.endsAt, null);
  assert.equal(state.currentQuestion?.durationSeconds, 0);
  gm.closeGame(code, masterToken);
});

test('server countdown timer closes and reveals automatically on timeout', async () => {
  const gm = new GameManager({ autoRevealDelayMs: 0 });
  const { code, masterToken } = gm.createGame('master-timeout');
  gm.joinTeam(
    { code, teamName: 'Alpha', member1: 'A', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's1'
  );
  gm.joinTeam(
    { code, teamName: 'Beta', member1: 'B', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN },
    's2'
  );
  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionTimerSeconds: 1,
  });

  let transitionFired = false;
  gm.setAutoTransitionHandler((c) => {
    if (c === code) transitionFired = true;
  });

  gm.startGame(code, masterToken);
  gm.launchNextQuestion(code, masterToken);
  assert.equal(gm.getPublicState(code).phase, 'QUESTION_ACTIVE');

  await new Promise((resolve) => setTimeout(resolve, 1150));
  const after = gm.getPublicState(code);
  assert.equal(transitionFired, true);
  assert.equal(after.phase, 'QUESTION_REVEALED');
  assert.equal(after.closedReason, 'timeout');
  gm.closeGame(code, masterToken);
});
