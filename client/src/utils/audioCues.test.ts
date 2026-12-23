import assert from 'node:assert/strict';
import test from 'node:test';
import { detectLeaderboardOvertake, getCountdownTickSpec } from './audioCues.ts';

test('getCountdownTickSpec stays silent above 5s and accelerates through the final 5 seconds', () => {
  assert.equal(getCountdownTickSpec(12000), null);
  assert.equal(getCountdownTickSpec(5001), null);
  assert.equal(getCountdownTickSpec(0), null);
  assert.equal(getCountdownTickSpec(-300), null);

  const slow = getCountdownTickSpec(4800)!;
  const medium = getCountdownTickSpec(2600)!;
  const fast = getCountdownTickSpec(1100)!;

  assert.equal(slow.intervalMs, 1000);
  assert.equal(medium.intervalMs, 500);
  assert.equal(fast.intervalMs, 250);
  assert.ok(slow.pitchHz < medium.pitchHz && medium.pitchHz < fast.pitchHz);
  assert.equal(slow.urgent, false);
  assert.equal(medium.urgent, true);
  assert.equal(fast.urgent, true);
});

test('detectLeaderboardOvertake detects Top 4 climbs and new 1st-place takeovers', () => {
  // No previous ranks yet (first question)
  assert.deepEqual(
    detectLeaderboardOvertake([
      { rank: 1, previousRank: 0 },
      { rank: 2, previousRank: 0 },
    ]),
    { hasOvertake: false, newLeader: false, maxJump: 0 }
  );

  // Ranks unchanged
  assert.deepEqual(
    detectLeaderboardOvertake([
      { rank: 1, previousRank: 1 },
      { rank: 2, previousRank: 2 },
    ]),
    { hasOvertake: false, newLeader: false, maxJump: 0 }
  );

  // Climb from 3rd to 2nd (not new leader)
  assert.deepEqual(
    detectLeaderboardOvertake([
      { rank: 1, previousRank: 1 },
      { rank: 2, previousRank: 3 },
      { rank: 3, previousRank: 2 },
    ]),
    { hasOvertake: true, newLeader: false, maxJump: 1 }
  );

  // Climb from 4th to 1st (new leader, jump of 3)
  assert.deepEqual(
    detectLeaderboardOvertake([
      { rank: 1, previousRank: 4 },
      { rank: 2, previousRank: 1 },
    ]),
    { hasOvertake: true, newLeader: true, maxJump: 3 }
  );

  // Climb completely outside Top 4 should not trigger Top 4 overtake sound
  assert.deepEqual(
    detectLeaderboardOvertake([
      { rank: 5, previousRank: 7 },
    ]),
    { hasOvertake: false, newLeader: false, maxJump: 0 }
  );
});
