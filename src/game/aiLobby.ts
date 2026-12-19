import {
  CHAMPION_MAP,
  CHAMPIONS,
  computePlayerDefeatDamage,
  getRandomCompletedItem,
  getStageLabel,
  MAX_PLAYER_LEVEL,
  RIVAL_PROFILES,
  SHOP_ODDS,
  TRAITS,
} from './data';
import {
  ActiveTraitSummary,
  Difficulty,
  ItemId,
  RivalPlayer,
  RivalUnitBlueprint,
  TraitId,
} from './types';

export function computeActiveTraits(champIds: string[]): ActiveTraitSummary[] {
  const uniqueIds = Array.from(new Set(champIds));
  const counts: Partial<Record<TraitId, number>> = {};

  for (const id of uniqueIds) {
    const def = CHAMPION_MAP[id];
    if (!def || def.isNeutral) continue;
    for (const trait of def.traits) {
      counts[trait] = (counts[trait] ?? 0) + 1;
    }
  }

  const summaries: ActiveTraitSummary[] = [];
  for (const [traitKey, count] of Object.entries(counts) as Array<[TraitId, number]>) {
    const trait = TRAITS[traitKey];
    if (!trait) continue;

    let activeTier: ActiveTraitSummary['activeTier'] = 'none';
    let activeBreakpoint = 0;
    let nextBreakpoint: number | null = trait.breakpoints[0]?.count ?? null;

    for (let i = 0; i < trait.breakpoints.length; i++) {
      const bp = trait.breakpoints[i];
      if (count >= bp.count) {
        activeTier = bp.tier;
        activeBreakpoint = bp.count;
        nextBreakpoint = trait.breakpoints[i + 1]?.count ?? null;
      }
    }

    summaries.push({
      trait,
      count,
      activeTier,
      activeBreakpoint,
      nextBreakpoint,
    });
  }

  const tierRank: Record<ActiveTraitSummary['activeTier'], number> = {
    prismatic: 4,
    gold: 3,
    silver: 2,
    bronze: 1,
    none: 0,
  };
  summaries.sort((a, b) => {
    const diff = tierRank[b.activeTier] - tierRank[a.activeTier];
    if (diff !== 0) return diff;
    if (b.count !== a.count) return b.count - a.count;
    return a.trait.name.localeCompare(b.trait.name);
  });

  return summaries;
}

/**
 * Rolls shop champions strictly from tiers unlocked at the player's current level
 * (SHOP_ODDS[level][tier - 1] > 0) and excludes any champion already owned at 3 stars.
 * When divineOnly is true (every 4th roll with Divino synergy active),
 * every rolled slot comes from eligible unlocked non-3★ Divino champions
 * (falling back to unlocked non-3★ general champions only if all unlocked Divinos are already 3★).
 */
export function rollShopChampions(
  level: number,
  count = 5,
  divineOnly = false,
  excludedChampIds: ReadonlySet<string> = new Set(),
  unlockedSpecialChamps: ReadonlySet<string> = new Set()
): Array<string | null> {
  const odds = SHOP_ODDS[Math.min(MAX_PLAYER_LEVEL, Math.max(1, level))] ?? SHOP_ODDS[1];

  const buildEligibleByCost = (pool: typeof CHAMPIONS): Record<number, typeof CHAMPIONS> => {
    const byCost: Record<number, typeof CHAMPIONS> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    for (const c of pool) {
      // Strictly require tier unlocked by current level, special unlock met, and champion not yet 3 stars
      if (odds[c.cost - 1] <= 0) continue;
      if (c.requiresUnlock && !unlockedSpecialChamps.has(c.id)) continue;
      if (excludedChampIds.has(c.id)) continue;
      byCost[c.cost].push(c);
    }
    return byCost;
  };

  let byCost = divineOnly
    ? buildEligibleByCost(CHAMPIONS.filter((c) => c.traits.includes('divino')))
    : buildEligibleByCost(CHAMPIONS);

  let validTierOdds = [0, 1, 2, 3, 4].map((idx) =>
    byCost[idx + 1].length > 0 ? odds[idx] : 0
  );
  let totalOddsWeight = validTierOdds.reduce((sum, w) => sum + w, 0);

  // If all unlocked Divino champions are already 3★, never leak locked tiers or 3★ copies:
  // fall back to unlocked non-3★ champions from the general pool.
  if (divineOnly && totalOddsWeight <= 0) {
    byCost = buildEligibleByCost(CHAMPIONS);
    validTierOdds = [0, 1, 2, 3, 4].map((idx) =>
      byCost[idx + 1].length > 0 ? odds[idx] : 0
    );
    totalOddsWeight = validTierOdds.reduce((sum, w) => sum + w, 0);
  }

  // If literally every unlocked champion is already 3★, leave slots empty
  if (totalOddsWeight <= 0) {
    return Array.from({ length: count }, () => null);
  }

  const rolled: Array<string | null> = [];
  for (let i = 0; i < count; i++) {
    const r = Math.random() * totalOddsWeight;
    let acc = 0;
    let chosenCost = 1;
    for (let costIdx = 0; costIdx < 5; costIdx++) {
      acc += validTierOdds[costIdx];
      if (r <= acc && validTierOdds[costIdx] > 0) {
        chosenCost = costIdx + 1;
        break;
      }
    }

    const pool = byCost[chosenCost];
    if (!pool || pool.length === 0) {
      rolled.push(null);
      continue;
    }

    const picked = pool[Math.floor(Math.random() * pool.length)];
    rolled.push(picked.id);
  }
  return rolled;
}

export function createInitialLobby(playerName = 'Você'): RivalPlayer[] {
  const human: RivalPlayer = {
    id: 'human',
    name: playerName,
    isHuman: true,
    hp: 100,
    maxHp: 100,
    level: 2,
    streak: 0,
    gold: 6,
    eliminated: false,
    preferredTraits: [],
    accentColor: '#D4A853',
    board: [],
  };

  const rivals: RivalPlayer[] = RIVAL_PROFILES.map((profile) => ({
    id: profile.id,
    name: profile.name,
    isHuman: false,
    hp: 100,
    maxHp: 100,
    level: 2,
    streak: 0,
    gold: 6,
    eliminated: false,
    preferredTraits: profile.preferredTraits,
    accentColor: profile.accentColor,
    board: generateRivalBoard(1, 2, profile.preferredTraits, 'padrao'),
  }));

  return [human, ...rivals];
}

function randomCompletedItem(): ItemId {
  return getRandomCompletedItem();
}

export function generateRivalBoard(
  roundNumber: number,
  level: number,
  preferredTraits: TraitId[],
  difficulty: Difficulty
): RivalUnitBlueprint[] {
  const targetUnits = Math.min(level, Math.max(2, Math.min(MAX_PLAYER_LEVEL, level)));
  const diffBonus = difficulty === 'estrategico' ? 1 : 0;

  const maxCost =
    roundNumber <= 3 ? 1 : roundNumber <= 6 ? 2 : roundNumber <= 9 ? 3 : roundNumber <= 12 ? 4 : 5;

  const eligible = CHAMPIONS.filter((c) => c.cost <= maxCost && !c.requiresUnlock);
  const preferred = eligible.filter((c) => c.traits.some((t) => preferredTraits.includes(t)));
  const pool = preferred.length >= 2 ? preferred : eligible;

  const units: RivalUnitBlueprint[] = [];
  const usedColsFront = [1, 2, 3, 4, 5, 0, 6];
  const usedColsBack = [0, 6, 1, 5, 2, 4, 3];
  let frontIdx = 0;
  let backIdx = 0;

  const chosenIds: string[] = [];
  for (let i = 0; i < targetUnits; i++) {
    const usePreferred = i < Math.ceil(targetUnits * 0.72) && pool.length > 0;
    const source = usePreferred ? pool : eligible;
    const unused = source.filter((c) => !chosenIds.includes(c.id));
    const pickPool = unused.length > 0 ? unused : source;
    const champ = pickPool[Math.floor(Math.random() * pickPool.length)];
    chosenIds.push(champ.id);

    let star: 1 | 2 | 3 = 1;
    const twoStarChance = Math.min(0.85, Math.max(0, (roundNumber - 3 + diffBonus) * 0.1));
    const threeStarChance =
      roundNumber >= 11 + (1 - diffBonus) ? Math.min(0.28, (roundNumber - 10) * 0.05) : 0;

    const roll = Math.random();
    if (roll < threeStarChance && champ.cost <= 3) {
      star = 3;
    } else if (roll < twoStarChance + threeStarChance) {
      star = 2;
    }

    const isFrontline = champ.role === 'Tank' || champ.role === 'Lutador';
    let col = 3;
    let row = 0;
    if (isFrontline) {
      col = usedColsFront[frontIdx % usedColsFront.length];
      row = frontIdx < 7 ? 3 : 2;
      frontIdx++;
    } else {
      col = usedColsBack[backIdx % usedColsBack.length];
      row = backIdx < 7 ? 0 : 1;
      backIdx++;
    }

    const items: ItemId[] = [];
    if (i === 0 && roundNumber >= 5) {
      items.push(randomCompletedItem());
    }
    if (i === 0 && roundNumber >= 10) {
      items.push(randomCompletedItem());
    }
    if (i === 1 && roundNumber >= 8 + (1 - diffBonus)) {
      items.push(randomCompletedItem());
    }

    units.push({
      champId: champ.id,
      star,
      col,
      row,
      items,
    });
  }

  return units;
}

export interface PvEWaveConfig {
  title: string;
  isBoss: boolean;
  units: RivalUnitBlueprint[];
  itemDropCount: number;
  completedItemChance: number;
  solarCrystalChance: number;
  goldDrop: number;
}

export function generatePvEWave(roundNumber: number): PvEWaveConfig {
  const stageInfo = getStageLabel(roundNumber);

  // Stage Boss on the final fight (X-6) of every stage:
  // Better gold/item drops, chance of a completed item, and chance to drop Cristal Solar!
  if (stageInfo.isBoss) {
    if (stageInfo.stage === 1) {
      return {
        title: stageInfo.pveTitle ?? 'Chefe: Guardião de Obsidiana',
        isBoss: true,
        units: [
          { champId: 'guardiao_obsidiana', star: 1, col: 3, row: 2, items: ['colete'] },
          { champId: 'sentinela', star: 1, col: 1, row: 3, items: [] },
          { champId: 'sentinela', star: 1, col: 5, row: 3, items: [] },
        ],
        itemDropCount: 2,
        completedItemChance: 0.45,
        solarCrystalChance: 0.25,
        goldDrop: 6,
      };
    }
    if (stageInfo.stage === 2) {
      return {
        title: stageInfo.pveTitle ?? 'Chefe: Colosso Rúnico',
        isBoss: true,
        units: [
          { champId: 'colosso_runico', star: 1, col: 3, row: 2, items: ['tunica_guerra'] },
          { champId: 'golem_runico', star: 1, col: 1, row: 3, items: [] },
          { champId: 'golem_runico', star: 1, col: 5, row: 3, items: [] },
        ],
        itemDropCount: 2,
        completedItemChance: 0.65,
        solarCrystalChance: 0.35,
        goldDrop: 8,
      };
    }
    if (stageInfo.stage === 3) {
      return {
        title: stageInfo.pveTitle ?? 'Chefe: Titã Ancestral',
        isBoss: true,
        units: [
          { champId: 'tita_ancestral', star: 1, col: 3, row: 2, items: ['inabalavel', 'espada'] },
          { champId: 'golem_runico', star: 2, col: 1, row: 3, items: [] },
          { champId: 'golem_runico', star: 2, col: 5, row: 3, items: [] },
        ],
        itemDropCount: 2,
        completedItemChance: 0.8,
        solarCrystalChance: 0.45,
        goldDrop: 10,
      };
    }
    if (stageInfo.stage === 4) {
      return {
        title: stageInfo.pveTitle ?? 'Chefe: Soberano Solar',
        isBoss: true,
        units: [
          {
            champId: 'soberano_solar',
            star: 1,
            col: 3,
            row: 2,
            items: ['selo_dos_deuses', 'cajado_runico'],
          },
          { champId: 'golem_runico', star: 2, col: 1, row: 3, items: ['colete'] },
          { champId: 'golem_runico', star: 2, col: 5, row: 3, items: ['espada'] },
        ],
        itemDropCount: 2,
        completedItemChance: 1.0,
        solarCrystalChance: 0.55,
        goldDrop: 12,
      };
    }
    return {
      title: stageInfo.pveTitle ?? 'Chefe: Soberano Solar Supremo',
      isBoss: true,
      units: [
        {
          champId: 'soberano_solar',
          star: 2,
          col: 3,
          row: 2,
          items: ['selo_dos_deuses', 'forca_cosmica'],
        },
        { champId: 'tita_ancestral', star: 1, col: 1, row: 3, items: ['inabalavel'] },
        { champId: 'golem_runico', star: 2, col: 5, row: 3, items: ['lamina_sagrada'] },
      ],
      itemDropCount: 2,
      completedItemChance: 1.0,
      solarCrystalChance: 0.65,
      goldDrop: 14,
    };
  }

  // Standard PvE Monster Waves
  if (roundNumber === 1) {
    return {
      title: stageInfo.pveTitle ?? 'Sentinelas Iniciais',
      isBoss: false,
      units: [
        { champId: 'sentinela', star: 1, col: 2, row: 2, items: [] },
        { champId: 'sentinela', star: 1, col: 4, row: 2, items: [] },
      ],
      itemDropCount: 1,
      completedItemChance: 0,
      solarCrystalChance: 0,
      goldDrop: 2,
    };
  }
  if (roundNumber === 2) {
    return {
      title: stageInfo.pveTitle ?? 'Patrulha de Pedra',
      isBoss: false,
      units: [
        { champId: 'sentinela', star: 1, col: 1, row: 2, items: [] },
        { champId: 'sentinela', star: 1, col: 3, row: 3, items: [] },
        { champId: 'sentinela', star: 1, col: 5, row: 2, items: [] },
      ],
      itemDropCount: 1,
      completedItemChance: 0,
      solarCrystalChance: 0,
      goldDrop: 3,
    };
  }
  if (roundNumber === 3) {
    return {
      title: stageInfo.pveTitle ?? 'Guarda do Santuário',
      isBoss: false,
      units: [
        { champId: 'sentinela', star: 1, col: 2, row: 3, items: [] },
        { champId: 'golem_runico', star: 1, col: 3, row: 2, items: [] },
        { champId: 'sentinela', star: 1, col: 4, row: 3, items: [] },
      ],
      itemDropCount: 2,
      completedItemChance: 0,
      solarCrystalChance: 0,
      goldDrop: 3,
    };
  }
  if (stageInfo.stage === 2) {
    return {
      title: stageInfo.pveTitle ?? 'Golens Rúnicos',
      isBoss: false,
      units: [
        { champId: 'golem_runico', star: 1, col: 2, row: 2, items: ['colete'] },
        { champId: 'golem_runico', star: 1, col: 4, row: 2, items: ['espada'] },
        { champId: 'sentinela', star: 2, col: 3, row: 3, items: [] },
      ],
      itemDropCount: 2,
      completedItemChance: 0,
      solarCrystalChance: 0,
      goldDrop: 4,
    };
  }
  return {
    title: stageInfo.pveTitle ?? 'Sentinelas da Cidadela',
    isBoss: false,
    units: [
      { champId: 'golem_runico', star: 2, col: 2, row: 2, items: ['colete'] },
      { champId: 'golem_runico', star: 2, col: 4, row: 2, items: ['espada'] },
      { champId: 'sentinela', star: 3, col: 3, row: 3, items: [] },
    ],
    itemDropCount: 2,
    completedItemChance: 0,
    solarCrystalChance: 0,
    goldDrop: 5,
  };
}

export function evolveRivalsForRound(
  lobby: RivalPlayer[],
  roundNumber: number,
  difficulty: Difficulty
): RivalPlayer[] {
  const targetLevel = Math.min(
    MAX_PLAYER_LEVEL,
    roundNumber <= 2
      ? 2
      : roundNumber === 3
        ? 3
        : roundNumber <= 5
          ? 4
          : roundNumber <= 8
            ? 5
            : roundNumber <= 11
              ? 6
              : roundNumber <= 15
                ? 7
                : roundNumber <= 19
                  ? 8
                  : roundNumber <= 23
                    ? 9
                    : 10
  );

  return lobby.map((p) => {
    if (p.isHuman || p.eliminated) return p;
    const jitter = Math.random() < (difficulty === 'estrategico' ? 0.35 : 0.15) ? 1 : 0;
    const nextLevel = Math.min(MAX_PLAYER_LEVEL, Math.max(p.level, targetLevel + jitter));
    return {
      ...p,
      level: nextLevel,
      board: generateRivalBoard(roundNumber, nextLevel, p.preferredTraits, difficulty),
    };
  });
}

export function pickNextOpponent(lobby: RivalPlayer[], lastOpponentId: string | null): RivalPlayer | null {
  const aliveRivals = lobby.filter((p) => !p.isHuman && !p.eliminated);
  if (aliveRivals.length === 0) return null;
  const filtered = aliveRivals.filter((r) => r.id !== lastOpponentId);
  const pool = filtered.length > 0 ? filtered : aliveRivals;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function simulateOffscreenRivalBattles(
  lobby: RivalPlayer[],
  roundNumber: number,
  humanOpponentId: string | null,
  humanWonAgainstOpponent: boolean | null,
  humanSurvivors = 2
): RivalPlayer[] {
  const stageInfo = getStageLabel(roundNumber);
  const nextLobby = lobby.map((p) => ({ ...p }));

  if (!stageInfo.isPvE && humanOpponentId && humanWonAgainstOpponent !== null) {
    const opp = nextLobby.find((p) => p.id === humanOpponentId);
    if (opp && !opp.eliminated) {
      if (humanWonAgainstOpponent) {
        const dmg = computePlayerDefeatDamage(opp.hp, stageInfo.stage, humanSurvivors, false);
        opp.hp = Math.max(0, opp.hp - dmg);
        opp.streak = opp.streak < 0 ? opp.streak - 1 : -1;
      } else {
        opp.streak = opp.streak > 0 ? opp.streak + 1 : 1;
      }
    }
  }

  if (!stageInfo.isPvE) {
    const others = nextLobby.filter(
      (p) => !p.isHuman && !p.eliminated && p.id !== humanOpponentId
    );
    for (let i = 0; i < others.length; i += 2) {
      const a = others[i];
      const b = others[i + 1];
      if (!b) break;

      const powerA = estimateBoardPower(a.board) + Math.random() * 6;
      const powerB = estimateBoardPower(b.board) + Math.random() * 6;
      const winner = powerA >= powerB ? a : b;
      const loser = powerA >= powerB ? b : a;

      winner.streak = winner.streak > 0 ? winner.streak + 1 : 1;
      loser.streak = loser.streak < 0 ? loser.streak - 1 : -1;
      const simulatedSurvivors = 1 + Math.floor(Math.random() * 3);
      const dmg = computePlayerDefeatDamage(loser.hp, stageInfo.stage, simulatedSurvivors, false);
      loser.hp = Math.max(0, loser.hp - dmg);
    }
  }

  let aliveCount = nextLobby.filter((p) => !p.eliminated && p.hp > 0).length;
  for (const p of nextLobby) {
    if (!p.isHuman && !p.eliminated && p.hp <= 0) {
      p.eliminated = true;
      p.placement = aliveCount + 1;
      aliveCount = nextLobby.filter((x) => !x.eliminated && x.hp > 0).length;
    }
  }

  return nextLobby;
}

function estimateBoardPower(board: RivalUnitBlueprint[]): number {
  let score = 0;
  for (const u of board) {
    const def = CHAMPION_MAP[u.champId];
    if (!def) continue;
    score += def.cost * (u.star === 3 ? 4.2 : u.star === 2 ? 2.1 : 1) + u.items.length * 1.4;
  }
  return score;
}
