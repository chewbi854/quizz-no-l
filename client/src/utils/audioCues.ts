import type { PublicTeam } from '../../../shared/types.ts';

export interface CountdownTickSpec {
  intervalMs: number;
  pitchHz: number;
  gain: number;
  urgent: boolean;
}

export interface OvertakeCueInfo {
  hasOvertake: boolean;
  newLeader: boolean;
  maxJump: number;
}

/**
 * Computes the accelerating TV-quiz countdown tick schedule for the final 5 seconds.
 * Returns null outside the final 5s window or once the timer has expired.
 */
export function getCountdownTickSpec(remainingMs: number): CountdownTickSpec | null {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0 || remainingMs > 5000) {
    return null;
  }
  if (remainingMs <= 1500) {
    return { intervalMs: 250, pitchHz: 1420, gain: 0.1, urgent: true };
  }
  if (remainingMs <= 3000) {
    return { intervalMs: 500, pitchHz: 1120, gain: 0.085, urgent: true };
  }
  return { intervalMs: 1000, pitchHz: 880, gain: 0.07, urgent: false };
}

/**
 * Detects whether any visible team in the Top N climbed rank compared to the previous question.
 */
export function detectLeaderboardOvertake(
  teams: Pick<PublicTeam, 'rank' | 'previousRank'>[],
  maxVisible = 4
): OvertakeCueInfo {
  let hasOvertake = false;
  let newLeader = false;
  let maxJump = 0;

  for (const team of teams) {
    if (team.rank <= 0 || team.rank > maxVisible) continue;
    if (team.previousRank <= 0) continue;

    const jump = team.previousRank - team.rank;
    if (jump > 0) {
      hasOvertake = true;
      if (jump > maxJump) maxJump = jump;
      if (team.rank === 1) newLeader = true;
    }
  }

  return { hasOvertake, newLeader, maxJump };
}
