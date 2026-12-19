export type TraitId =
  | 'fogo'
  | 'agua'
  | 'divino'
  | 'sombrio'
  | 'tank'
  | 'lutador'
  | 'atirador'
  | 'mago'
  | 'dragao'
  | 'arcanjo'
  | 'fada'
  | 'fera';

export type UnitRole = 'Tank' | 'Lutador' | 'Mago' | 'Atirador' | 'Guardião';

export interface TraitBreakpoint {
  count: number;
  tier: 'bronze' | 'silver' | 'gold' | 'prismatic';
  summary: string;
  hidden?: boolean;
}

export interface TraitDef {
  id: TraitId;
  name: string;
  category: 'classe' | 'subclasse';
  color: string;
  description: string;
  breakpoints: TraitBreakpoint[];
}

export type BaseItemId =
  | 'espada'
  | 'cajado'
  | 'esmeralda'
  | 'manitra'
  | 'colete'
  | 'serra';

export type CompletedItemId =
  | 'lamina_sagrada'
  | 'cajado_runico'
  | 'martelo_vivaz'
  | 'cetro_safira'
  | 'tunica_guerra'
  | 'cutelo_serrado'
  | 'forca_cosmica'
  | 'coracao_mistico'
  | 'manatryz'
  | 'tomo_sobrevivente'
  | 'repetidora'
  | 'joia_da_vida'
  | 'rubi_divino'
  | 'selo_dos_deuses'
  | 'cortador'
  | 'nucleo_estelar'
  | 'elmo_de_herox'
  | 'safirilia'
  | 'inabalavel'
  | 'ceifador'
  | 'cortador_de_feras';

export type SpecialItemId = 'cristal_solar';

export type ItemId = BaseItemId | CompletedItemId | SpecialItemId;

export interface ItemStats {
  hp?: number;
  ad?: number;
  ap?: number;
  armor?: number;
  mr?: number;
  attackSpeed?: number;
  critChance?: number;
  critDamageBonus?: number;
  range?: number;
  lifesteal?: number;
  omnivamp?: number;
  spellVamp?: number;
  startMana?: number;
  manaOnAttack?: number;
  manaStealOnHit?: number;
  startShield?: number;
  magicShield?: number;
  bonusDamageMult?: number;
  adMultBonus?: number;
  apMultBonus?: number;
  healAmpBonus?: number;
  damageReduction?: number;
  magicDamageReduction?: number;
  maxManaToApPct?: number;
  hpToAdApPct?: number;
  hpToManaPct?: number;
  shieldToMaxHpPct?: number;
  manaRefundPct?: number;
  doubleAttack?: boolean;
  stunOnHit?: number;
  periodicShield?: { amount: number; interval: number };
  periodicMana?: { amount: number; interval: number };
  periodicRegen?: { hp: number; mana: number; interval: number };
  hpPerSec?: number;
  manaPerSec?: number;
  stackingAs?: { bonusPerStack: number; maxStacks: number };
  grievousWounds?: number;
  revive?: boolean;
  reviveBonusHp?: number;
  reviveDamageReduction?: number;
  extraBoardSlots?: number;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  isComponent: boolean;
  isSpecial?: boolean;
  recipe?: [BaseItemId, BaseItemId];
  color: string;
  shortStat: string;
  attributes: string[];
  bonusText?: string;
  description: string;
  stats: ItemStats;
}

export type SpellType =
  | 'shield_stun'
  | 'frost_arrow'
  | 'shadow_strike'
  | 'arcane_orb'
  | 'seismic_slam'
  | 'solar_heal'
  | 'frost_nova'
  | 'twilight_volley'
  | 'steam_aegis'
  | 'radiant_lance'
  | 'boreal_reflect'
  | 'eclipse_execute'
  | 'ethereal_pulse'
  | 'solar_meteor'
  | 'astral_rift'
  | 'siege_barrage'
  | 'star_tempest'
  | 'iron_throne'
  | 'golem_smash'
  | 'gael_shield'
  | 'vilma_fire_orb'
  | 'salazar_dual_meteor'
  | 'inariel_barrage'
  | 'helio_solar_sphere'
  | 'charmagon_aegis'
  | 'titano_strike'
  | 'farren_ocean_laser'
  | 'fanael_arrow_rain'
  | 'gohr_water_orb'
  | 'barelio_drain'
  | 'kaliel_blessing';

export type ArchetypeVisual =
  | 'knight'
  | 'archer'
  | 'assassin'
  | 'mage'
  | 'hammer'
  | 'cleric'
  | 'spear'
  | 'cannon'
  | 'titan'
  | 'golem';

export interface ChampionDef {
  id: string;
  name: string;
  title: string;
  role: UnitRole;
  cost: 1 | 2 | 3 | 4 | 5;
  traits: TraitId[];
  maxHp: number;
  ad: number;
  armor: number;
  mr: number;
  attackSpeed: number;
  range: number;
  maxMana: number;
  startMana: number;
  abilityName: string;
  abilityDesc: string;
  spellType: SpellType;
  spellPower: [number, number, number];
  visual: ArchetypeVisual;
  primaryColor: string;
  accentColor: string;
  isNeutral?: boolean;
  isBoss?: boolean;
  requiresUnlock?: 'sombrio_2' | 'sombrio_4' | 'divino_all_3';
  doesNotCountTowardBoardCap?: boolean;
  canStackShield?: boolean;
}

export interface HexCoord {
  col: number;
  row: number;
}

export interface UnitInstance {
  uid: string;
  champId: string;
  star: 1 | 2 | 3;
  items: ItemId[];
  location: 'board' | 'bench';
  col?: number;
  row?: number;
  benchIndex?: number;
}

export interface ShopSlot {
  slotIndex: number;
  champId: string | null;
  purchased: boolean;
}

export type ClientNavScreen =
  | 'TITLE'
  | 'ONLINE_HUB'
  | 'GALLERY'
  | 'HOW_TO_PLAY'
  | 'HISTORY'
  | 'PROFILE';

export type GameScreen =
  | ClientNavScreen
  | 'PLAYING'
  | 'GAME_OVER'
  | 'SANDBOX'
  | 'ONLINE_PVP';
export type RoundPhase = 'PREP' | 'COMBAT' | 'ROUND_END';
export type Difficulty = 'padrao' | 'estrategico';

export interface RivalUnitBlueprint {
  uid?: string;
  champId: string;
  star: 1 | 2 | 3;
  col: number;
  row: number;
  items: ItemId[];
}

export interface RivalPlayer {
  id: string;
  name: string;
  isHuman: boolean;
  hp: number;
  maxHp: number;
  level: number;
  streak: number;
  gold: number;
  eliminated: boolean;
  placement?: number;
  preferredTraits: TraitId[];
  accentColor: string;
  board: RivalUnitBlueprint[];
}

export interface ActiveTraitSummary {
  trait: TraitDef;
  count: number;
  activeTier: 'none' | 'bronze' | 'silver' | 'gold' | 'prismatic';
  activeBreakpoint: number;
  nextBreakpoint: number | null;
}

export interface BurningTile {
  col: number;
  row: number;
  ownerTeam: 'player' | 'enemy';
  dps: number;
  tickTimer: number;
  remainingDuration?: number;
  sourceUid?: string;
  isSynergyTile?: boolean;
}

export interface WaterSpot {
  col: number;
  row: number;
  team: 'player' | 'enemy';
}

export interface CombatUnit {
  uid: string;
  champId: string;
  name: string;
  team: 'player' | 'enemy';
  star: 1 | 2 | 3;
  cost: number;
  traits: TraitId[];
  items: ItemId[];
  visual: ArchetypeVisual;
  primaryColor: string;
  accentColor: string;
  isNeutral?: boolean;

  col: number;
  row: number;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  moveProgress: number;
  moveDuration: number;
  facing: number;
  leapArc: number;
  lungeTimer: number;
  lungeDirX: number;
  lungeDirY: number;
  hitFlash: number;

  maxHp: number;
  hp: number;
  shield: number;
  magicShield: number;
  canStackShield?: boolean;
  maxMana: number;
  mana: number;
  manaOnAttack: number;
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  attackSpeed: number;
  baseAttackSpeed: number;
  range: number;
  critChance: number;
  critMult: number;
  lifesteal: number;
  omnivamp: number;
  spellVamp: number;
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

  alive: boolean;
  attackCooldown: number;
  attackCount: number;
  stunTimer: number;
  slowTimer: number;
  reflectTimer: number;
  regenTimer: number;
  gaelShieldActive: boolean;
  gaelShieldTimer: number;
  gaelHealTimer: number;
  gaelExplosionPower: number;
  gaelHealAmount: number;
  inarielStacks: number;
  helioChargeCount: number;
  farrenLaserTimer: number;
  farrenLaserElapsed: number;
  farrenLaserTickTimer: number;
  farrenLaserTargetUid: string | null;
  farrenLaserTargetUids: string[];
  farrenLaserTickDamage: number;
  guadanShieldActive: boolean;
  guadanExplosionPower: number;
  barelioDrainTimer: number;
  barelioDrainTickTimer: number;
  barelioDrainTargetUid: string | null;
  barelioDrainTickDamage: number;
  mavieTakedowns: number;
  damagedByUids: string[];
  fireBurnTime: number;
  kamuiReviveUsed: boolean;
  kamuiRevivedOnce: boolean;
  kamuiRevivePending: boolean;
  kamuiAsBoostTimer: number;
  kamuiAsBonus: number;
  kamuiAuraActive: boolean;
  kamuiAuraTickTimer: number;
  kamuiAuraPower: number;
  lucentSlamsRemaining: number;
  lucentSlamTimer: number;
  lucentSlamPower: number;
  xenoDrones: number;
  repetidoraStacks: number;
  periodicShieldTimer: number;
  periodicManaTimer: number;
  periodicRegenTimer: number;
  itemRegenTimer: number;
  solarCrystalGoldTimer: number;
  healCutTimer: number;
  healCutAmount: number;
  shadowStealthTimer: number;
  shadowStealthUsed: boolean;
  kalielHoTTimer: number;
  kalielHoTTickTimer: number;
  kalielHoTPerTick: number;
  kalielDmgBuffTimer: number;
  kalielDmgBuffAmount: number;
  kalielResurrectTimer: number;
  reviveAvailable: boolean;
  reviveBonusHp: number;
  reviveDamageReduction: number;
  revivingTimer: number;
  targetUid: string | null;
  damageDealt: number;
  damageTaken: number;
  healingDone: number;
  spellType: SpellType;
  spellPower: number;
}

export interface CombatProjectile {
  id: string;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  targetUid: string;
  targetX: number;
  targetY: number;
  speed: number;
  color: string;
  radius: number;
  isSpell?: boolean;
  onHitDamage: number;
  damageType: 'physical' | 'magic' | 'true';
  sourceUid: string;
  applySlow?: boolean;
  applyStun?: number;
  manaSteal?: number;
  isCrit?: boolean;
  aoeRadius?: number;
  igniteGroundDps?: number;
  igniteDuration?: number;
}

export interface SpellEffect {
  id: string;
  kind:
    | 'ring'
    | 'beam'
    | 'meteor'
    | 'heal'
    | 'slash'
    | 'frost'
    | 'merge'
    | 'cone'
    | 'tsunami'
    | 'fire_tornado';
  x: number;
  y: number;
  toX?: number;
  toY?: number;
  radius: number;
  color: string;
  age: number;
  duration: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
  large?: boolean;
}

export interface DelayedOrb {
  id: string;
  ownerUid: string;
  ownerTeam: 'player' | 'enemy';
  x: number;
  y: number;
  elapsed: number;
  duration: number;
  power: number;
  isAscended: boolean;
  healPct?: number;
}

export interface CombatStateSnapshot {
  units: CombatUnit[];
  projectiles: CombatProjectile[];
  effects: SpellEffect[];
  floatingTexts: FloatingText[];
  burningTiles: BurningTile[];
  waterSpots: WaterSpot[];
  delayedOrbs: DelayedOrb[];
  elapsed: number;
  finished: boolean;
  winner: 'player' | 'enemy' | 'draw' | null;
  playerSurvivors: number;
  enemySurvivors: number;
  playerCombatGold: number;
}

export interface MatchRecord {
  id: string;
  date: string;
  placement: number;
  stageLabel: string;
  topSynergy: string;
  level: number;
  difficulty: Difficulty;
}
