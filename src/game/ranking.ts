export type RankTierId = 'bronze' | 'prata' | 'ouro';

export interface RankTitleTier {
  id: string;
  rangeLabel: string;
  title: string;
  tierId: RankTierId;
  minPoints: number;
  maxPoints: number;
  color: string;
}

export const RANK_TITLE_LADDER: readonly RankTitleTier[] = [
  {
    id: 'bronze_5_3',
    rangeLabel: 'Bronze 5 – 3',
    title: 'Marmota',
    tierId: 'bronze',
    minPoints: 0,
    maxPoints: 299,
    color: '#CD8B52',
  },
  {
    id: 'bronze_2_1',
    rangeLabel: 'Bronze 2 – 1',
    title: 'Davi',
    tierId: 'bronze',
    minPoints: 300,
    maxPoints: 499,
    color: '#E2A36B',
  },
  {
    id: 'prata_5_3',
    rangeLabel: 'Prata 5 – 3',
    title: 'El Sharex',
    tierId: 'prata',
    minPoints: 500,
    maxPoints: 799,
    color: '#CBD5E1',
  },
  {
    id: 'prata_2_1',
    rangeLabel: 'Prata 2 – 1',
    title: 'Bina',
    tierId: 'prata',
    minPoints: 800,
    maxPoints: 999,
    color: '#E2E8F0',
  },
  {
    id: 'ouro_5_3',
    rangeLabel: 'Ouro 5 – 3',
    title: 'Orelha',
    tierId: 'ouro',
    minPoints: 1000,
    maxPoints: 1299,
    color: '#F5C451',
  },
  {
    id: 'ouro_2',
    rangeLabel: 'Ouro 2',
    title: 'Abestado',
    tierId: 'ouro',
    minPoints: 1300,
    maxPoints: 1399,
    color: '#FBBF24',
  },
  {
    id: 'ouro_1',
    rangeLabel: 'Ouro 1',
    title: 'Bolinha',
    tierId: 'ouro',
    minPoints: 1400,
    maxPoints: 1500,
    color: '#FDE047',
  },
] as const;

export interface RankInfo {
  tierId: RankTierId;
  tierName: 'Bronze' | 'Prata' | 'Ouro';
  division: 1 | 2 | 3 | 4 | 5;
  label: string;
  title: string;
  pointsInDivision: number;
  totalPoints: number;
  isMaxRank: boolean;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

export const POINTS_PER_DIVISION = 100;
/**
 * Divisions:
 * 0..4   = Bronze 5, 4, 3, 2, 1  (0..499 pts)
 * 5..9   = Prata  5, 4, 3, 2, 1  (500..999 pts)
 * 10..14 = Ouro   5, 4, 3, 2, 1  (1000..1500 pts, max Ouro 1 with 100 pts)
 */
export const TOTAL_DIVISIONS = 15;
export const MAX_RANK_POINTS = TOTAL_DIVISIONS * POINTS_PER_DIVISION; // 1500 = Ouro 1 (100/100)

export function clampRankPoints(points: number): number {
  if (!Number.isFinite(points)) return 0;
  return Math.max(0, Math.min(MAX_RANK_POINTS, Math.round(points)));
}

export function getTitleForTierDivision(
  tierId: RankTierId,
  division: 1 | 2 | 3 | 4 | 5
): string {
  if (tierId === 'bronze') {
    return division >= 3 ? 'Marmota' : 'Davi';
  }
  if (tierId === 'prata') {
    return division >= 3 ? 'El Sharex' : 'Bina';
  }
  if (division >= 3) return 'Orelha';
  if (division === 2) return 'Abestado';
  return 'Bolinha';
}

export function getRankInfo(rawPoints: number): RankInfo {
  const totalPoints = clampRankPoints(rawPoints);

  // Max rank cap: Ouro 1 with 100 pts
  if (totalPoints >= MAX_RANK_POINTS) {
    return {
      tierId: 'ouro',
      tierName: 'Ouro',
      division: 1,
      label: 'Ouro 1',
      title: 'Bolinha',
      pointsInDivision: 100,
      totalPoints,
      isMaxRank: true,
      color: '#F5C451',
      bgClass: 'bg-amber-500/15',
      borderClass: 'border-amber-400/50',
      textClass: 'text-amber-300',
    };
  }

  const divIndex = Math.floor(totalPoints / POINTS_PER_DIVISION); // 0..14
  const pointsInDivision = totalPoints % POINTS_PER_DIVISION; // 0..99
  const tierIdx = Math.floor(divIndex / 5); // 0=Bronze, 1=Prata, 2=Ouro
  const division = (5 - (divIndex % 5)) as 1 | 2 | 3 | 4 | 5;

  if (tierIdx === 0) {
    return {
      tierId: 'bronze',
      tierName: 'Bronze',
      division,
      label: `Bronze ${division}`,
      title: getTitleForTierDivision('bronze', division),
      pointsInDivision,
      totalPoints,
      isMaxRank: false,
      color: '#CD8B52',
      bgClass: 'bg-orange-900/25',
      borderClass: 'border-orange-500/45',
      textClass: 'text-orange-300',
    };
  }

  if (tierIdx === 1) {
    return {
      tierId: 'prata',
      tierName: 'Prata',
      division,
      label: `Prata ${division}`,
      title: getTitleForTierDivision('prata', division),
      pointsInDivision,
      totalPoints,
      isMaxRank: false,
      color: '#CBD5E1',
      bgClass: 'bg-slate-400/15',
      borderClass: 'border-slate-300/45',
      textClass: 'text-slate-200',
    };
  }

  return {
    tierId: 'ouro',
    tierName: 'Ouro',
    division,
    label: `Ouro ${division}`,
    title: getTitleForTierDivision('ouro', division),
    pointsInDivision,
    totalPoints,
    isMaxRank: division === 1 && pointsInDivision >= 100,
    color: '#F5C451',
    bgClass: 'bg-amber-500/15',
    borderClass: 'border-amber-400/50',
    textClass: 'text-amber-300',
  };
}

export function getRankTitle(rawPoints: number): string {
  return getRankInfo(rawPoints).title;
}

export function formatRankShort(rawPoints: number): string {
  const info = getRankInfo(rawPoints);
  return `${info.label} · ${info.pointsInDivision} pts`;
}

export function computePlacementPointsDelta(placement: number): number {
  const clamped = Math.max(1, Math.min(8, Math.round(placement)));
  const table: Record<number, number> = {
    1: 35,
    2: 25,
    3: 15,
    4: 8,
    5: -8,
    6: -15,
    7: -22,
    8: -30,
  };
  return table[clamped] ?? 0;
}
