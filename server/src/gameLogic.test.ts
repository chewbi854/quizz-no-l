import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { computeAutoQuestionsPerTheme, DEFAULT_AVATAR, DEFAULT_CLAN } from '../../shared/index.ts';
import { GameError, GameManager } from './gameManager.ts';
import {
  computePredictionWinners,
  computeSpecialAwards,
  determineBattleWinner,
  generateRoomCode,
  pickBattleQuestions,
  pickThemeQuestions,
  scoreQuestion,
  selectBattleFinalists,
  sortTeamsByOverallRank,
} from './gameLogic.ts';
import { getAvailableThemes, getQuestionsByTheme, QUESTION_BANK } from './questionBank.ts';
import { joinTeamSchema, normalizeTeamNameKey } from './validation.ts';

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
  const gm = new GameManager({ snapshotPath: null });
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
  // Auto question count for 3 teams is 4
  assert.equal(gm.getPublicState(code).settings.questionsPerTheme, 4);

  // Registration is now closed
  assert.throws(
    () => gm.joinTeam({ code, teamName: 'Late', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's5'),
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

  // Launch Q2, Q3, Q4 (auto questionsPerTheme = 4 for 3 teams)
  const seenIds = new Set([q1Id]);
  for (let i = 2; i <= 4; i += 1) {
    gm.launchNextQuestion(code, masterToken);
    const qId = gm.getPublicState(code).currentQuestion!.id;
    const qAnswer = QUESTION_BANK.find((q) => q.id === qId)!.correctIndex;
    assert.equal(seenIds.has(qId), false);
    seenIds.add(qId);
    gm.submitAnswer(code, t1.teamToken, qId, qAnswer);
    gm.submitAnswer(code, t2.teamToken, qId, qAnswer);
    gm.closeAnswers(code, masterToken);
    gm.revealAnswer(code, masterToken);
  }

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
  const bq = gm.getPublicState(code).currentQuestion!;
  assert.equal(bq.difficulty, 'expert');
  const bqId = bq.id;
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
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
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
  const gm = new GameManager({ snapshotPath: null });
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
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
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

  await new Promise((resolve) => setTimeout(resolve, 1550));
  const after = gm.getPublicState(code);
  assert.equal(transitionFired, true);
  assert.equal(after.phase, 'QUESTION_REVEALED');
  assert.equal(after.closedReason, 'timeout');
  gm.closeGame(code, masterToken);
});

test('expanded question bank has 100+ unique valid questions per theme and 20+ expert questions each', () => {
  const themes = getAvailableThemes();
  assert.equal(themes.length, 10);

  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();
  const themeIdSet = new Set(themes.map((t) => t.id));

  for (const theme of themes) {
    assert.ok(theme.questionCount >= 100, `Theme ${theme.id} only has ${theme.questionCount} questions`);
    const questions = getQuestionsByTheme(theme.id);
    assert.equal(questions.length, theme.questionCount);
    const expertCount = questions.filter((q) => q.difficulty === 'expert').length;
    assert.ok(expertCount >= 20, `Theme ${theme.id} only has ${expertCount} expert questions`);
  }

  for (const q of QUESTION_BANK) {
    assert.ok(themeIdSet.has(q.themeId), `Unknown themeId ${q.themeId}`);
    assert.equal(seenIds.has(q.id), false, `Duplicate question id: ${q.id}`);
    seenIds.add(q.id);

    const normalizedPrompt = q.prompt.trim().toLowerCase().replace(/\s+/g, ' ');
    assert.equal(seenPrompts.has(normalizedPrompt), false, `Duplicate prompt: ${q.prompt}`);
    seenPrompts.add(normalizedPrompt);

    assert.equal(q.choices.length, 4, `Question ${q.id} must have 4 choices`);
    const choiceSet = new Set(q.choices.map((c) => c.trim().toLowerCase()));
    assert.equal(choiceSet.size, 4, `Question ${q.id} has duplicate choices: ${q.choices.join(' | ')}`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3, `Invalid correctIndex for ${q.id}`);
    assert.ok(q.explanation.trim().length > 0, `Empty explanation for ${q.id}`);
    assert.doesNotMatch(q.prompt, /(?:^|\s)de le(?:\s|$)|(?:^|\s)de les(?:\s|$)|Non —|\? \(|acteurs\/membre|[\u4e00-\u9fff]/i);
  }
});

test('pickBattleQuestions draws exclusively expert first, then difficile, and never facile when harder exist', () => {
  const pool = getQuestionsByTheme('geographie');
  const firstPick = pickBattleQuestions(pool, new Set(), 5);
  assert.equal(firstPick.length, 5);
  assert.ok(firstPick.every((q) => q.difficulty === 'expert'));

  // Mark all expert questions used -> should fall back strictly to difficile
  const usedExpert = new Set(pool.filter((q) => q.difficulty === 'expert').map((q) => q.id));
  const secondPick = pickBattleQuestions(pool, usedExpert, 5);
  assert.equal(secondPick.length, 5);
  assert.ok(secondPick.every((q) => q.difficulty === 'difficile'));

  // Confirm pickThemeQuestions still progresses facile -> moyen -> difficile -> expert
  const themePick = pickThemeQuestions(pool, new Set(), 8);
  const rank: Record<string, number> = { facile: 0, moyen: 1, difficile: 2, expert: 3 };
  for (let i = 1; i < themePick.length; i += 1) {
    assert.ok(rank[themePick[i - 1].difficulty] <= rank[themePick[i].difficulty]);
  }
});

test('computeAutoQuestionsPerTheme scales automatically with team count', () => {
  assert.equal(computeAutoQuestionsPerTheme(0), 4);
  assert.equal(computeAutoQuestionsPerTheme(2), 4);
  assert.equal(computeAutoQuestionsPerTheme(3), 4);
  assert.equal(computeAutoQuestionsPerTheme(4), 5);
  assert.equal(computeAutoQuestionsPerTheme(5), 5);
  assert.equal(computeAutoQuestionsPerTheme(6), 6);
  assert.equal(computeAutoQuestionsPerTheme(7), 6);
  assert.equal(computeAutoQuestionsPerTheme(8), 7);
  assert.equal(computeAutoQuestionsPerTheme(9), 7);
  assert.equal(computeAutoQuestionsPerTheme(10), 8);
  assert.equal(computeAutoQuestionsPerTheme(16), 8);
});

test('joinTeam accepts team name only without member first names and auto-updates questionsPerTheme', () => {
  const gm = new GameManager({ snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-solo');

  const t1 = gm.joinTeam({ code, teamName: 'Les Flèches', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  const t2 = gm.joinTeam({ code, teamName: 'Les Aigles', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');
  const t3 = gm.joinTeam({ code, teamName: 'Les Lions', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's3');
  gm.joinTeam({ code, teamName: 'Les Loups', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's4');

  const state4 = gm.getPublicState(code);
  assert.equal(state4.settings.questionsPerTheme, 5);
  assert.deepEqual(state4.teams.find((t) => t.id === t1.teamId)?.members, []);
  assert.deepEqual(state4.teams.find((t) => t.id === t2.teamId)?.members, []);

  // Removing a team recalculates automatically (4 -> 3 teams => 4 questions)
  gm.removeTeam(code, masterToken, t3.teamId);
  assert.equal(gm.getPublicState(code).settings.questionsPerTheme, 4);
  gm.closeGame(code, masterToken);
});

test('connectDisplay returns sanitized state without answer leak and remoteConnected tracks phone remote', () => {
  const gm = new GameManager({ snapshotPath: null });
  const { code, masterToken } = gm.createGame('legacy-socket');

  gm.joinTeam({ code, teamName: 'Alpha', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  gm.joinTeam({ code, teamName: 'Beta', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');

  const displayInitial = gm.connectDisplay(code, masterToken, 'tv-display-1');
  assert.equal(displayInitial.remoteConnected, false);
  assert.equal('masterQuestionAnswerIndex' in displayInitial, false);

  const remoteState = gm.connectRemote(code, masterToken, 'phone-remote-1');
  assert.equal(remoteState.remoteConnected, true);

  gm.startGame(code, masterToken);
  gm.launchNextQuestion(code, masterToken);

  const displayDuringQ = gm.connectDisplay(code, masterToken, 'tv-display-1');
  const masterDuringQ = gm.getMasterState(code);
  assert.equal(displayDuringQ.remoteConnected, true);
  assert.equal('masterQuestionAnswerIndex' in displayDuringQ, false);
  assert.equal('correctIndex' in (displayDuringQ.currentQuestion || {}), false);
  assert.equal(typeof masterDuringQ.masterQuestionAnswerIndex, 'number');

  const disconnected = gm.handleSocketDisconnect('phone-remote-1');
  assert.ok(disconnected.some((d) => d.code === code && d.role === 'remote'));
  assert.equal(gm.getPublicState(code).remoteConnected, false);

  gm.closeGame(code, masterToken);
});

test('scoreQuestion doubles base and speed bonus with pointMultiplier=2 and ignores it on battles', () => {
  const q = QUESTION_BANK[0];
  const teams = [
    { id: 't1', name: 'Alpha' },
    { id: 't2', name: 'Beta' },
    { id: 't3', name: 'Gamma' },
  ];
  const answers = new Map([
    ['t1', { teamId: 't1', teamName: 'Alpha', selectedIndex: q.correctIndex, receivedAt: 1000, responseMs: 3000 }],
    ['t2', { teamId: 't2', teamName: 'Beta', selectedIndex: q.correctIndex, receivedAt: 1000, responseMs: 3000 }],
    ['t3', { teamId: 't3', teamName: 'Gamma', selectedIndex: (q.correctIndex + 1) % 4, receivedAt: 900, responseMs: 400 }],
  ]);

  const doubled = scoreQuestion(q, teams, answers, {
    speedBonusEnabled: true,
    isBattle: false,
    questionDurationMs: 30_000,
    pointMultiplier: 2,
  });
  const r1 = doubled.find((r) => r.teamId === 't1')!;
  const r2 = doubled.find((r) => r.teamId === 't2')!;
  const r3 = doubled.find((r) => r.teamId === 't3')!;

  assert.equal(r1.pointMultiplier, 2);
  assert.equal(r1.basePoints, 200);
  assert.equal(r1.speedBonus, 180);
  assert.equal(r1.totalEarned, 380);
  assert.equal(r2.pointMultiplier, 2);
  assert.equal(r2.basePoints, 200);
  assert.equal(r2.speedBonus, 178);
  assert.ok(r1.totalEarned > r2.totalEarned);
  assert.equal(r3.totalEarned, 0);

  const battle = scoreQuestion(q, teams, answers, {
    speedBonusEnabled: true,
    isBattle: true,
    questionDurationMs: 30_000,
    pointMultiplier: 2,
  });
  assert.ok(battle.every((r) => r.pointMultiplier === 1 && r.totalEarned === 0));
});

test('computeSpecialAwards picks best streak and best predictor with tiebreakers and omits zeros', () => {
  const empty = computeSpecialAwards([
    {
      id: 't1',
      name: 'Alpha',
      avatar: DEFAULT_AVATAR,
      clan: DEFAULT_CLAN,
      score: 100,
      totalCorrectCount: 1,
      totalResponseMs: 1000,
      bestStreak: 0,
      predictionHits: 0,
      joinedAt: 1,
    },
  ]);
  assert.deepEqual(empty, []);

  const awards = computeSpecialAwards([
    {
      id: 't1',
      name: 'Alpha',
      avatar: DEFAULT_AVATAR,
      clan: DEFAULT_CLAN,
      score: 500,
      totalCorrectCount: 4,
      totalResponseMs: 4000,
      bestStreak: 3,
      predictionHits: 1,
      joinedAt: 1,
    },
    {
      id: 't2',
      name: 'Beta',
      avatar: DEFAULT_AVATAR,
      clan: DEFAULT_CLAN,
      score: 300,
      totalCorrectCount: 4,
      totalResponseMs: 2500,
      bestStreak: 3,
      predictionHits: 2,
      joinedAt: 2,
    },
    {
      id: 't3',
      name: 'Gamma',
      avatar: DEFAULT_AVATAR,
      clan: DEFAULT_CLAN,
      score: 200,
      totalCorrectCount: 2,
      totalResponseMs: 3000,
      bestStreak: 1,
      predictionHits: 0,
      joinedAt: 3,
    },
  ]);

  assert.equal(awards.length, 2);
  const streak = awards.find((a) => a.id === 'best_streak')!;
  const predictor = awards.find((a) => a.id === 'best_predictor')!;
  assert.equal(streak.teamId, 't2');
  assert.equal(streak.valueLabel, '3 bonnes d’affilée');
  assert.equal(predictor.teamId, 't2');
  assert.equal(predictor.valueLabel, '2 bons pronostics');
});

test('GameManager arms/resets Points x2, tracks streaks, and publishes final specialAwards', () => {
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-x2');
  const t1 = gm.joinTeam({ code, teamName: 'Flamme', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  const t2 = gm.joinTeam({ code, teamName: 'Éclair', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');

  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionTimerSeconds: 20,
    speedBonusEnabled: true,
  });
  gm.startGame(code, masterToken);

  assert.equal(gm.getPublicState(code).nextQuestionDoublePoints, false);
  gm.setNextQuestionDoublePoints(code, masterToken, true);
  assert.equal(gm.getPublicState(code).nextQuestionDoublePoints, true);

  // Cancel and re-arm check
  gm.setNextQuestionDoublePoints(code, masterToken, false);
  assert.equal(gm.getPublicState(code).nextQuestionDoublePoints, false);
  gm.setNextQuestionDoublePoints(code, masterToken, true);

  // Launch Q1 (×2)
  gm.launchNextQuestion(code, masterToken);
  const q1State = gm.getPublicState(code);
  assert.equal(q1State.nextQuestionDoublePoints, false);
  assert.equal(q1State.currentQuestion?.pointMultiplier, 2);
  assert.equal(q1State.currentQuestion?.basePoints, 200);

  const q1Correct = QUESTION_BANK.find((q) => q.id === q1State.currentQuestion!.id)!.correctIndex;
  gm.submitAnswer(code, t1.teamToken, q1State.currentQuestion!.id, q1Correct);
  gm.submitAnswer(code, t2.teamToken, q1State.currentQuestion!.id, (q1Correct + 1) % 4);

  const afterQ1 = gm.getPublicState(code);
  const t1AfterQ1 = afterQ1.teams.find((t) => t.id === t1.teamId)!;
  const t2AfterQ1 = afterQ1.teams.find((t) => t.id === t2.teamId)!;
  assert.ok(t1AfterQ1.score >= 200);
  assert.equal(t1AfterQ1.currentStreak, 1);
  assert.equal(t1AfterQ1.bestStreak, 1);
  assert.equal(t2AfterQ1.currentStreak, 0);
  assert.equal(t2AfterQ1.bestStreak, 0);

  // Launch Q2 (normal ×1)
  gm.launchNextQuestion(code, masterToken);
  const q2State = gm.getPublicState(code);
  assert.equal(q2State.currentQuestion?.pointMultiplier, 1);
  const q2Correct = QUESTION_BANK.find((q) => q.id === q2State.currentQuestion!.id)!.correctIndex;
  gm.submitAnswer(code, t1.teamToken, q2State.currentQuestion!.id, q2Correct);
  gm.submitAnswer(code, t2.teamToken, q2State.currentQuestion!.id, q2Correct);

  const afterQ2 = gm.getPublicState(code);
  assert.equal(afterQ2.teams.find((t) => t.id === t1.teamId)!.currentStreak, 2);
  assert.equal(afterQ2.teams.find((t) => t.id === t1.teamId)!.bestStreak, 2);

  // Launch Q3: t1 misses -> currentStreak resets to 0, bestStreak stays 2
  gm.launchNextQuestion(code, masterToken);
  const q3State = gm.getPublicState(code);
  const q3Correct = QUESTION_BANK.find((q) => q.id === q3State.currentQuestion!.id)!.correctIndex;
  gm.submitAnswer(code, t1.teamToken, q3State.currentQuestion!.id, (q3Correct + 1) % 4);
  gm.submitAnswer(code, t2.teamToken, q3State.currentQuestion!.id, q3Correct);

  const afterQ3 = gm.getPublicState(code);
  assert.equal(afterQ3.teams.find((t) => t.id === t1.teamId)!.currentStreak, 0);
  assert.equal(afterQ3.teams.find((t) => t.id === t1.teamId)!.bestStreak, 2);
  assert.equal(afterQ3.teams.find((t) => t.id === t2.teamId)!.currentStreak, 2);
  assert.equal(afterQ3.teams.find((t) => t.id === t2.teamId)!.bestStreak, 2);

  const streakAward = afterQ3.specialAwards.find((a) => a.id === 'best_streak');
  assert.ok(streakAward);
  assert.equal(streakAward.valueLabel, '2 bonnes d’affilée');

  gm.finishGame(code, masterToken);
  const exported = gm.exportResults(code, masterToken);
  assert.equal(exported.podium[0].bestStreak, 2);
  gm.closeGame(code, masterToken);
});

test('validation folds accents, punctuation, emojis and zero-width chars to block lookalike duplicates', () => {
  assert.equal(normalizeTeamNameKey('Les Étoiles !'), normalizeTeamNameKey('les etoiles'));
  assert.equal(normalizeTeamNameKey('Les\u200B Sapins 🔥'), normalizeTeamNameKey('Les Sapins'));
  assert.equal(normalizeTeamNameKey('Café-Crème'), normalizeTeamNameKey('cafe creme'));

  const ok = joinTeamSchema.safeParse({
    code: 'ABCDEF',
    teamName: 'Les\u200B Étoiles 🔥',
    avatar: DEFAULT_AVATAR,
    clan: DEFAULT_CLAN,
  });
  assert.equal(ok.success, true);
  if (ok.success) {
    assert.equal(ok.data.teamName, 'Les Étoiles 🔥');
  }

  const emojiOnly = joinTeamSchema.safeParse({
    code: 'ABCDEF',
    teamName: '🔥🔥🔥',
    avatar: DEFAULT_AVATAR,
    clan: DEFAULT_CLAN,
  });
  assert.equal(emojiOnly.success, false);

  const gm = new GameManager({ snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-norm');
  gm.joinTeam({ code, teamName: 'Les Étoiles 🔥', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  assert.throws(
    () => gm.joinTeam({ code, teamName: 'les etoiles!', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2'),
    (err: unknown) => err instanceof GameError && err.code === 'DUPLICATE_NAME'
  );
  gm.closeGame(code, masterToken);
});

test('togglePause freezes active question timer, blocks answers while paused, and resumes cleanly', () => {
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-pause');
  const t1 = gm.joinTeam({ code, teamName: 'Alpha', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  gm.joinTeam({ code, teamName: 'Beta', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');

  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionTimerSeconds: 15,
  });
  gm.startGame(code, masterToken);
  gm.launchNextQuestion(code, masterToken);

  const paused = gm.togglePause(code, masterToken);
  assert.equal(paused.paused, true);
  const pausedState = gm.getPublicState(code);
  assert.equal(pausedState.paused, true);
  assert.equal(pausedState.currentQuestion?.endsAt, null);
  assert.ok((pausedState.pausedRemainingMs ?? 0) >= 1000);

  const qId = pausedState.currentQuestion!.id;
  assert.throws(
    () => gm.submitAnswer(code, t1.teamToken, qId, 0),
    (err: unknown) => err instanceof GameError && err.code === 'GAME_PAUSED'
  );

  const resumed = gm.togglePause(code, masterToken);
  assert.equal(resumed.paused, false);
  const resumedState = gm.getPublicState(code);
  assert.equal(resumedState.paused, false);
  assert.ok(resumedState.currentQuestion?.endsAt);

  gm.closeGame(code, masterToken);
});

test('skipQuestion preserves scores and streaks and marks result as skipped', () => {
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-skip');
  const t1 = gm.joinTeam({ code, teamName: 'Alpha', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  const t2 = gm.joinTeam({ code, teamName: 'Beta', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');

  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionTimerSeconds: 20,
  });
  gm.startGame(code, masterToken);

  // Q1: t1 builds a streak of 1
  gm.launchNextQuestion(code, masterToken);
  const q1Id = gm.getPublicState(code).currentQuestion!.id;
  const q1Correct = QUESTION_BANK.find((q) => q.id === q1Id)!.correctIndex;
  gm.submitAnswer(code, t1.teamToken, q1Id, q1Correct);
  gm.submitAnswer(code, t2.teamToken, q1Id, (q1Correct + 1) % 4);
  const scoreBeforeSkip = gm.getPublicState(code).teams.find((t) => t.id === t1.teamId)!.score;
  assert.equal(gm.getPublicState(code).teams.find((t) => t.id === t1.teamId)!.currentStreak, 1);

  // Q2: skipped
  gm.launchNextQuestion(code, masterToken);
  gm.skipQuestion(code, masterToken);
  const afterSkip = gm.getPublicState(code);
  assert.equal(afterSkip.phase, 'QUESTION_REVEALED');
  assert.equal(afterSkip.closedReason, 'skipped');
  assert.ok(afterSkip.lastQuestionResults);
  assert.ok(afterSkip.lastQuestionResults.every((r) => r.skipped === true && r.totalEarned === 0));
  const t1AfterSkip = afterSkip.teams.find((t) => t.id === t1.teamId)!;
  assert.equal(t1AfterSkip.score, scoreBeforeSkip);
  assert.equal(t1AfterSkip.currentStreak, 1);

  gm.closeGame(code, masterToken);
});

test('adjustTeamScore clamps at zero, records adjustment toast, and refreshes rankings', () => {
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-adjust');
  const t1 = gm.joinTeam({ code, teamName: 'Alpha', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  const t2 = gm.joinTeam({ code, teamName: 'Beta', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');

  const plus = gm.adjustTeamScore(code, masterToken, t2.teamId, 150);
  assert.equal(plus.delta, 150);
  assert.equal(plus.newScore, 150);
  assert.equal(gm.getPublicState(code).teams.find((t) => t.id === t2.teamId)!.rank, 1);
  assert.equal(gm.getPublicState(code).lastScoreAdjustment?.teamId, t2.teamId);

  const clamped = gm.adjustTeamScore(code, masterToken, t1.teamId, -200);
  assert.equal(clamped.delta, 0);
  assert.equal(clamped.newScore, 0);
  gm.closeGame(code, masterToken);
});

test('latecomers can join mid-game when host reopens registration and are counted immediately', () => {
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-late');
  gm.joinTeam({ code, teamName: 'Alpha', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  gm.joinTeam({ code, teamName: 'Beta', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');
  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionTimerSeconds: 20,
  });
  gm.startGame(code, masterToken);
  gm.launchNextQuestion(code, masterToken);

  assert.equal(gm.getPublicState(code).expectedAnswerCount, 2);
  gm.setRegistrationOpen(code, masterToken, true);
  const late = gm.joinTeam({ code, teamName: 'Gamma', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's3');
  const afterJoin = gm.getPublicState(code);
  assert.equal(afterJoin.expectedAnswerCount, 3);
  assert.equal(afterJoin.teams.find((t) => t.id === late.teamId)?.joinedLate, true);
  gm.closeGame(code, masterToken);
});

test('removing a battle finalist safely aborts battle back to THEME_LEADERBOARD and clears double points', () => {
  const gm = new GameManager({ autoRevealDelayMs: 0, snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-battle-rm');
  const t1 = gm.joinTeam({ code, teamName: 'Alpha', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
  const t2 = gm.joinTeam({ code, teamName: 'Beta', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');
  gm.joinTeam({ code, teamName: 'Gamma', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's3');
  gm.updateSettings(code, masterToken, {
    selectedThemeIds: ['geographie'],
    questionTimerSeconds: 20,
  });
  gm.startGame(code, masterToken);
  gm.launchNextQuestion(code, masterToken);
  gm.skipQuestion(code, masterToken);
  gm.setNextQuestionDoublePoints(code, masterToken, true);
  gm.showThemeLeaderboard(code, masterToken);
  gm.startBattlePredictions(code, masterToken);
  assert.equal(gm.getPublicState(code).phase, 'PREDICTION_OPEN');
  assert.equal(gm.getPublicState(code).nextQuestionDoublePoints, false);

  gm.removeTeam(code, masterToken, t1.teamId);
  const afterRemove = gm.getPublicState(code);
  assert.equal(afterRemove.phase, 'THEME_LEADERBOARD');
  assert.equal(afterRemove.battle, null);
  assert.ok(afterRemove.teams.some((t) => t.id === t2.teamId));
  gm.closeGame(code, masterToken);
});

test('atomic snapshot persistence restores active game state paused safely across restart', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-battle-snap-'));
  const snapPath = path.join(tmpDir, 'games-snapshot.json');
  try {
    const gm1 = new GameManager({ autoRevealDelayMs: 0, snapshotPath: snapPath });
    const { code, masterToken } = gm1.createGame('master-snap');
    const t1 = gm1.joinTeam({ code, teamName: 'Soleil', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's1');
    gm1.joinTeam({ code, teamName: 'Lune', avatar: DEFAULT_AVATAR, clan: DEFAULT_CLAN }, 's2');
    gm1.updateSettings(code, masterToken, {
      selectedThemeIds: ['geographie'],
      questionTimerSeconds: 25,
    });
    gm1.startGame(code, masterToken);
    gm1.launchNextQuestion(code, masterToken);
    gm1.adjustTeamScore(code, masterToken, t1.teamId, 120);
    gm1.flushSnapshot();
    gm1.dispose();

    const gm2 = new GameManager({ autoRevealDelayMs: 0, snapshotPath: snapPath });
    const restored = gm2.getPublicState(code);
    assert.equal(restored.phase, 'QUESTION_ACTIVE');
    assert.equal(restored.paused, true);
    assert.equal(restored.teams.find((t) => t.id === t1.teamId)?.score, 120);
    gm2.dispose();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('joinTeamSchema accepts safe raster avatar photoDataUrl and blocks SVG XSS or oversized payloads', () => {
  const validPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  const accepted = joinTeamSchema.safeParse({
    code: 'ABCDEF',
    teamName: 'Les Grimaces',
    avatar: { ...DEFAULT_AVATAR, photoDataUrl: validPng },
    clan: DEFAULT_CLAN,
  });
  assert.equal(accepted.success, true);

  const svgRejected = joinTeamSchema.safeParse({
    code: 'ABCDEF',
    teamName: 'Les Grimaces',
    avatar: { ...DEFAULT_AVATAR, photoDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' },
    clan: DEFAULT_CLAN,
  });
  assert.equal(svgRejected.success, false);

  const urlRejected = joinTeamSchema.safeParse({
    code: 'ABCDEF',
    teamName: 'Les Grimaces',
    avatar: { ...DEFAULT_AVATAR, photoDataUrl: 'https://example.com/photo.jpg' },
    clan: DEFAULT_CLAN,
  });
  assert.equal(urlRejected.success, false);

  const oversizedRejected = joinTeamSchema.safeParse({
    code: 'ABCDEF',
    teamName: 'Les Grimaces',
    avatar: { ...DEFAULT_AVATAR, photoDataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(130_000) },
    clan: DEFAULT_CLAN,
  });
  assert.equal(oversizedRejected.success, false);

  const gm = new GameManager({ snapshotPath: null });
  const { code, masterToken } = gm.createGame('master-photo');
  gm.joinTeam(
    {
      code,
      teamName: 'Les Grimaces',
      avatar: { ...DEFAULT_AVATAR, photoDataUrl: validPng },
      clan: DEFAULT_CLAN,
    },
    's1'
  );
  const state = gm.getPublicState(code);
  assert.equal(state.teams[0].avatar.photoDataUrl, validPng);
  gm.closeGame(code, masterToken);
});



