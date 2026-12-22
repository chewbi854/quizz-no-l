import type { PublicTeam } from '../../../shared/types.ts';

export function formatRankFr(rank: number): string {
  if (rank === 1) return '1re';
  return `${rank}e`;
}

export interface GapSummary {
  label: string;
  isLeader: boolean;
  isTied: boolean;
  gapPoints: number;
  otherTeamName: string | null;
}

export function describeRankStanding(me: PublicTeam, teams: PublicTeam[]): GapSummary {
  const ordered = [...teams].sort((a, b) => a.rank - b.rank);
  if (me.rank <= 1) {
    const second = ordered.find((t) => t.id !== me.id);
    if (!second) {
      return {
        label: 'Tu es en tête !',
        isLeader: true,
        isTied: false,
        gapPoints: 0,
        otherTeamName: null,
      };
    }
    const lead = me.score - second.score;
    return {
      label:
        lead > 0
          ? `+${lead} pt${lead > 1 ? 's' : ''} d’avance sur ${second.name}`
          : `À égalité en tête avec ${second.name}`,
      isLeader: true,
      isTied: lead === 0,
      gapPoints: lead,
      otherTeamName: second.name,
    };
  }

  const ahead = ordered.find((t) => t.rank === me.rank - 1) ?? ordered[0];
  if (!ahead || ahead.id === me.id) {
    return {
      label: '',
      isLeader: false,
      isTied: false,
      gapPoints: 0,
      otherTeamName: null,
    };
  }

  const gap = Math.max(0, ahead.score - me.score);
  return {
    label:
      gap > 0
        ? `à ${gap} pt${gap > 1 ? 's' : ''} derrière ${ahead.name}`
        : `à égalité avec ${ahead.name}`,
    isLeader: false,
    isTied: gap === 0,
    gapPoints: gap,
    otherTeamName: ahead.name,
  };
}
