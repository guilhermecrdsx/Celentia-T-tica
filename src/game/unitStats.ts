import { computeActiveTraits } from './aiLobby';
import { CHAMPION_MAP, ITEMS } from './data';
import { BOARD_COLS } from './hex';
import { ActiveTraitSummary, HexCoord, ItemId, TraitId } from './types';

export function getTraitLevel(traitsMap: Map<TraitId, number>, trait: TraitId): number {
  return traitsMap.get(trait) ?? 0;
}

export function buildTraitLevelMap(champIds: string[]): Map<TraitId, number> {
  const summaries = computeActiveTraits(champIds);
  return traitSummariesToMap(summaries);
}

export function traitSummariesToMap(summaries: ActiveTraitSummary[]): Map<TraitId, number> {
  const map = new Map<TraitId, number>();
  for (const s of summaries) {
    if (s.activeBreakpoint > 0) {
      map.set(s.trait.id, s.activeBreakpoint);
    }
  }
  return map;
}

export function getFireConfig(fogoTier: number): { bonusDamage: number; omnivamp: number } {
  if (fogoTier >= 5) return { bonusDamage: 0.3, omnivamp: 0.4 };
  if (fogoTier >= 3) return { bonusDamage: 0.16, omnivamp: 0.2 };
  if (fogoTier >= 2) return { bonusDamage: 0.09, omnivamp: 0.1 };
  return { bonusDamage: 0, omnivamp: 0 };
}

export function getFireBonusDamage(fogoTier: number): number {
  return getFireConfig(fogoTier).bonusDamage;
}

export function getFireTileConfig(fogoTier: number): {
  count: number;
  dps: number;
  allUnderEnemies: boolean;
} {
  if (fogoTier >= 5) return { count: 5, dps: 95, allUnderEnemies: true };
  if (fogoTier >= 3) return { count: 3, dps: 68, allUnderEnemies: false };
  if (fogoTier >= 2) return { count: 2, dps: 46, allUnderEnemies: false };
  return { count: 0, dps: 0, allUnderEnemies: false };
}

export function getWaterConfig(aguaTier: number): {
  regenPerSec: number;
  manaPerSec: number;
  bonusAp: number;
  spotCount: number;
  hasTsunami: boolean;
} {
  if (aguaTier >= 7) {
    return { regenPerSec: 90, manaPerSec: 90, bonusAp: 70, spotCount: 5, hasTsunami: true };
  }
  if (aguaTier >= 5) {
    return { regenPerSec: 55, manaPerSec: 55, bonusAp: 0, spotCount: 3, hasTsunami: false };
  }
  if (aguaTier >= 3) {
    return { regenPerSec: 35, manaPerSec: 35, bonusAp: 0, spotCount: 1, hasTsunami: false };
  }
  if (aguaTier >= 1) {
    return { regenPerSec: 20, manaPerSec: 20, bonusAp: 0, spotCount: 0, hasTsunami: false };
  }
  return { regenPerSec: 0, manaPerSec: 0, bonusAp: 0, spotCount: 0, hasTsunami: false };
}

/**
 * Generates 5 fixed Water bonus spots for a side of the board:
 * Distributes 3 spots on frontline (or backline) and 2 on the opposite line randomly.
 * Slice by spotCount (0 / 1 / 3 / 5) so spots remain fixed as Água tiers increase.
 */
export function generateWaterSpotPool(side: 'player' | 'enemy'): HexCoord[] {
  const frontRows = side === 'player' ? [4, 5] : [3, 2];
  const backRows = side === 'player' ? [7, 6] : [0, 1];
  const tripleInFront = Math.random() < 0.5;

  const pickDistinct = (rows: number[], count: number): HexCoord[] => {
    const candidates: HexCoord[] = [];
    for (const r of rows) {
      for (let c = 0; c < BOARD_COLS; c++) {
        candidates.push({ col: c, row: r });
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    return candidates.slice(0, count);
  };

  const mainRows = tripleInFront ? frontRows : backRows;
  const otherRows = tripleInFront ? backRows : frontRows;
  const mainPicks = pickDistinct(mainRows, 3);
  const otherPicks = pickDistinct(otherRows, 2);
  // Interleave so spotCount=1/3/5 feels balanced across front & back lines
  return [mainPicks[0], otherPicks[0], mainPicks[1], otherPicks[1], mainPicks[2]].filter(Boolean);
}

export function getActiveWaterSpots(spotPool: HexCoord[], aguaTier: number): HexCoord[] {
  const { spotCount } = getWaterConfig(aguaTier);
  return spotPool.slice(0, spotCount);
}

export function isCoordOnWaterSpot(
  col: number | undefined,
  row: number | undefined,
  spots: HexCoord[]
): boolean {
  if (col === undefined || row === undefined || spots.length === 0) return false;
  return spots.some((s) => s.col === col && s.row === row);
}

export function getDivineConfig(divinoTier: number): { flatResist: number; asMult: number } {
  if (divinoTier >= 6) return { flatResist: 70, asMult: 1.5 };
  if (divinoTier >= 4) return { flatResist: 40, asMult: 1.2 };
  if (divinoTier >= 2) return { flatResist: 25, asMult: 1.15 };
  return { flatResist: 0, asMult: 1.0 };
}

export function getShadowExecuteThreshold(sombrioTier: number): number {
  if (sombrioTier >= 4) return 0.35;
  if (sombrioTier >= 2) return 0.15;
  return 0;
}

export function getTankHpMult(tankTier: number): number {
  if (tankTier >= 4) return 1.5;
  if (tankTier >= 2) return 1.3;
  return 1.0;
}

export function getLutadorConfig(lutadorTier: number): { hpMult: number; dmgMult: number } {
  if (lutadorTier >= 5) return { hpMult: 1.4, dmgMult: 1.35 };
  if (lutadorTier >= 3) return { hpMult: 1.3, dmgMult: 1.25 };
  if (lutadorTier >= 2) return { hpMult: 1.2, dmgMult: 1.2 };
  return { hpMult: 1.0, dmgMult: 1.0 };
}

export function getAtiradorAsMult(atiradorTier: number): number {
  if (atiradorTier >= 5) return 1.45;
  if (atiradorTier >= 2) return 1.25;
  return 1.0;
}

export function getMagoConfig(magoTier: number): {
  flatAp: number;
  manaCostMult: number;
  manaPerSec: number;
} {
  if (magoTier >= 8) return { flatAp: 100, manaCostMult: 0.5, manaPerSec: 30 };
  if (magoTier >= 6) return { flatAp: 70, manaCostMult: 0.7, manaPerSec: 20 };
  if (magoTier >= 4) return { flatAp: 45, manaCostMult: 0.8, manaPerSec: 0 };
  if (magoTier >= 2) return { flatAp: 30, manaCostMult: 1.0, manaPerSec: 0 };
  return { flatAp: 0, manaCostMult: 1.0, manaPerSec: 0 };
}

export function getDragaoResistMult(dragaoTier: number): number {
  return dragaoTier >= 2 ? 1.25 : 1.0;
}

export function getArcanjoConfig(arcanjoTier: number): { asMult: number; hpPerSec: number } {
  if (arcanjoTier >= 2) return { asMult: 1.35, hpPerSec: 40 };
  return { asMult: 1.0, hpPerSec: 0 };
}

export function getFadaConfig(fadaTier: number): { bonusMr: number; magicShield: number } {
  if (fadaTier >= 2) return { bonusMr: 50, magicShield: 800 };
  return { bonusMr: 0, magicShield: 0 };
}

export function getFeraGoldPerKill(feraTier: number): number {
  if (feraTier >= 4) return 3;
  if (feraTier >= 2) return 1;
  return 0;
}

export interface EffectiveUnitStats {
  baseMaxHp: number;
  baseAd: number;
  baseAp: number;
  baseArmor: number;
  baseMr: number;
  baseAttackSpeed: number;
  baseMaxMana: number;
  baseRange: number;

  maxHp: number;
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  attackSpeed: number;
  rawAttackSpeed: number;
  maxMana: number;
  startMana: number;
  manaOnAttack: number;
  range: number;
  critChance: number;
  critMult: number;
  lifesteal: number;
  omnivamp: number;
  spellVamp: number;
  shield: number;
  magicShield: number;
  bonusDamageMult: number;
  healAmp: number;
  damageReduction: number;
  magicDamageReduction: number;
  manaRefundPct: number;
  doubleAttack: boolean;
  stunOnHit: number;
  manaStealOnHit: number;
  shieldToMaxHpPct: number;
  grievousWounds: number;
  periodicShieldAmount: number;
  periodicShieldInterval: number;
  periodicManaAmount: number;
  periodicManaInterval: number;
  periodicRegenHp: number;
  periodicRegenMana: number;
  periodicRegenInterval: number;
  itemHpPerSec: number;
  itemManaPerSec: number;
  repetidoraBonusPerStack: number;
  repetidoraMaxStacks: number;
  onWaterSpot: boolean;
  reviveAvailable: boolean;
  reviveBonusHp: number;
  reviveDamageReduction: number;

  activeBuffs: string[];
}

export function computeEffectiveUnitStats(
  champId: string,
  star: 1 | 2 | 3,
  items: ItemId[],
  teamTraits: Map<TraitId, number>,
  options?: { onWaterSpot?: boolean }
): EffectiveUnitStats | null {
  const def = CHAMPION_MAP[champId];
  if (!def) return null;

  const isTier5ThreeStar = def.cost === 5 && star === 3 && !def.isNeutral;
  const isTier4ThreeStar = def.cost === 4 && star === 3 && !def.isNeutral;
  const hpStarMult = isTier5ThreeStar
    ? 6.5
    : isTier4ThreeStar
      ? 4.6
      : star === 3
        ? 3.1
        : star === 2
          ? 1.8
          : 1.0;
  const adStarMult = isTier5ThreeStar
    ? 5.5
    : isTier4ThreeStar
      ? 4.2
      : star === 3
        ? 3.1
        : star === 2
          ? 1.8
          : 1.0;

  const baseMaxHp = Math.round(def.maxHp * hpStarMult);
  const baseAd = Math.round(def.ad * adStarMult);
  const baseAp = 100;
  const baseArmor = def.armor;
  const baseMr = def.mr;
  const baseAttackSpeed = def.attackSpeed;
  const baseMaxMana = def.maxMana;
  const baseRange = def.range;

  let maxHp = baseMaxHp;
  let ad = baseAd;
  let ap = baseAp;
  let armor = isTier5ThreeStar ? baseArmor + 45 : isTier4ThreeStar ? baseArmor + 25 : baseArmor;
  let mr = isTier5ThreeStar ? baseMr + 45 : isTier4ThreeStar ? baseMr + 25 : baseMr;
  let attackSpeed = isTier5ThreeStar
    ? baseAttackSpeed * 1.35
    : isTier4ThreeStar
      ? baseAttackSpeed * 1.2
      : baseAttackSpeed;
  let maxMana = baseMaxMana;
  let bonusStartMana = 0;
  let manaOnAttack = 0;
  let range = baseRange;
  let critChance = 0;
  let critMult = 2.0;
  let lifesteal = isTier5ThreeStar ? 0.2 : isTier4ThreeStar ? 0.12 : 0;
  let omnivamp = 0;
  let spellVamp = 0;
  let shield = 0;
  let magicShield = 0;
  let bonusDamageMult = 1.0;
  let adMultBonus = 0;
  let apMultBonus = 0;
  let healAmp = 1.0;
  let damageReduction = 0;
  let magicDamageReduction = 0;
  let manaRefundPct = 0;
  let doubleAttack = false;
  let stunOnHit = 0;
  let manaStealOnHit = 0;
  let shieldToMaxHpPct = 0;
  let grievousWounds = 0;
  let periodicShieldAmount = 0;
  let periodicShieldInterval = 0;
  let periodicManaAmount = 0;
  let periodicManaInterval = 0;
  let periodicRegenHp = 0;
  let periodicRegenMana = 0;
  let periodicRegenInterval = 0;
  let itemHpPerSec = 0;
  let itemManaPerSec = 0;
  let repetidoraBonusPerStack = 0;
  let repetidoraMaxStacks = 0;
  let maxManaToApPct = 0;
  let hpToAdApPct = 0;
  let hpToManaPct = 0;
  const onWaterSpot = Boolean(options?.onWaterSpot);
  let reviveAvailable = false;
  let reviveBonusHp = 0;
  let reviveDamageReduction = 0;

  const activeBuffs: string[] = [];
  if (isTier5ThreeStar) {
    activeBuffs.push(
      'Tier 5 ★★★ (Ascendido): Vida/AD massivos · +45 Arm/RM · +35% Vel. Atk · Habilidade Suprema (10.000 de dano)'
    );
  } else if (isTier4ThreeStar) {
    activeBuffs.push(
      'Tier 4 ★★★ (Exaltado): Vida/AD elevados · +25 Arm/RM · +20% Vel. Atk · +12% Roubo de Vida · Habilidade +150%'
    );
  }

  // 1. Apply item bonuses
  for (const itemId of items) {
    const item = ITEMS[itemId];
    if (!item) continue;
    const s = item.stats;
    if (s.hp) maxHp += s.hp;
    if (s.ad) ad += s.ad;
    if (s.ap) ap += s.ap;
    if (s.armor) armor += s.armor;
    if (s.mr) mr += s.mr;
    if (s.attackSpeed) attackSpeed *= 1 + s.attackSpeed;
    if (s.critChance) critChance += s.critChance;
    if (s.critDamageBonus) critMult += s.critDamageBonus;
    if (s.range) range += s.range;
    if (s.lifesteal) lifesteal += s.lifesteal;
    if (s.omnivamp) omnivamp += s.omnivamp;
    if (s.spellVamp) spellVamp += s.spellVamp;
    if (s.startMana) bonusStartMana += s.startMana;
    if (s.manaOnAttack) manaOnAttack += s.manaOnAttack;
    if (s.manaStealOnHit) manaStealOnHit += s.manaStealOnHit;
    if (s.startShield) {
      shield = def.canStackShield
        ? shield + s.startShield
        : Math.max(shield, s.startShield);
    }
    if (s.magicShield) {
      magicShield = def.canStackShield
        ? magicShield + s.magicShield
        : Math.max(magicShield, s.magicShield);
    }
    if (s.bonusDamageMult) bonusDamageMult += s.bonusDamageMult;
    if (s.adMultBonus) adMultBonus += s.adMultBonus;
    if (s.apMultBonus) apMultBonus += s.apMultBonus;
    if (s.healAmpBonus) healAmp *= 1 + s.healAmpBonus;
    if (s.damageReduction) {
      damageReduction = 1 - (1 - damageReduction) * (1 - s.damageReduction);
    }
    if (s.magicDamageReduction) {
      magicDamageReduction = 1 - (1 - magicDamageReduction) * (1 - s.magicDamageReduction);
    }
    if (s.manaRefundPct) manaRefundPct = Math.min(0.85, manaRefundPct + s.manaRefundPct);
    if (s.doubleAttack) doubleAttack = true;
    if (s.stunOnHit) stunOnHit = Math.max(stunOnHit, s.stunOnHit);
    if (s.grievousWounds) grievousWounds = Math.max(grievousWounds, s.grievousWounds);
    if (s.periodicShield) {
      periodicShieldAmount = def.canStackShield
        ? periodicShieldAmount + s.periodicShield.amount
        : Math.max(periodicShieldAmount, s.periodicShield.amount);
      periodicShieldInterval =
        periodicShieldInterval === 0
          ? s.periodicShield.interval
          : Math.min(periodicShieldInterval, s.periodicShield.interval);
    }
    if (s.periodicMana) {
      periodicManaAmount += s.periodicMana.amount;
      periodicManaInterval =
        periodicManaInterval === 0
          ? s.periodicMana.interval
          : Math.min(periodicManaInterval, s.periodicMana.interval);
    }
    if (s.periodicRegen) {
      periodicRegenHp += s.periodicRegen.hp;
      periodicRegenMana += s.periodicRegen.mana;
      periodicRegenInterval =
        periodicRegenInterval === 0
          ? s.periodicRegen.interval
          : Math.min(periodicRegenInterval, s.periodicRegen.interval);
    }
    if (s.hpPerSec) itemHpPerSec += s.hpPerSec;
    if (s.manaPerSec) itemManaPerSec += s.manaPerSec;
    if (s.stackingAs) {
      repetidoraBonusPerStack += s.stackingAs.bonusPerStack;
      repetidoraMaxStacks = Math.max(repetidoraMaxStacks, s.stackingAs.maxStacks);
    }
    if (s.maxManaToApPct) maxManaToApPct += s.maxManaToApPct;
    if (s.hpToAdApPct) hpToAdApPct += s.hpToAdApPct;
    if (s.hpToManaPct) hpToManaPct += s.hpToManaPct;
    if (s.shieldToMaxHpPct) shieldToMaxHpPct += s.shieldToMaxHpPct;
    if (s.revive) reviveAvailable = true;
    if (s.reviveBonusHp) reviveBonusHp = Math.max(reviveBonusHp, s.reviveBonusHp);
    if (s.reviveDamageReduction) {
      reviveDamageReduction = Math.max(reviveDamageReduction, s.reviveDamageReduction);
    }
    if (s.extraBoardSlots) {
      activeBuffs.push(
        `${item.name}: +35 em cada atributo · +${s.extraBoardSlots} espaço no tabuleiro`
      );
    }
  }

  // 2. Apply Fogo (+9%/16%/30% Dano & +10%/20%/40% Roubo de Vida; 5 peças: Tornado de Chamas)
  if (def.traits.includes('fogo')) {
    const fogoTier = getTraitLevel(teamTraits, 'fogo');
    const fireCfg = getFireConfig(fogoTier);
    if (fireCfg.bonusDamage > 0) {
      bonusDamageMult += fireCfg.bonusDamage;
      lifesteal += fireCfg.omnivamp;
      activeBuffs.push(
        `Fogo (${fogoTier}): +${Math.round(fireCfg.bonusDamage * 100)}% Dano · +${Math.round(fireCfg.omnivamp * 100)}% Roubo de Vida${fogoTier >= 5 ? ' · Tornado (10s: 1500 dmg/5s)' : ''}`
      );
    }
  }

  // 3. Apply Água (Passive HP & Mana/s + +70 AP at 7 pieces + Tsunami every 7s)
  if (def.traits.includes('agua')) {
    const aguaTier = getTraitLevel(teamTraits, 'agua');
    const cfg = getWaterConfig(aguaTier);
    if (cfg.regenPerSec > 0) {
      if (cfg.bonusAp > 0) {
        ap += cfg.bonusAp;
      }
      activeBuffs.push(
        `Água (${aguaTier}): +${cfg.regenPerSec} Vida e Mana/s${cfg.bonusAp > 0 ? ` · +${cfg.bonusAp} PdH` : ''}${cfg.hasTsunami ? ' · Tsunami 7s (1500 dmg / 750 cura, +500/ativ.)' : ''}`
      );
    }
  }

  // 4. Apply Divino (+25/40/70 Arm/RM fixos & +15%/20%/50% Vel. Atk)
  if (def.traits.includes('divino')) {
    const divinoTier = getTraitLevel(teamTraits, 'divino');
    const cfg = getDivineConfig(divinoTier);
    if (divinoTier >= 2) {
      armor += cfg.flatResist;
      mr += cfg.flatResist;
      attackSpeed *= cfg.asMult;
      activeBuffs.push(
        divinoTier >= 7
          ? `Divino (7 · Prismático): +${cfg.flatResist} Arm/RM · +${Math.round((cfg.asMult - 1) * 100)}% Vel. Atk · +2 Espaços na Mesa`
          : `Divino (${divinoTier}): +${cfg.flatResist} Arm/RM · +${Math.round((cfg.asMult - 1) * 100)}% Vel. Atk`
      );
    }
  }

  // 5. Apply Sombrio (Execução <= 15% / 35% HP + Intangível 6s aos 50% HP)
  if (def.traits.includes('sombrio')) {
    const sombrioTier = getTraitLevel(teamTraits, 'sombrio');
    const threshold = getShadowExecuteThreshold(sombrioTier);
    if (threshold > 0) {
      activeBuffs.push(
        `Sombrio (${sombrioTier}): Executa ≤${Math.round(threshold * 100)}% HP · Intangível 6s (50% HP)`
      );
    }
  }

  // 6. Apply Tank (+30% / +50% Vida Máxima)
  if (def.traits.includes('tank')) {
    const tankTier = getTraitLevel(teamTraits, 'tank');
    const hpMult = getTankHpMult(tankTier);
    if (hpMult > 1) {
      maxHp = Math.round(maxHp * hpMult);
      activeBuffs.push(`Tank (${tankTier}): +${Math.round((hpMult - 1) * 100)}% Vida`);
    }
  }

  // 7. Apply Lutador (+20%/30%/40% Vida & +20%/25%/35% AD/AP)
  if (def.traits.includes('lutador')) {
    const lutadorTier = getTraitLevel(teamTraits, 'lutador');
    const cfg = getLutadorConfig(lutadorTier);
    if (lutadorTier >= 2) {
      maxHp = Math.round(maxHp * cfg.hpMult);
      ad = Math.round(ad * cfg.dmgMult);
      ap = Math.round(ap * cfg.dmgMult);
      activeBuffs.push(
        `Lutador (${lutadorTier}): +${Math.round((cfg.hpMult - 1) * 100)}% Vida · +${Math.round((cfg.dmgMult - 1) * 100)}% AD/AP`
      );
    }
  }

  // 8. Apply Atirador (+25% / +45% Vel. Atk)
  if (def.traits.includes('atirador')) {
    const atiradorTier = getTraitLevel(teamTraits, 'atirador');
    const asMult = getAtiradorAsMult(atiradorTier);
    if (asMult > 1) {
      attackSpeed *= asMult;
      activeBuffs.push(`Atirador (${atiradorTier}): +${Math.round((asMult - 1) * 100)}% Vel. Atk`);
    }
  }

  // 9. Apply Mago (+30/45/70/100 AP, -0/20/30/50% Custo de Mana & +0/0/20/30 Mana/s)
  if (def.traits.includes('mago')) {
    const magoTier = getTraitLevel(teamTraits, 'mago');
    const cfg = getMagoConfig(magoTier);
    if (magoTier >= 2) {
      ap += cfg.flatAp;
      if (cfg.manaCostMult < 1) {
        maxMana = Math.max(15, Math.round(maxMana * cfg.manaCostMult));
      }
      if (cfg.manaPerSec > 0) {
        itemManaPerSec += cfg.manaPerSec;
      }
      const parts = [`+${cfg.flatAp} AP`];
      if (cfg.manaCostMult < 1) {
        parts.push(`-${Math.round((1 - cfg.manaCostMult) * 100)}% Mana`);
      }
      if (cfg.manaPerSec > 0) {
        parts.push(`+${cfg.manaPerSec} Mana/s`);
      }
      activeBuffs.push(`Mago (${magoTier}): ${parts.join(' · ')}`);
    }
  }

  // 9b. Apply Dragão (+25% Armadura/RM & baforada em área a cada 3 ataques)
  if (def.traits.includes('dragao')) {
    const dragaoTier = getTraitLevel(teamTraits, 'dragao');
    const resistMult = getDragaoResistMult(dragaoTier);
    if (resistMult > 1) {
      armor = Math.round(armor * resistMult);
      mr = Math.round(mr * resistMult);
      activeBuffs.push('Dragão (2): +25% Arm/RM · Baforada em área (3º atk)');
    }
  }

  // 9c. Apply Arcanjos (+35% Vel. Ataque & 40 HP/s)
  if (def.traits.includes('arcanjo')) {
    const arcanjoTier = getTraitLevel(teamTraits, 'arcanjo');
    const cfg = getArcanjoConfig(arcanjoTier);
    if (arcanjoTier >= 2) {
      attackSpeed *= cfg.asMult;
      itemHpPerSec += cfg.hpPerSec;
      activeBuffs.push('Arcanjos (2): +35% Vel. Atk · 40 HP/s');
    }
  }

  // 9d. Apply Fadas (+50 Res. Mágica & Escudo Mágico de 800 por rodada)
  if (def.traits.includes('fada')) {
    const fadaTier = getTraitLevel(teamTraits, 'fada');
    const cfg = getFadaConfig(fadaTier);
    if (fadaTier >= 2) {
      mr += cfg.bonusMr;
      magicShield += cfg.magicShield;
      activeBuffs.push('Fadas (2): +50 Res. Mágica · Escudo Mágico (800)');
    }
  }

  // 9e. Apply Feras (+1g / +3g por eliminação em combate)
  if (def.traits.includes('fera')) {
    const feraTier = getTraitLevel(teamTraits, 'fera');
    const goldPerKill = getFeraGoldPerKill(feraTier);
    if (goldPerKill > 0) {
      activeBuffs.push(`Feras (${feraTier}): +${goldPerKill}g por eliminação`);
    }
  }

  // 10. Apply Água bonus tile (units starting the round on a bonus tile)
  // Geral: +15% Vel. Ataque, +20% Curas mais fortes, +20% PdH
  // Apenas Água: +25% Vel. Ataque, +35% Curas mais fortes, +40% PdH
  if (onWaterSpot) {
    if (def.traits.includes('agua')) {
      attackSpeed *= 1.25;
      healAmp *= 1.35;
      ap = Math.round(ap * 1.4);
      activeBuffs.push('Casa Água (Água): +25% Vel. Atk · +35% Curas · +40% PdH');
    } else {
      attackSpeed *= 1.15;
      healAmp *= 1.2;
      ap = Math.round(ap * 1.2);
      activeBuffs.push('Casa Água: +15% Vel. Atk · +20% Curas · +20% PdH');
    }
  }

  // 11. Derived scaling & percentage item multipliers
  // Tomo Sobrevivente: converts 20% of starting shield into Max HP
  if (shieldToMaxHpPct > 0 && shield > 0) {
    const bonusHpFromShield = Math.round(shield * shieldToMaxHpPct);
    maxHp += bonusHpFromShield;
    activeBuffs.push(
      `Tomo Sobrevivente: +${bonusHpFromShield} Vida Máx. (${Math.round(shieldToMaxHpPct * 100)}% do Escudo)`
    );
  }
  // Rubi Divino: converts 15% of Max HP into Mana
  if (hpToManaPct > 0) {
    const bonusManaFromHp = Math.round(maxHp * hpToManaPct);
    bonusStartMana += bonusManaFromHp;
    activeBuffs.push(
      `Rubi Divino: +${bonusManaFromHp} Mana (${Math.round(hpToManaPct * 100)}% da Vida Máx.)`
    );
  }
  // Cetro de Safira: converts 40% of Max Mana (including bonus mana) into PdH
  if (maxManaToApPct > 0) {
    const manaRef = Math.max(baseMaxMana, maxMana) + bonusStartMana;
    const bonusAp = Math.round(manaRef * maxManaToApPct);
    ap += bonusAp;
    activeBuffs.push(
      `Cetro de Safira: +${bonusAp} PdH (${Math.round(maxManaToApPct * 100)}% Mana Máx.)`
    );
  }
  // Cortador: converts 25% of Max HP into AD and PdH
  if (hpToAdApPct > 0) {
    const bonusStat = Math.round(maxHp * hpToAdApPct);
    ad += bonusStat;
    ap += bonusStat;
    activeBuffs.push(
      `Cortador: +${bonusStat} AD/PdH (${Math.round(hpToAdApPct * 100)}% da Vida Máx.)`
    );
  }
  // Cortador de Feras: +40% AD bonus multiplier
  if (adMultBonus > 0) {
    const bonusAd = Math.round(ad * adMultBonus);
    ad += bonusAd;
    activeBuffs.push(`Cortador de Feras: +${bonusAd} AD (+${Math.round(adMultBonus * 100)}% AD)`);
  }
  // Força Cósmica: +35% PdH bonus multiplier
  if (apMultBonus > 0) {
    const bonusAp = Math.round(ap * apMultBonus);
    ap += bonusAp;
    activeBuffs.push(`Força Cósmica: +${bonusAp} PdH (+${Math.round(apMultBonus * 100)}% PdH)`);
  }

  return {
    baseMaxHp,
    baseAd,
    baseAp,
    baseArmor,
    baseMr,
    baseAttackSpeed,
    baseMaxMana,
    baseRange,
    maxHp,
    ad,
    ap,
    armor,
    mr,
    attackSpeed: Math.min(4.5, attackSpeed),
    rawAttackSpeed: attackSpeed,
    maxMana,
    startMana: Math.min(maxMana, def.startMana + bonusStartMana),
    manaOnAttack,
    range,
    critChance: Math.min(1, critChance),
    critMult,
    lifesteal,
    omnivamp,
    spellVamp,
    shield,
    magicShield,
    bonusDamageMult,
    healAmp,
    damageReduction: Math.min(0.85, damageReduction),
    magicDamageReduction: Math.min(0.85, magicDamageReduction),
    manaRefundPct,
    doubleAttack,
    stunOnHit,
    manaStealOnHit,
    shieldToMaxHpPct,
    grievousWounds,
    periodicShieldAmount,
    periodicShieldInterval,
    periodicManaAmount,
    periodicManaInterval,
    periodicRegenHp,
    periodicRegenMana,
    periodicRegenInterval,
    itemHpPerSec,
    itemManaPerSec,
    repetidoraBonusPerStack,
    repetidoraMaxStacks,
    onWaterSpot,
    reviveAvailable,
    reviveBonusHp,
    reviveDamageReduction,
    activeBuffs,
  };
}
