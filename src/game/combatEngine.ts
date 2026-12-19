import { soundEngine } from './audio';
import { CHAMPION_MAP } from './data';
import {
  BOARD_COLS,
  findNextStepBFS,
  hexDistance,
  hexKey,
  HexLayout,
  hexToPixel,
} from './hex';
import {
  BurningTile,
  CombatProjectile,
  CombatStateSnapshot,
  CombatUnit,
  DelayedOrb,
  FloatingText,
  HexCoord,
  ItemId,
  RivalUnitBlueprint,
  SpellEffect,
  TraitId,
  UnitInstance,
  WaterSpot,
} from './types';
import {
  buildTraitLevelMap,
  computeEffectiveUnitStats,
  generateWaterSpotPool,
  getActiveWaterSpots,
  getFeraGoldPerKill,
  getFireTileConfig,
  getShadowExecuteThreshold,
  getTraitLevel,
  getWaterConfig,
  isCoordOnWaterSpot,
} from './unitStats';

let idSeq = 1;
function nextId(prefix: string): string {
  idSeq += 1;
  return `${prefix}_${idSeq}`;
}

function createCombatUnit(
  uid: string,
  champId: string,
  star: 1 | 2 | 3,
  col: number,
  row: number,
  items: ItemId[],
  team: 'player' | 'enemy',
  teamTraits: Map<TraitId, number>,
  layout: HexLayout,
  onWaterSpot = false
): CombatUnit {
  const def = CHAMPION_MAP[champId];
  const stats = computeEffectiveUnitStats(champId, star, items, teamTraits, { onWaterSpot })!;
  const pos = hexToPixel(col, row, layout);

  return {
    uid,
    champId,
    name: def.name,
    team,
    star,
    cost: def.cost,
    traits: def.traits,
    items,
    visual: def.visual,
    primaryColor: def.primaryColor,
    accentColor: def.accentColor,
    isNeutral: def.isNeutral,

    col,
    row,
    x: pos.x,
    y: pos.y,
    fromX: pos.x,
    fromY: pos.y,
    moveProgress: 1,
    moveDuration: 0.34,
    facing: team === 'player' ? 1 : -1,
    leapArc: 0,
    lungeTimer: 0,
    lungeDirX: 0,
    lungeDirY: 0,
    hitFlash: 0,

    maxHp: stats.maxHp,
    hp: stats.maxHp,
    shield: stats.shield,
    magicShield: stats.magicShield,
    canStackShield: Boolean(def.canStackShield),
    maxMana: stats.maxMana,
    mana: stats.startMana,
    manaOnAttack: stats.manaOnAttack,
    ad: stats.ad,
    ap: stats.ap,
    armor: stats.armor,
    mr: stats.mr,
    attackSpeed: stats.attackSpeed,
    baseAttackSpeed: stats.rawAttackSpeed,
    range: stats.range,
    critChance: stats.critChance,
    critMult: stats.critMult,
    lifesteal: stats.lifesteal,
    omnivamp: stats.omnivamp,
    spellVamp: stats.spellVamp,
    manaStealOnHit: stats.manaStealOnHit,
    shieldToMaxHpPct: stats.shieldToMaxHpPct,
    bonusDamageMult: stats.bonusDamageMult,
    healAmp: stats.healAmp,
    damageReduction: stats.damageReduction,
    magicDamageReduction: stats.magicDamageReduction,
    manaRefundPct: stats.manaRefundPct,
    doubleAttack: stats.doubleAttack,
    stunOnHit: stats.stunOnHit,
    grievousWounds: stats.grievousWounds,
    periodicShieldAmount: stats.periodicShieldAmount,
    periodicShieldInterval: stats.periodicShieldInterval,
    periodicManaAmount: stats.periodicManaAmount,
    periodicManaInterval: stats.periodicManaInterval,
    periodicRegenHp: stats.periodicRegenHp,
    periodicRegenMana: stats.periodicRegenMana,
    periodicRegenInterval: stats.periodicRegenInterval,
    itemHpPerSec: stats.itemHpPerSec,
    itemManaPerSec: stats.itemManaPerSec,
    repetidoraBonusPerStack: stats.repetidoraBonusPerStack,
    repetidoraMaxStacks: stats.repetidoraMaxStacks,
    onWaterSpot: stats.onWaterSpot,

    alive: true,
    attackCooldown: 0.35 + Math.random() * 0.2,
    attackCount: 0,
    stunTimer: 0,
    slowTimer: 0,
    reflectTimer: 0,
    regenTimer: 0,
    gaelShieldActive: false,
    gaelShieldTimer: 0,
    gaelHealTimer: 0,
    gaelExplosionPower: 0,
    gaelHealAmount: 0,
    inarielStacks: 0,
    helioChargeCount: 0,
    farrenLaserTimer: 0,
    farrenLaserElapsed: 0,
    farrenLaserTickTimer: 0,
    farrenLaserTargetUid: null,
    farrenLaserTargetUids: [],
    farrenLaserTickDamage: 0,
    guadanShieldActive: false,
    guadanExplosionPower: 0,
    barelioDrainTimer: 0,
    barelioDrainTickTimer: 0,
    barelioDrainTargetUid: null,
    barelioDrainTickDamage: 0,
    mavieTakedowns: 0,
    damagedByUids: [],
    fireBurnTime: 0,
    kamuiReviveUsed: false,
    kamuiRevivedOnce: false,
    kamuiRevivePending: false,
    kamuiAsBoostTimer: 0,
    kamuiAsBonus: 0,
    kamuiAuraActive: false,
    kamuiAuraTickTimer: 0,
    kamuiAuraPower: 0,
    lucentSlamsRemaining: 0,
    lucentSlamTimer: 0,
    lucentSlamPower: 0,
    xenoDrones: 0,
    repetidoraStacks: 0,
    periodicShieldTimer: 0,
    periodicManaTimer: 0,
    periodicRegenTimer: 0,
    itemRegenTimer: 0,
    solarCrystalGoldTimer: 0,
    healCutTimer: 0,
    healCutAmount: 0,
    shadowStealthTimer: 0,
    shadowStealthUsed: false,
    kalielHoTTimer: 0,
    kalielHoTTickTimer: 0,
    kalielHoTPerTick: 0,
    kalielDmgBuffTimer: 0,
    kalielDmgBuffAmount: 0,
    kalielResurrectTimer: 2.0,
    reviveAvailable: stats.reviveAvailable,
    reviveBonusHp: stats.reviveBonusHp,
    reviveDamageReduction: stats.reviveDamageReduction,
    revivingTimer: 0,
    targetUid: null,
    damageDealt: 0,
    damageTaken: 0,
    healingDone: 0,
    spellType: def.spellType,
    spellPower:
      def.cost === 5 && star === 3 && !def.isNeutral
        ? Math.max(10000, def.spellPower[2] ?? 10000)
        : (def.spellPower[star - 1] ?? def.spellPower[0]),
  };
}

function createBurningTilesForTeam(
  ownerTeam: 'player' | 'enemy',
  fogoTier: number,
  allUnits: CombatUnit[],
  avoidKeys?: Set<string>
): BurningTile[] {
  const { count, dps, allUnderEnemies } = getFireTileConfig(fogoTier);
  if (count <= 0) return [];

  const chosen: Array<{ col: number; row: number }> = [];
  const chosenKeys = new Set<string>();

  const aliveEnemies = allUnits.filter((u) => u.alive && u.team !== ownerTeam);
  const shuffleInPlace = <T,>(arr: T[]): T[] => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  if (allUnderEnemies) {
    // Level 3 (5 pieces): ALL fire spots always spawn directly underneath alive enemy units!
    const freshEnemies = shuffleInPlace(
      aliveEnemies.filter((e) => !avoidKeys || !avoidKeys.has(`${e.col},${e.row}`))
    );
    const repeatEnemies = shuffleInPlace(
      aliveEnemies.filter((e) => avoidKeys && avoidKeys.has(`${e.col},${e.row}`))
    );
    for (const enemy of [...freshEnemies, ...repeatEnemies]) {
      if (chosen.length >= count) break;
      const key = `${enemy.col},${enemy.row}`;
      if (chosenKeys.has(key)) continue;
      chosen.push({ col: enemy.col, row: enemy.row });
      chosenKeys.add(key);
    }
  } else {
    // Levels 1 & 2: guarantee at least 1 spot directly under an alive enemy unit, then fill random enemy-side hexes
    if (aliveEnemies.length > 0) {
      const freshEnemies = aliveEnemies.filter(
        (e) => !avoidKeys || !avoidKeys.has(`${e.col},${e.row}`)
      );
      const enemyPool = freshEnemies.length > 0 ? freshEnemies : aliveEnemies;
      const pickedEnemy = enemyPool[Math.floor(Math.random() * enemyPool.length)];
      chosen.push({ col: pickedEnemy.col, row: pickedEnemy.row });
      chosenKeys.add(`${pickedEnemy.col},${pickedEnemy.row}`);
    }

    const rowStart = ownerTeam === 'player' ? 0 : 4;
    const freshCandidates: Array<{ col: number; row: number }> = [];
    const fallbackCandidates: Array<{ col: number; row: number }> = [];
    for (let r = rowStart; r < rowStart + 4; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const key = `${c},${r}`;
        if (chosenKeys.has(key)) continue;
        if (avoidKeys && avoidKeys.has(key)) {
          fallbackCandidates.push({ col: c, row: r });
        } else {
          freshCandidates.push({ col: c, row: r });
        }
      }
    }

    shuffleInPlace(freshCandidates);
    shuffleInPlace(fallbackCandidates);

    for (const cell of [...freshCandidates, ...fallbackCandidates]) {
      if (chosen.length >= count) break;
      chosen.push(cell);
    }
  }

  return chosen.map((cell) => ({
    col: cell.col,
    row: cell.row,
    ownerTeam,
    dps,
    tickTimer: 0.25,
    isSynergyTile: true,
  }));
}

export class CombatEngine {
  public units: CombatUnit[] = [];
  public projectiles: CombatProjectile[] = [];
  public effects: SpellEffect[] = [];
  public floatingTexts: FloatingText[] = [];
  public burningTiles: BurningTile[] = [];
  public waterSpots: WaterSpot[] = [];
  public delayedOrbs: DelayedOrb[] = [];
  public elapsed = 0;
  public finished = false;
  public winner: 'player' | 'enemy' | 'draw' | null = null;
  public playerCombatGold = 0;

  private playerTraits: Map<TraitId, number>;
  private enemyTraits: Map<TraitId, number>;
  private layout: HexLayout;
  private fireRelocateTimer = 0;
  private playerTsunamiTimer = 0;
  private enemyTsunamiTimer = 0;
  private playerTsunamiCount = 0;
  private enemyTsunamiCount = 0;
  private playerFireTornadoCount = 0;
  private playerFireTornadoNextTime = 10.0;
  private playerFireTornadoTicksLeft = 0;
  private playerFireTornadoTickTimer = 0;
  private enemyFireTornadoCount = 0;
  private enemyFireTornadoNextTime = 10.0;
  private enemyFireTornadoTicksLeft = 0;
  private enemyFireTornadoTickTimer = 0;

  constructor(
    playerBoard: UnitInstance[],
    enemyBoard: RivalUnitBlueprint[],
    layout: HexLayout,
    waterSpotPools?: { player?: HexCoord[]; enemy?: HexCoord[] }
  ) {
    this.layout = layout;
    this.playerTraits = buildTraitLevelMap(playerBoard.map((u) => u.champId));
    this.enemyTraits = buildTraitLevelMap(enemyBoard.map((u) => u.champId));

    const playerWaterTier = getTraitLevel(this.playerTraits, 'agua');
    const enemyWaterTier = getTraitLevel(this.enemyTraits, 'agua');
    const playerPool = waterSpotPools?.player ?? generateWaterSpotPool('player');
    const enemyPool = waterSpotPools?.enemy ?? generateWaterSpotPool('enemy');
    const activePlayerSpots = getActiveWaterSpots(playerPool, playerWaterTier);
    const activeEnemySpots = getActiveWaterSpots(enemyPool, enemyWaterTier);

    this.waterSpots = [
      ...activePlayerSpots.map((s) => ({ ...s, team: 'player' as const })),
      ...activeEnemySpots.map((s) => ({ ...s, team: 'enemy' as const })),
    ];

    for (const u of playerBoard) {
      if (u.location !== 'board' || u.col === undefined || u.row === undefined) continue;
      const onWaterSpot = isCoordOnWaterSpot(u.col, u.row, activePlayerSpots);
      this.units.push(
        createCombatUnit(
          u.uid,
          u.champId,
          u.star,
          u.col,
          u.row,
          u.items,
          'player',
          this.playerTraits,
          layout,
          onWaterSpot
        )
      );
    }

    enemyBoard.forEach((u, idx) => {
      const onWaterSpot = isCoordOnWaterSpot(u.col, u.row, activeEnemySpots);
      this.units.push(
        createCombatUnit(
          u.uid ?? `enemy_${idx}_${u.champId}`,
          u.champId,
          u.star,
          u.col,
          u.row,
          u.items,
          'enemy',
          this.enemyTraits,
          layout,
          onWaterSpot
        )
      );
    });

    // Ignite random enemy hexes for Fogo synergy (at least 1 under an enemy unit)
    this.burningTiles = [
      ...createBurningTilesForTeam('player', getTraitLevel(this.playerTraits, 'fogo'), this.units),
      ...createBurningTilesForTeam('enemy', getTraitLevel(this.enemyTraits, 'fogo'), this.units),
    ];
  }

  public updateLayout(layout: HexLayout): void {
    this.layout = layout;
    for (const u of this.units) {
      const target = hexToPixel(u.col, u.row, layout);
      if (u.moveProgress >= 1) {
        u.x = target.x;
        u.y = target.y;
        u.fromX = target.x;
        u.fromY = target.y;
      }
    }
  }

  private isTargetable(u: CombatUnit): boolean {
    return u.alive && u.shadowStealthTimer <= 0;
  }

  private isManaLocked(u: CombatUnit): boolean {
    return u.guadanShieldActive && u.shield > 0;
  }

  private getOccupiedSet(excludeUid?: string): Set<string> {
    const set = new Set<string>();
    for (const u of this.units) {
      if (!u.alive && u.revivingTimer <= 0) continue;
      if (u.uid === excludeUid) continue;
      set.add(hexKey(u.col, u.row));
    }
    return set;
  }

  public step(dtRaw: number): CombatStateSnapshot {
    const dt = Math.min(0.05, dtRaw);
    if (this.finished) return this.getSnapshot();

    this.elapsed += dt;

    // Update effects & floating text
    for (const fx of this.effects) fx.age += dt;
    this.effects = this.effects.filter((fx) => fx.age < fx.duration);

    for (const ft of this.floatingTexts) {
      ft.age += dt;
      ft.y -= 28 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.age < ft.duration);

    // Relocate Fogo synergy burning tiles onto fresh random enemy hexes every 7 seconds
    this.fireRelocateTimer += dt;
    if (this.fireRelocateTimer >= 7.0) {
      this.fireRelocateTimer -= 7.0;
      const prevKeys = new Set(
        this.burningTiles
          .filter((t) => t.isSynergyTile)
          .map((t) => `${t.col},${t.row}`)
      );
      const nonSynergy = this.burningTiles.filter((t) => !t.isSynergyTile);
      const nextPlayerFire = createBurningTilesForTeam(
        'player',
        getTraitLevel(this.playerTraits, 'fogo'),
        this.units,
        prevKeys
      );
      const nextEnemyFire = createBurningTilesForTeam(
        'enemy',
        getTraitLevel(this.enemyTraits, 'fogo'),
        this.units,
        prevKeys
      );
      const newlyIgnited = [...nextPlayerFire, ...nextEnemyFire];
      for (const nt of newlyIgnited) {
        const pos = hexToPixel(nt.col, nt.row, this.layout);
        this.spawnEffect('ring', pos.x, pos.y, this.layout.hexRadius * 1.15, '#F97316', 0.45);
      }
      this.burningTiles = [...nonSynergy, ...newlyIgnited];
    }

    // Fogo 5-piece Flame Tornado: triggers at 10s of combat, lasts 5s, incinerates enemies for 1500 total damage (10 ticks x 150)
    this.updateFireTornado('player', dt);
    this.updateFireTornado('enemy', dt);

    // Água 7-piece Tsunami: every 7 seconds, deals 1500 damage & heals 750 HP (+500 to each on every new activation)
    if (getWaterConfig(getTraitLevel(this.playerTraits, 'agua')).hasTsunami) {
      this.playerTsunamiTimer += dt;
      if (this.playerTsunamiTimer >= 7.0) {
        this.playerTsunamiTimer -= 7.0;
        this.triggerWaterTsunami('player');
      }
    }
    if (getWaterConfig(getTraitLevel(this.enemyTraits, 'agua')).hasTsunami) {
      this.enemyTsunamiTimer += dt;
      if (this.enemyTsunamiTimer >= 7.0) {
        this.enemyTsunamiTimer -= 7.0;
        this.triggerWaterTsunami('enemy');
      }
    }

    // Update burning tiles (Fogo synergy & Vilma spell)
    this.updateBurningTiles(dt);

    // Update projectiles
    this.updateProjectiles(dt);

    // Update delayed arena orbs (e.g. Gohr's 2s Water Orb)
    this.updateDelayedOrbs(dt);

    // Update each unit
    for (const u of this.units) {
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 4);
      if (u.lungeTimer > 0) u.lungeTimer = Math.max(0, u.lungeTimer - dt * 5);

      // Kamui Divine Resurrection & Guardian Angel revive check
      if (!u.alive && u.revivingTimer > 0) {
        u.revivingTimer -= dt;
        if (u.revivingTimer <= 0) {
          if (u.kamuiRevivePending) {
            u.kamuiRevivePending = false;
            u.alive = true;
            u.hp = u.maxHp;
            u.mana = Math.min(u.maxMana, u.mana + 25);
            const bonusAs = u.baseAttackSpeed;
            u.kamuiAsBonus = bonusAs;
            u.kamuiAsBoostTimer = 5.0;
            u.attackSpeed = Math.min(3.8, u.attackSpeed + bonusAs);
            u.kamuiAuraActive = true;
            u.kamuiAuraTickTimer = 0.25;
            this.spawnEffect('ring', u.x, u.y, this.layout.hexRadius * 1.9, '#FDE047', 0.65);
            this.spawnEffect('heal', u.x, u.y, this.layout.hexRadius * 1.35, '#FACC15', 0.55);
            this.spawnText(u.x, u.y - 30, 'RENASCEU! +100% VEL. ATK', '#FEF08A', true);
          } else {
            u.alive = true;
            u.stunTimer = 0;
            u.slowTimer = 0;
            if (u.reviveBonusHp > 0) {
              u.maxHp += u.reviveBonusHp;
            }
            u.hp = u.maxHp;
            if (u.reviveDamageReduction > 0) {
              u.damageReduction = Math.min(
                0.85,
                1 - (1 - u.damageReduction) * (1 - u.reviveDamageReduction)
              );
            }
            u.mana = Math.min(u.maxMana, u.mana + 20);
            this.spawnEffect('ring', u.x, u.y, this.layout.hexRadius * 1.7, '#22C55E', 0.65);
            this.spawnEffect('heal', u.x, u.y, 48, '#4ADE80', 0.55);
            const reviveParts: string[] = [];
            if (u.reviveBonusHp > 0) reviveParts.push(`+${u.reviveBonusHp} HP`);
            if (u.reviveDamageReduction > 0) {
              reviveParts.push(`-${Math.round(u.reviveDamageReduction * 100)}% DANO`);
            }
            this.spawnText(
              u.x,
              u.y - 28,
              reviveParts.length > 0 ? `RESSUSCITOU! ${reviveParts.join(' · ')}` : 'REVIVEU!',
              '#4ADE80',
              true
            );
          }
        }
        continue;
      }

      if (!u.alive) continue;

      // Sombrio 6s intangibility / stealth countdown
      if (u.shadowStealthTimer > 0) {
        u.shadowStealthTimer = Math.max(0, u.shadowStealthTimer - dt);
      }

      // Kamui +100% Attack Speed duration timer
      if (u.kamuiAsBoostTimer > 0) {
        u.kamuiAsBoostTimer -= dt;
        if (u.kamuiAsBoostTimer <= 0) {
          u.kamuiAsBoostTimer = 0;
          u.attackSpeed = Math.max(u.baseAttackSpeed * 0.5, u.attackSpeed - u.kamuiAsBonus);
          u.kamuiAsBonus = 0;
        }
      }

      // Kamui Divine Drain Aura (drains life from enemies within 1 hex every 0.5s)
      if (u.kamuiAuraActive) {
        u.kamuiAuraTickTimer -= dt;
        if (u.kamuiAuraTickTimer <= 0) {
          u.kamuiAuraTickTimer += 0.5;
          const adjacentEnemies = this.units.filter(
            (e) => this.isTargetable(e) && e.team !== u.team && hexDistance(u, e) <= 1
          );
          if (adjacentEnemies.length > 0) {
            let totalDrained = 0;
            for (const enemy of adjacentEnemies) {
              const drainRaw = Math.max(u.kamuiAuraPower, Math.round(enemy.maxHp * 0.04));
              const dealt = this.applyDamage(u, enemy, drainRaw, 'magic', false);
              totalDrained += dealt;
              this.spawnEffect('beam', enemy.x, enemy.y, 5, '#FDE047', 0.22, u.x, u.y);
            }
            if (totalDrained > 0 && u.alive) {
              this.applyHeal(u, u, totalDrained);
            }
          }
        }
      }

      // Guadan shield-break fallback check
      if (u.guadanShieldActive && u.shield <= 0) {
        this.triggerGuadanShieldExplosion(u);
      }

      // Ceifador healing reduction timer
      if (u.healCutTimer > 0) {
        u.healCutTimer = Math.max(0, u.healCutTimer - dt);
        if (u.healCutTimer <= 0) {
          u.healCutAmount = 0;
        }
      }

      // Túnica de Guerra: periodic 600 shield every 10s
      if (u.periodicShieldAmount > 0 && u.periodicShieldInterval > 0) {
        u.periodicShieldTimer += dt;
        if (u.periodicShieldTimer >= u.periodicShieldInterval) {
          u.periodicShieldTimer -= u.periodicShieldInterval;
          this.applyShield(u, u.periodicShieldAmount);
          this.spawnEffect('ring', u.x, u.y, this.layout.hexRadius * 1.15, '#F59E0B', 0.4);
          this.spawnText(u.x, u.y - 26, `ESCUDO +${u.periodicShieldAmount}`, '#FDE68A');
        }
      }

      // Manatryz: periodic +30 mana every 3s
      if (u.periodicManaAmount > 0 && u.periodicManaInterval > 0) {
        u.periodicManaTimer += dt;
        if (u.periodicManaTimer >= u.periodicManaInterval) {
          u.periodicManaTimer -= u.periodicManaInterval;
          if (!this.isManaLocked(u)) {
            u.mana = Math.min(u.maxMana, u.mana + u.periodicManaAmount);
            this.spawnText(u.x, u.y - 26, `+${u.periodicManaAmount} MANA`, '#60A5FA');
          }
        }
      }

      // Rubi Divino: periodic HP & Mana regen every 3s
      if ((u.periodicRegenHp > 0 || u.periodicRegenMana > 0) && u.periodicRegenInterval > 0) {
        u.periodicRegenTimer += dt;
        if (u.periodicRegenTimer >= u.periodicRegenInterval) {
          u.periodicRegenTimer -= u.periodicRegenInterval;
          if (u.periodicRegenHp > 0 && u.hp < u.maxHp) {
            this.applyHeal(u, u, u.periodicRegenHp);
          }
          if (u.periodicRegenMana > 0 && !this.isManaLocked(u)) {
            u.mana = Math.min(u.maxMana, u.mana + u.periodicRegenMana);
            this.spawnText(u.x, u.y - 26, `+${u.periodicRegenMana} MANA`, '#60A5FA');
          }
        }
      }

      // Passive HP and/or Mana per second (Arcanjos & Mago)
      if (u.itemHpPerSec > 0 || u.itemManaPerSec > 0) {
        u.itemRegenTimer += dt;
        if (u.itemRegenTimer >= 1.0) {
          u.itemRegenTimer -= 1.0;
          if (u.itemHpPerSec > 0 && u.hp < u.maxHp) {
            this.applyHeal(u, u, u.itemHpPerSec);
          }
          if (u.itemManaPerSec > 0 && !this.isManaLocked(u)) {
            u.mana = Math.min(u.maxMana, u.mana + u.itemManaPerSec);
          }
        }
      }

      // Secret effect: unit equipped with 3x Cristal Solar simultaneously generates +1g/s
      if (
        u.team === 'player' &&
        u.items.filter((id) => id === 'cristal_solar').length >= 3
      ) {
        u.solarCrystalGoldTimer += dt;
        while (u.solarCrystalGoldTimer >= 1.0) {
          u.solarCrystalGoldTimer -= 1.0;
          this.playerCombatGold += 1;
          this.spawnEffect('ring', u.x, u.y, this.layout.hexRadius * 1.05, '#FDE047', 0.35);
          this.spawnText(u.x, u.y - 38, '+1g ✦', '#FDE047', true);
        }
      }

      // Kaliel Hino da Ascensão: 3s team regeneration HoT (6 ticks x 0.5s)
      if (u.kalielHoTTimer > 0) {
        u.kalielHoTTimer -= dt;
        u.kalielHoTTickTimer -= dt;
        while (u.kalielHoTTickTimer <= 0 && u.kalielHoTTimer > -0.05) {
          u.kalielHoTTickTimer += 0.5;
          if (u.hp < u.maxHp) {
            this.applyHeal(u, u, u.kalielHoTPerTick);
          }
          this.spawnEffect('heal', u.x, u.y, this.layout.hexRadius * 0.9, '#FEF08A', 0.3);
        }
        if (u.kalielHoTTimer <= 0) {
          u.kalielHoTTimer = 0;
          u.kalielHoTPerTick = 0;
        }
      }

      // Kaliel Hino da Ascensão: 5s team damage buff (+15% / +20% / +100%)
      if (u.kalielDmgBuffTimer > 0) {
        u.kalielDmgBuffTimer -= dt;
        if (u.kalielDmgBuffTimer <= 0) {
          u.kalielDmgBuffTimer = 0;
          u.kalielDmgBuffAmount = 0;
        }
      }

      // Kaliel 3★ passive: resurrects dead allies in combat every 2 seconds
      if (u.champId === 'kaliel' && u.star === 3 && u.alive) {
        u.kalielResurrectTimer -= dt;
        if (u.kalielResurrectTimer <= 0) {
          u.kalielResurrectTimer = 2.0;
          const deadAllies = this.units.filter(
            (ally) =>
              ally.team === u.team &&
              !ally.alive &&
              ally.revivingTimer <= 0 &&
              ally.uid !== u.uid
          );
          if (deadAllies.length > 0) {
            for (const ally of deadAllies) {
              ally.alive = true;
              ally.hp = ally.maxHp;
              ally.stunTimer = 0;
              ally.slowTimer = 0;
              ally.shadowStealthTimer = 0;
              ally.mana = Math.min(ally.maxMana, Math.round(ally.maxMana * 0.5));
              this.spawnEffect('beam', u.x, u.y, 10, '#FEF08A', 0.5, ally.x, ally.y);
              this.spawnEffect('heal', ally.x, ally.y, this.layout.hexRadius * 1.6, '#FDE047', 0.65);
              this.spawnText(ally.x, ally.y - 32, 'RESSUSCITADO!', '#FEF08A', true);
            }
            soundEngine.playSpell();
          }
        }
      }

      // Track progressive burn duration while standing on an enemy fire tile
      if (this.isOnEnemyFire(u)) {
        u.fireBurnTime += dt;
      } else if (u.fireBurnTime > 0) {
        u.fireBurnTime = Math.max(0, u.fireBurnTime - dt * 1.5);
      }

      // Água passive HP and Mana regeneration (20 / 35 / 55 / 90 per second)
      if (u.traits.includes('agua')) {
        const teamTraits = u.team === 'player' ? this.playerTraits : this.enemyTraits;
        const aguaTier = getTraitLevel(teamTraits, 'agua');
        const { regenPerSec, manaPerSec } = getWaterConfig(aguaTier);
        if (regenPerSec > 0 || manaPerSec > 0) {
          u.regenTimer += dt;
          if (u.regenTimer >= 1.0) {
            u.regenTimer -= 1.0;
            if (regenPerSec > 0 && u.hp < u.maxHp) {
              this.applyHeal(u, u, regenPerSec);
            }
            if (manaPerSec > 0 && !this.isManaLocked(u)) {
              u.mana = Math.min(u.maxMana, u.mana + manaPerSec);
            }
          }
        }
      }

      // Gael active shield: heals Fernando (or lowest-HP ally) per second, explodes in area when shield ends
      if (u.gaelShieldActive) {
        u.gaelShieldTimer -= dt;
        if (u.shield <= 0 || u.gaelShieldTimer <= 0) {
          if (u.gaelShieldTimer <= 0 && u.shield > 0) {
            u.shield = 0;
          }
          u.gaelShieldActive = false;
          this.spawnEffect('meteor', u.x, u.y, this.layout.hexRadius * 2.2, '#F97316', 0.55);
          this.spawnText(u.x, u.y - 28, 'EXPLOSÃO!', '#FDBA74', true);
          const nearbyEnemies = this.units.filter(
            (e) => this.isTargetable(e) && e.team !== u.team && hexDistance(u, e) <= 1
          );
          for (const enemy of nearbyEnemies) {
            this.applyDamage(u, enemy, u.gaelExplosionPower, 'magic', false);
          }
        } else {
          u.gaelHealTimer += dt;
          if (u.gaelHealTimer >= 1.0) {
            u.gaelHealTimer -= 1.0;
            const teamAllies = this.units.filter((a) => a.alive && a.team === u.team);
            const fernando = teamAllies.find((a) => a.name.toLowerCase() === 'fernando');
            const healTarget =
              fernando ??
              [...teamAllies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ??
              u;
            if (healTarget.hp < healTarget.maxHp) {
              this.applyHeal(u, healTarget, u.gaelHealAmount);
              if (healTarget.uid !== u.uid) {
                this.spawnEffect('beam', u.x, u.y, 8, '#34D399', 0.3, healTarget.x, healTarget.y);
              }
            }
          }
        }
      }

      // Movement interpolation
      if (u.moveProgress < 1) {
        u.moveProgress = Math.min(1, u.moveProgress + dt / u.moveDuration);
        const targetPos = hexToPixel(u.col, u.row, this.layout);
        const ease = 1 - Math.pow(1 - u.moveProgress, 3);
        u.x = u.fromX + (targetPos.x - u.fromX) * ease;
        u.y = u.fromY + (targetPos.y - u.fromY) * ease;
        if (u.moveProgress >= 1) {
          u.leapArc = 0;
        }
        continue;
      }

      // Status timers
      if (u.stunTimer > 0) {
        u.stunTimer = Math.max(0, u.stunTimer - dt);
        if (u.farrenLaserTimer > 0) {
          u.farrenLaserTimer = 0;
          u.farrenLaserElapsed = 0;
          u.farrenLaserTargetUid = null;
          u.farrenLaserTargetUids = [];
        }
        if (u.barelioDrainTimer > 0) {
          u.barelioDrainTimer = 0;
          u.barelioDrainTargetUid = null;
        }
        continue;
      }
      if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - dt);
      if (u.reflectTimer > 0) u.reflectTimer = Math.max(0, u.reflectTimer - dt);

      // Lucent staggered 3-slam ground combo (3rd slam stuns all nearby enemies for 2s)
      if (u.lucentSlamsRemaining > 0) {
        u.lucentSlamTimer -= dt;
        if (u.lucentSlamTimer <= 0) {
          u.lucentSlamsRemaining -= 1;
          const isFinalSlam = u.lucentSlamsRemaining === 0;
          const slamDmg = Math.round(u.lucentSlamPower * (isFinalSlam ? 0.9 : 0.65));
          const slamEnemies = this.units.filter(
            (e) => this.isTargetable(e) && e.team !== u.team && hexDistance(u, e) <= 1
          );
          this.spawnEffect(
            isFinalSlam ? 'meteor' : 'ring',
            u.x,
            u.y,
            this.layout.hexRadius * (isFinalSlam ? 2.5 : 2.15),
            isFinalSlam ? '#FDE047' : u.primaryColor,
            isFinalSlam ? 0.55 : 0.4
          );
          for (const e of slamEnemies) {
            this.applyDamage(u, e, slamDmg, 'physical', false);
            if (isFinalSlam && this.isTargetable(e)) {
              e.stunTimer = Math.max(e.stunTimer, 2.0);
            }
          }
          if (isFinalSlam) {
            this.spawnText(u.x, u.y - 30, '3º GOLPE · ATORDOA 2s!', '#FDE047', true);
          } else {
            this.spawnText(u.x, u.y - 26, '2º GOLPE!', '#FDE68A');
            u.lucentSlamTimer = 0.32;
          }
        }
      }

      // Farren's 6-second escalating Ocean Energy Laser channel (1/2/3 simultaneous targets by star, +50% dmg/s, heals 80% of dmg dealt)
      if (u.farrenLaserTimer > 0) {
        u.farrenLaserTimer -= dt;
        u.farrenLaserElapsed += dt;
        u.farrenLaserTickTimer -= dt;
        const laserEnemies = this.units.filter((e) => this.isTargetable(e) && e.team !== u.team);
        if (laserEnemies.length === 0) {
          u.farrenLaserTimer = 0;
          u.farrenLaserElapsed = 0;
          u.farrenLaserTargetUid = null;
          u.farrenLaserTargetUids = [];
          continue;
        }
        const desiredCount = u.star;
        const activeTargets: CombatUnit[] = [];
        for (const tid of u.farrenLaserTargetUids) {
          const found = laserEnemies.find((e) => e.uid === tid);
          if (found && !activeTargets.some((t) => t.uid === found.uid)) {
            activeTargets.push(found);
          }
        }
        if (activeTargets.length < desiredCount) {
          const candidates = laserEnemies
            .filter((e) => !activeTargets.some((t) => t.uid === e.uid))
            .sort((a, b) => hexDistance(u, a) - hexDistance(u, b));
          for (const cand of candidates) {
            if (activeTargets.length >= desiredCount) break;
            activeTargets.push(cand);
          }
        }
        u.farrenLaserTargetUids = activeTargets.map((t) => t.uid);
        u.farrenLaserTargetUid = u.farrenLaserTargetUids[0] ?? null;
        if (activeTargets.length > 0) {
          u.facing = activeTargets[0].x >= u.x ? 1 : -1;
        }
        const rampStage = Math.min(5, Math.floor(u.farrenLaserElapsed));
        const rampMult = 1 + rampStage * 0.5;
        const rampColors = ['#38BDF8', '#06B6D4', '#3B82F6', '#A855F7', '#EC4899', '#FACC15'];
        const ringColor = rampColors[rampStage] ?? '#38BDF8';
        while (u.farrenLaserTickTimer <= 0 && activeTargets.length > 0) {
          u.farrenLaserTickTimer += 0.5;
          const tickDamage = Math.round(u.farrenLaserTickDamage * rampMult);
          let totalDealt = 0;
          for (const lt of activeTargets) {
            if (!this.isTargetable(lt)) continue;
            const dealt = this.applyDamage(u, lt, tickDamage, 'magic', false);
            totalDealt += dealt;
            this.spawnEffect(
              'ring',
              lt.x,
              lt.y,
              this.layout.hexRadius * (0.68 + rampStage * 0.08),
              ringColor,
              0.25
            );
          }
          if (totalDealt > 0 && u.alive) {
            this.applyHeal(u, u, Math.round(totalDealt * 0.8));
          }
        }
        if (u.farrenLaserTimer <= 0) {
          u.farrenLaserTimer = 0;
          u.farrenLaserElapsed = 0;
          u.farrenLaserTargetUid = null;
          u.farrenLaserTargetUids = [];
        }
        continue;
      }

      // Barelio's 2.5s Vitality Prison drain: binds target and heals Barelio for 100% of drained damage
      if (u.barelioDrainTimer > 0) {
        u.barelioDrainTimer -= dt;
        u.barelioDrainTickTimer -= dt;
        const drainTarget =
          this.units.find((e) => this.isTargetable(e) && e.uid === u.barelioDrainTargetUid) ?? null;
        if (!drainTarget) {
          u.barelioDrainTimer = 0;
          u.barelioDrainTargetUid = null;
        } else {
          u.facing = drainTarget.x >= u.x ? 1 : -1;
          drainTarget.stunTimer = Math.max(drainTarget.stunTimer, 0.25);
          while (u.barelioDrainTickTimer <= 0 && this.isTargetable(drainTarget)) {
            u.barelioDrainTickTimer += 0.5;
            const dealt = this.applyDamage(u, drainTarget, u.barelioDrainTickDamage, 'magic', false);
            if (dealt > 0 && u.alive) {
              this.applyHeal(u, u, dealt);
            }
            this.spawnEffect(
              'ring',
              drainTarget.x,
              drainTarget.y,
              this.layout.hexRadius * 0.85,
              '#C084FC',
              0.3
            );
          }
          if (u.barelioDrainTimer <= 0 || !this.isTargetable(drainTarget)) {
            u.barelioDrainTimer = 0;
            u.barelioDrainTargetUid = null;
          }
          continue;
        }
      }

      // Find or validate target (skip intangible Sombrio units)
      const enemies = this.units.filter((e) => this.isTargetable(e) && e.team !== u.team);
      if (enemies.length === 0) continue;

      let target = enemies.find((e) => e.uid === u.targetUid) ?? null;
      if (!target || hexDistance(u, target) > u.range) {
        enemies.sort((a, b) => hexDistance(u, a) - hexDistance(u, b));
        target = enemies[0];
        u.targetUid = target.uid;
      }

      u.facing = target.x >= u.x ? 1 : -1;

      const dist = hexDistance(u, target);
      if (dist > u.range) {
        const occupied = this.getOccupiedSet(u.uid);
        const nextHex = findNextStepBFS(
          { col: u.col, row: u.row },
          { col: target.col, row: target.row },
          occupied,
          u.range
        );
        if (nextHex) {
          u.fromX = u.x;
          u.fromY = u.y;
          u.col = nextHex.col;
          u.row = nextHex.row;
          u.moveProgress = 0;
          u.moveDuration = 0.34;
          u.leapArc = 0;
        }
        continue;
      }

      // Cast spell if full mana (Núcleo Estelar refunds 50% of spent mana; Guadan cannot recast while shield is active)
      if (u.mana >= u.maxMana && !this.isManaLocked(u)) {
        const refund =
          u.manaRefundPct > 0
            ? Math.min(u.maxMana - 1, Math.round(u.maxMana * u.manaRefundPct))
            : 0;
        u.mana = refund;
        this.castSpell(u, target);
        u.attackCooldown = 0.45;
        continue;
      }

      // Basic attack cooldown (+25% Attack Speed while standing on a friendly burning tile)
      const onFriendlyFire = this.burningTiles.some(
        (bt) => bt.ownerTeam === u.team && bt.col === u.col && bt.row === u.row
      );
      const speedMult = (u.slowTimer > 0 ? 0.72 : 1.0) * (onFriendlyFire ? 1.25 : 1.0);
      u.attackCooldown -= dt * speedMult;
      if (u.attackCooldown <= 0) {
        this.performBasicAttack(u, target);
        u.attackCooldown = 1 / Math.max(0.25, u.attackSpeed);
      }
    }

    // Check victory / overtime
    const playerAlive = this.units.filter(
      (u) => u.team === 'player' && (u.alive || u.revivingTimer > 0)
    ).length;
    const enemyAlive = this.units.filter(
      (u) => u.team === 'enemy' && (u.alive || u.revivingTimer > 0)
    ).length;

    if (playerAlive === 0 || enemyAlive === 0 || this.elapsed >= 45) {
      this.finished = true;
      if (playerAlive > 0 && enemyAlive === 0) this.winner = 'player';
      else if (enemyAlive > 0 && playerAlive === 0) this.winner = 'enemy';
      else if (playerAlive > enemyAlive) this.winner = 'player';
      else if (enemyAlive > playerAlive) this.winner = 'enemy';
      else this.winner = 'draw';
    }

    return this.getSnapshot();
  }

  private updateBurningTiles(dt: number): void {
    const activeTiles: BurningTile[] = [];
    for (const tile of this.burningTiles) {
      if (tile.remainingDuration !== undefined) {
        tile.remainingDuration -= dt;
        if (tile.remainingDuration <= 0) continue;
      }
      activeTiles.push(tile);

      tile.tickTimer -= dt;
      if (tile.tickTimer > 0) continue;
      tile.tickTimer = 0.5;

      // 1. Burn targetable enemies standing on this fire tile
      const victims = this.units.filter(
        (u) =>
          this.isTargetable(u) && u.team !== tile.ownerTeam && u.col === tile.col && u.row === tile.row
      );

      // 2. Heal allies standing on their own team's fire tile (every 0.5s)
      const boostedAllies = this.units.filter(
        (u) => u.alive && u.team === tile.ownerTeam && u.col === tile.col && u.row === tile.row
      );

      if (victims.length === 0 && boostedAllies.length === 0) continue;

      const creditUnit =
        (tile.sourceUid ? this.units.find((u) => u.uid === tile.sourceUid) : null) ??
        this.units.find(
          (u) => u.team === tile.ownerTeam && u.traits.includes('fogo') && u.alive
        ) ??
        this.units.find((u) => u.team === tile.ownerTeam && u.traits.includes('fogo')) ??
        null;

      for (const victim of victims) {
        // Progressive burn damage: escalates +35% per second spent standing on the flames
        const progressiveMult = 1 + victim.fireBurnTime * 0.35;
        const tickDmg = Math.round((tile.dps * 0.5 + victim.maxHp * 0.014) * progressiveMult);
        if (creditUnit) {
          this.applyDamage(creditUnit, victim, tickDmg, 'magic', false);
        } else {
          const reducedTick = Math.max(1, Math.round(tickDmg * (1 - victim.damageReduction)));
          victim.hp = Math.max(0, victim.hp - reducedTick);
          if (victim.hp <= 0) this.killUnit(victim);
        }
        this.spawnEffect('ring', victim.x, victim.y, this.layout.hexRadius * 0.75, '#F97316', 0.25);
      }

      for (const ally of boostedAllies) {
        const tickHeal = Math.round(tile.dps * 0.45);
        if (ally.hp < ally.maxHp) {
          this.applyHeal(creditUnit ?? ally, ally, tickHeal);
        }
      }
    }
    this.burningTiles = activeTiles;
  }

  private performBasicAttack(attacker: CombatUnit, target: CombatUnit): void {
    attacker.attackCount += 1;
    const teamTraits = attacker.team === 'player' ? this.playerTraits : this.enemyTraits;

    // Mana gain on attack (+ Manitra/Cetro de Safira; blocked while Guadan's shield is active)
    if (!this.isManaLocked(attacker)) {
      const manaGain = 10 + attacker.manaOnAttack;
      attacker.mana = Math.min(attacker.maxMana, attacker.mana + manaGain);
    }

    // Repetidora stacking (+15% Attack Speed up to 6 stacks)
    if (
      attacker.repetidoraMaxStacks > 0 &&
      attacker.repetidoraStacks < attacker.repetidoraMaxStacks
    ) {
      attacker.repetidoraStacks += 1;
      attacker.attackSpeed = Math.min(
        4.5,
        attacker.attackSpeed + attacker.baseAttackSpeed * attacker.repetidoraBonusPerStack
      );
    }

    // Lunge direction
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    attacker.lungeDirX = dx / len;
    attacker.lungeDirY = dy / len;
    attacker.lungeTimer = 1;

    // Cutelo Serrado: doubles the basic attack
    const hitCount = attacker.doubleAttack ? 2 : 1;
    const perpX = -dy / len;
    const perpY = dx / len;

    for (let h = 0; h < hitCount; h++) {
      if (!target.alive) break;
      const rawDamage = Math.round(attacker.ad);
      const stunDur = attacker.stunOnHit > 0 ? attacker.stunOnHit : undefined;
      const manaSteal = attacker.manaStealOnHit > 0 ? attacker.manaStealOnHit : undefined;

      if (attacker.range > 1) {
        const offset = hitCount > 1 ? (h === 0 ? -7 : 7) : 0;
        this.projectiles.push({
          id: nextId('proj'),
          fromX: attacker.x + perpX * offset,
          fromY: attacker.y + perpY * offset,
          x: attacker.x + perpX * offset,
          y: attacker.y + perpY * offset,
          targetUid: target.uid,
          targetX: target.x,
          targetY: target.y,
          speed: h === 0 ? 450 : 395,
          color: h === 1 ? '#F97316' : attacker.accentColor,
          radius: 4.5,
          isSpell: false,
          onHitDamage: rawDamage,
          damageType: 'physical',
          sourceUid: attacker.uid,
          applyStun: stunDur,
          manaSteal,
          isCrit: false,
        });
      } else {
        this.applyDamage(attacker, target, rawDamage, 'physical', false, 'basic');
        if (this.isTargetable(target)) {
          if (stunDur) {
            target.stunTimer = Math.max(target.stunTimer, stunDur);
          }
          if (manaSteal) {
            const drained = Math.min(target.mana, manaSteal);
            if (drained > 0) {
              target.mana -= drained;
              if (!this.isManaLocked(attacker)) {
                attacker.mana = Math.min(attacker.maxMana, attacker.mana + drained);
              }
              this.spawnText(target.x, target.y - 30, `-${Math.round(drained)} MANA`, '#38BDF8');
            }
          }
        }
        if (h === 1) {
          this.spawnEffect('slash', target.x, target.y, this.layout.hexRadius * 0.9, '#F97316', 0.25);
        }
        soundEngine.playHit();
      }
    }

    // Dragão passive (2 pieces): every 3rd attack unleashes a powerful AOE dragon breath around the target
    if (
      attacker.traits.includes('dragao') &&
      getTraitLevel(teamTraits, 'dragao') >= 2 &&
      attacker.attackCount % 3 === 0
    ) {
      const breathDmg = Math.round(
        (attacker.ad * 1.75 + attacker.ap * 1.35) * attacker.bonusDamageMult
      );
      const aoeTargets = this.units.filter(
        (u) =>
          this.isTargetable(u) &&
          u.team !== attacker.team &&
          (u.uid === target.uid || hexDistance(target, u) <= 1)
      );
      const breathColor = attacker.traits.includes('agua') ? '#38BDF8' : '#FB7185';
      this.spawnEffect(
        'cone',
        attacker.x,
        attacker.y,
        this.layout.hexRadius * 3.0,
        breathColor,
        0.55,
        target.x,
        target.y
      );
      this.spawnEffect(
        'ring',
        target.x,
        target.y,
        this.layout.hexRadius * 2.15,
        breathColor,
        0.48
      );
      this.spawnText(attacker.x, attacker.y - 34, 'BAFORADA!', breathColor, true);
      soundEngine.playSpell();
      for (const victim of aoeTargets) {
        this.applyDamage(attacker, victim, breathDmg, 'magic', false);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const remaining: CombatProjectile[] = [];
    for (const p of this.projectiles) {
      const target = this.units.find((u) => u.uid === p.targetUid);
      if (target && target.alive) {
        p.targetX = target.x;
        p.targetY = target.y;
      }
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step + 8) {
        const source = this.units.find((u) => u.uid === p.sourceUid);
        if (source) {
          const damageSource: 'basic' | 'spell' = p.isSpell ? 'spell' : 'basic';
          if (p.aoeRadius && p.aoeRadius > 0) {
            this.spawnEffect('meteor', p.targetX, p.targetY, p.aoeRadius, p.color, 0.45);
            const victims = this.units.filter(
              (u) =>
                this.isTargetable(u) &&
                u.team !== source.team &&
                Math.hypot(u.x - p.targetX, u.y - p.targetY) <= p.aoeRadius!
            );
            for (const v of victims) {
              this.applyDamage(source, v, p.onHitDamage, p.damageType, Boolean(p.isCrit), damageSource);
              if (this.isTargetable(v)) {
                if (p.applySlow) v.slowTimer = Math.max(v.slowTimer, 2.4);
                if (p.applyStun) v.stunTimer = Math.max(v.stunTimer, p.applyStun);
              }
            }
            // Vilma spell: ignite the hex where the target unit is standing
            if (p.igniteGroundDps && target) {
              const existing = this.burningTiles.find(
                (bt) => bt.col === target.col && bt.row === target.row && bt.ownerTeam === source.team
              );
              if (existing) {
                existing.dps = Math.max(existing.dps, p.igniteGroundDps);
                if (existing.remainingDuration !== undefined) {
                  existing.remainingDuration = Math.max(
                    existing.remainingDuration,
                    p.igniteDuration ?? 5.0
                  );
                }
              } else {
                this.burningTiles.push({
                  col: target.col,
                  row: target.row,
                  ownerTeam: source.team,
                  dps: p.igniteGroundDps,
                  tickTimer: 0.2,
                  remainingDuration: p.igniteDuration ?? 5.0,
                  sourceUid: source.uid,
                });
              }
            }
          } else if (target && this.isTargetable(target)) {
            this.applyDamage(source, target, p.onHitDamage, p.damageType, Boolean(p.isCrit), damageSource);
            if (this.isTargetable(target)) {
              if (p.applySlow) target.slowTimer = Math.max(target.slowTimer, 2.2);
              if (p.applyStun) target.stunTimer = Math.max(target.stunTimer, p.applyStun);
              if (p.manaSteal && p.manaSteal > 0) {
                const drained = Math.min(target.mana, p.manaSteal);
                if (drained > 0) {
                  target.mana -= drained;
                  if (!this.isManaLocked(source)) {
                    source.mana = Math.min(source.maxMana, source.mana + drained);
                  }
                  this.spawnText(target.x, target.y - 30, `-${Math.round(drained)} MANA`, '#38BDF8');
                }
              }
            }
          }
        }
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
        remaining.push(p);
      }
    }
    this.projectiles = remaining;
  }

  private updateDelayedOrbs(dt: number): void {
    if (this.delayedOrbs.length === 0) return;
    const remaining: DelayedOrb[] = [];
    const rHex = this.layout.hexRadius;

    for (const orb of this.delayedOrbs) {
      orb.elapsed += dt;
      if (orb.elapsed >= orb.duration) {
        const caster = this.units.find((u) => u.uid === orb.ownerUid);
        const enemies = this.units.filter((e) => this.isTargetable(e) && e.team !== orb.ownerTeam);
        soundEngine.playSpell();
        this.spawnEffect(
          'meteor',
          orb.x,
          orb.y,
          rHex * (orb.isAscended ? 4.8 : 3.6),
          '#38BDF8',
          orb.isAscended ? 1.0 : 0.8
        );
        this.spawnEffect(
          'ring',
          orb.x,
          orb.y,
          rHex * (orb.isAscended ? 6.0 : 4.6),
          '#0EA5E9',
          0.75
        );
        this.spawnText(
          orb.x,
          orb.y - 34,
          orb.isAscended ? 'CATACLISMO ABISSAL!' : 'EXPLOSÃO ABISSAL!',
          '#7DD3FC',
          true
        );
        let totalOrbDealt = 0;
        for (const e of enemies) {
          if (caster) {
            const dealt = this.applyDamage(
              caster,
              e,
              orb.power,
              'magic',
              false
            );
            totalOrbDealt += dealt;
          }
          if (this.isTargetable(e)) {
            e.slowTimer = Math.max(e.slowTimer, 2.5);
          }
          this.spawnEffect('frost', e.x, e.y, rHex * 1.15, '#38BDF8', 0.45);
        }
        if (orb.healPct && orb.healPct > 0 && totalOrbDealt > 0 && caster && caster.alive) {
          const orbHeal = Math.round(totalOrbDealt * orb.healPct);
          if (orbHeal > 0) {
            this.applyHeal(caster, caster, orbHeal);
            this.spawnEffect('heal', caster.x, caster.y, rHex * 1.5, '#34D399', 0.55);
          }
        }
      } else {
        remaining.push(orb);
      }
    }

    this.delayedOrbs = remaining;
  }

  private castSpell(caster: CombatUnit, primaryTarget: CombatUnit): void {
    const apScale = caster.ap / 100;
    const power = Math.round(caster.spellPower * apScale);
    const allies = this.units.filter((u) => u.alive && u.team === caster.team);
    const enemies = this.units.filter((u) => this.isTargetable(u) && u.team !== caster.team);

    soundEngine.playSpell();

    const rHex = this.layout.hexRadius;

    switch (caster.spellType) {
      case 'gael_shield': {
        const shieldPct = caster.star === 3 ? 0.45 : caster.star === 2 ? 0.3 : 0.2;
        const shieldValue = this.applyShield(caster, Math.round(caster.maxHp * shieldPct * apScale));
        const healByStar = caster.star === 3 ? 55 : caster.star === 2 ? 35 : 20;
        caster.gaelShieldActive = true;
        caster.gaelShieldTimer = 5.0;
        caster.gaelHealTimer = 0.2;
        caster.gaelExplosionPower = power;
        caster.gaelHealAmount = Math.round(healByStar * apScale);
        this.spawnEffect('ring', caster.x, caster.y, rHex * 1.35, '#F97316', 0.45);
        this.spawnText(caster.x, caster.y - 26, `ESCUDO ${shieldValue}`, '#FDBA74');
        break;
      }
      case 'vilma_fire_orb': {
        const burnDpsByStar = caster.star === 3 ? 85 : caster.star === 2 ? 55 : 36;
        this.projectiles.push({
          id: nextId('spell'),
          fromX: caster.x,
          fromY: caster.y,
          x: caster.x,
          y: caster.y,
          targetUid: primaryTarget.uid,
          targetX: primaryTarget.x,
          targetY: primaryTarget.y,
          speed: 380,
          color: '#F97316',
          radius: 9,
          isSpell: true,
          onHitDamage: power,
          damageType: 'magic',
          sourceUid: caster.uid,
          aoeRadius: rHex * 2.1,
          igniteGroundDps: Math.round(burnDpsByStar * apScale),
          igniteDuration: 5.0,
        });
        break;
      }
      case 'salazar_dual_meteor': {
        const others = enemies
          .filter((e) => e.uid !== primaryTarget.uid)
          .sort((a, b) => hexDistance(caster, a) - hexDistance(caster, b));
        const strikeTargets = others.length > 0 ? [primaryTarget, others[0]] : [primaryTarget];

        for (const st of strikeTargets) {
          this.spawnEffect('meteor', st.x, st.y, rHex * 2.3, '#F97316', 0.65);
          for (const e of enemies) {
            if (hexDistance(st, e) <= 1) {
              this.applyDamage(caster, e, power, 'magic', false);
              e.stunTimer = Math.max(e.stunTimer, 1.0);
            }
          }
        }
        break;
      }
      case 'inariel_barrage': {
        const targets = [...enemies]
          .sort((a, b) => hexDistance(caster, b) - hexDistance(caster, a))
          .slice(0, 3);
        for (const t of targets) {
          this.projectiles.push({
            id: nextId('spell'),
            fromX: caster.x,
            fromY: caster.y,
            x: caster.x,
            y: caster.y,
            targetUid: t.uid,
            targetX: t.x,
            targetY: t.y,
            speed: 390,
            color: '#F97316',
            radius: 9,
            isSpell: true,
            onHitDamage: power,
            damageType: 'physical',
            sourceUid: caster.uid,
            aoeRadius: rHex * 1.8,
          });
        }
        if (caster.inarielStacks < 4) {
          caster.inarielStacks += 1;
          caster.attackSpeed = Math.min(3.8, caster.attackSpeed + caster.baseAttackSpeed * 0.25);
          this.spawnEffect('ring', caster.x, caster.y, rHex * 1.2, '#FDE047', 0.4);
          this.spawnText(
            caster.x,
            caster.y - 26,
            `+VEL ATK (${caster.inarielStacks}/4)`,
            '#FDE047'
          );
        }
        break;
      }
      case 'helio_solar_sphere': {
        if (caster.helioChargeCount < 1) {
          // 1st cast: Forge & hold the Giant Solar Sphere above Hélio
          caster.helioChargeCount = 1;
          const shieldAmt = Math.round(power * 0.6);
          this.applyShield(caster, shieldAmt);
          this.spawnEffect('meteor', caster.x, caster.y, rHex * 1.9, '#FDE047', 0.55);
          this.spawnText(caster.x, caster.y - 30, 'ESFERA SOLAR (1/2)', '#FDE047', true);
          for (const e of enemies) {
            if (hexDistance(caster, e) <= 1) {
              this.applyDamage(caster, e, Math.round(power * 0.3), 'magic', false);
            }
          }
        } else {
          // 2nd cast: Launch the Giant Solar Sphere onto the board hitting ALL enemies!
          caster.helioChargeCount = 0;
          const centerX =
            enemies.length > 0
              ? enemies.reduce((acc, e) => acc + e.x, 0) / enemies.length
              : this.layout.width / 2;
          const centerY =
            enemies.length > 0
              ? enemies.reduce((acc, e) => acc + e.y, 0) / enemies.length
              : this.layout.height / 2;

          const isAscended = caster.cost === 5 && caster.star === 3 && !caster.isNeutral;
          this.spawnEffect('beam', caster.x, caster.y, 26, '#FDE047', 0.5, centerX, centerY);
          this.spawnEffect(
            'meteor',
            centerX,
            centerY,
            rHex * (isAscended ? 6.2 : 5.2),
            '#F97316',
            isAscended ? 1.0 : 0.85
          );
          this.spawnText(
            centerX,
            centerY - 24,
            isAscended ? 'SOLAR SUPREMO!' : 'ESFERA SOLAR!',
            '#FEF08A',
            true
          );

          for (const e of enemies) {
            this.spawnEffect('ring', e.x, e.y, rHex * 1.4, '#FDE047', 0.55);
            this.applyDamage(caster, e, power, isAscended ? 'true' : 'magic', false);
          }
        }
        break;
      }
      case 'shield_stun': {
        this.applyShield(caster, Math.round(power * 1.15));
        caster.attackSpeed = Math.min(3.8, caster.attackSpeed + caster.baseAttackSpeed * 0.2);
        primaryTarget.stunTimer = Math.max(primaryTarget.stunTimer, 1.5);
        this.applyDamage(caster, primaryTarget, power, 'magic', false);
        this.spawnEffect('ring', caster.x, caster.y, rHex * 1.35, caster.primaryColor, 0.45);
        this.spawnText(caster.x, caster.y - 28, '+20% VEL. ATK', '#FDE047');
        this.spawnText(primaryTarget.x, primaryTarget.y - 30, 'ATORDOADO', '#FDE047');
        break;
      }
      case 'frost_arrow': {
        this.projectiles.push({
          id: nextId('spell'),
          fromX: caster.x,
          fromY: caster.y,
          x: caster.x,
          y: caster.y,
          targetUid: primaryTarget.uid,
          targetX: primaryTarget.x,
          targetY: primaryTarget.y,
          speed: 520,
          color: '#38BDF8',
          radius: 8,
          isSpell: true,
          onHitDamage: power,
          damageType: 'magic',
          sourceUid: caster.uid,
          applySlow: true,
          applyStun: 0.75,
        });
        break;
      }
      case 'shadow_strike': {
        this.applyDamage(caster, primaryTarget, Math.round(power * 1.3), 'physical', true);
        this.applyHeal(caster, caster, Math.round(power * 0.4));
        this.spawnEffect('slash', primaryTarget.x, primaryTarget.y, rHex * 1.1, caster.accentColor, 0.35);
        break;
      }
      case 'arcane_orb': {
        this.projectiles.push({
          id: nextId('spell'),
          fromX: caster.x,
          fromY: caster.y,
          x: caster.x,
          y: caster.y,
          targetUid: primaryTarget.uid,
          targetX: primaryTarget.x,
          targetY: primaryTarget.y,
          speed: 380,
          color: caster.primaryColor,
          radius: 9,
          isSpell: true,
          onHitDamage: power,
          damageType: 'magic',
          sourceUid: caster.uid,
          aoeRadius: rHex * 2.1,
        });
        break;
      }
      case 'seismic_slam': {
        // Lucent: 3 consecutive ground slams, 3rd slam stuns all enemies around him for 2s
        this.spawnEffect('ring', caster.x, caster.y, rHex * 2.0, caster.primaryColor, 0.38);
        this.spawnText(caster.x, caster.y - 26, '1º GOLPE!', '#FDE68A');
        for (const e of enemies) {
          if (hexDistance(caster, e) <= 1) {
            this.applyDamage(caster, e, Math.round(power * 0.55), 'physical', false);
          }
        }
        caster.lucentSlamsRemaining = 2;
        caster.lucentSlamTimer = 0.32;
        caster.lucentSlamPower = power;
        break;
      }
      case 'golem_smash': {
        this.spawnEffect('ring', caster.x, caster.y, rHex * 2.1, caster.primaryColor, 0.45);
        for (const e of enemies) {
          if (hexDistance(caster, e) <= 1) {
            this.applyDamage(caster, e, power, 'physical', false);
          }
        }
        break;
      }
      case 'solar_heal': {
        // Cristalys: heals 2 wounded allies (can include herself) and deals 200/340/650 magic dmg to 2 enemies near healed allies
        const healedAllies = [...allies]
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
          .slice(0, 2);
        for (const ally of healedAllies) {
          this.applyHeal(caster, ally, power);
          if (ally.uid !== caster.uid) {
            this.spawnEffect('beam', caster.x, caster.y, 10, '#38BDF8', 0.4, ally.x, ally.y);
          }
          this.spawnEffect('heal', ally.x, ally.y, rHex * 1.2, '#34D399', 0.5);
        }
        if (enemies.length > 0 && healedAllies.length > 0) {
          const magicDmgBase = [200, 340, 650][caster.star - 1] ?? 200;
          const magicDmg = Math.round(magicDmgBase * apScale);
          const nearEnemies = [...enemies]
            .sort((a, b) => {
              const distA = Math.min(...healedAllies.map((al) => hexDistance(al, a)));
              const distB = Math.min(...healedAllies.map((al) => hexDistance(al, b)));
              return distA - distB;
            })
            .slice(0, 2);
          for (const enemy of nearEnemies) {
            const origin =
              [...healedAllies].sort((a, b) => hexDistance(a, enemy) - hexDistance(b, enemy))[0] ??
              caster;
            this.spawnEffect('beam', origin.x, origin.y, 9, '#06B6D4', 0.35, enemy.x, enemy.y);
            this.spawnEffect('ring', enemy.x, enemy.y, rHex * 1.0, '#38BDF8', 0.4);
            this.applyDamage(caster, enemy, magicDmg, 'magic', false);
          }
        }
        break;
      }
      case 'frost_nova': {
        this.spawnEffect('frost', primaryTarget.x, primaryTarget.y, rHex * 2.2, '#38BDF8', 0.55);
        for (const e of enemies) {
          if (hexDistance(primaryTarget, e) <= 1) {
            this.applyDamage(caster, e, power, 'magic', false);
            e.slowTimer = Math.max(e.slowTimer, 3.0);
            e.stunTimer = Math.max(e.stunTimer, 0.85);
          }
        }
        break;
      }
      case 'twilight_volley': {
        const targets = [...enemies]
          .sort((a, b) => hexDistance(caster, a) - hexDistance(caster, b))
          .slice(0, 3);
        for (const t of targets) {
          this.projectiles.push({
            id: nextId('spell'),
            fromX: caster.x,
            fromY: caster.y,
            x: caster.x,
            y: caster.y,
            targetUid: t.uid,
            targetX: t.x,
            targetY: t.y,
            speed: 520,
            color: caster.accentColor,
            radius: 6,
            isSpell: true,
            onHitDamage: power,
            damageType: 'physical',
            sourceUid: caster.uid,
          });
        }
        break;
      }
      case 'steam_aegis': {
        const nearAllies = [...allies]
          .sort((a, b) => hexDistance(caster, a) - hexDistance(caster, b))
          .slice(0, 3);
        this.spawnEffect('ring', caster.x, caster.y, rHex * 2.2, '#38BDF8', 0.5);
        for (const a of nearAllies) {
          const shieldVal = this.applyShield(a, power);
          this.spawnText(a.x, a.y - 24, `ESCUDO ${shieldVal}`, '#BAE6FD');
        }
        break;
      }
      case 'radiant_lance': {
        // Xeno: first 2 activations summon Divine Drones at his flanks; each drone mirrors Xeno's laser on the same target
        if (caster.xenoDrones < 2) {
          caster.xenoDrones += 1;
          const newSide = caster.xenoDrones === 1 ? -1 : 1;
          const dxPos = caster.x + newSide * rHex * 0.85;
          const dyPos = caster.y - rHex * 0.22;
          this.spawnEffect('ring', dxPos, dyPos, rHex * 0.85, '#FEF08A', 0.48);
          this.spawnText(
            caster.x,
            caster.y - 30,
            `DRONE DIVINO (${caster.xenoDrones}/2)`,
            '#FEF08A',
            true
          );
        }

        // Main laser from Xeno
        this.spawnEffect(
          'beam',
          caster.x,
          caster.y,
          16,
          '#FBBF24',
          0.42,
          primaryTarget.x,
          primaryTarget.y
        );
        this.applyDamage(caster, primaryTarget, power, 'true', false);

        // Synchronized lasers from active Divine Drones on the exact same target
        for (let d = 0; d < caster.xenoDrones; d++) {
          const side = d === 0 ? -1 : 1;
          const droneX = caster.x + side * rHex * 0.85;
          const droneY = caster.y - rHex * 0.22;
          this.spawnEffect(
            'beam',
            droneX,
            droneY,
            11,
            '#FEF08A',
            0.42,
            primaryTarget.x,
            primaryTarget.y
          );
          if (primaryTarget.alive) {
            this.applyDamage(caster, primaryTarget, power, 'true', false);
          }
        }
        break;
      }
      case 'boreal_reflect': {
        // Guadan: generates massive 450/600/1100 shield with 30% general DR; explodes for 500/750/1000 magic dmg when broken; never refreshes while active
        if (caster.guadanShieldActive && caster.shield > 0) break;
        const shieldVal = this.applyShield(caster, power);
        if (shieldVal > 0) {
          caster.guadanShieldActive = true;
          const explosionBase = [500, 750, 1000][caster.star - 1] ?? 500;
          caster.guadanExplosionPower = Math.round(explosionBase * apScale);
        }
        this.spawnEffect('frost', caster.x, caster.y, rHex * 1.8, '#60A5FA', 0.5);
        this.spawnEffect('ring', caster.x, caster.y, rHex * 1.45, '#38BDF8', 0.5);
        this.spawnText(caster.x, caster.y - 28, `CARAPAÇA ${shieldVal} (-30% DANO)`, '#93C5FD', true);
        break;
      }
      case 'eclipse_execute': {
        const lowestEnemy = [...enemies].sort((a, b) => a.hp - b.hp)[0] ?? primaryTarget;
        const bonus = lowestEnemy.hp < lowestEnemy.maxHp * 0.45 ? 1.4 : 1.0;
        this.spawnEffect('slash', lowestEnemy.x, lowestEnemy.y, rHex * 1.4, '#C084FC', 0.45);
        this.applyDamage(caster, lowestEnemy, Math.round(power * bonus), 'physical', true);
        break;
      }
      case 'ethereal_pulse': {
        // Falanx: wide forward Divine Cone hitting all hexes ahead; damage scales up with distance!
        const aimAngle = Math.atan2(primaryTarget.y - caster.y, primaryTarget.x - caster.x);
        const coneHalfAngle = (44 * Math.PI) / 180;
        const coneLength = rHex * 9.5;
        const tipX = caster.x + Math.cos(aimAngle) * coneLength;
        const tipY = caster.y + Math.sin(aimAngle) * coneLength;

        this.spawnEffect('cone', caster.x, caster.y, coneLength, '#FBBF24', 0.58, tipX, tipY);

        const isInsideCone = (u: CombatUnit): boolean => {
          const dx = u.x - caster.x;
          const dy = u.y - caster.y;
          if (Math.hypot(dx, dy) < 1) return false;
          const ang = Math.atan2(dy, dx);
          const diff = Math.abs(Math.atan2(Math.sin(ang - aimAngle), Math.cos(ang - aimAngle)));
          return diff <= coneHalfAngle;
        };

        for (const a of allies) {
          if (a.uid === caster.uid || hexDistance(caster, a) <= 1 || isInsideCone(a)) {
            this.applyHeal(caster, a, Math.round(power * 0.65));
          }
        }

        for (const e of enemies) {
          if (e.uid === primaryTarget.uid || isInsideCone(e)) {
            const distHex = Math.max(1, hexDistance(caster, e));
            const distMult = 1 + (distHex - 1) * 0.28;
            this.applyDamage(caster, e, Math.round(power * distMult), 'magic', false);
            this.spawnEffect('ring', e.x, e.y, rHex * 0.95, '#FEF08A', 0.35);
          }
        }
        break;
      }
      case 'solar_meteor': {
        this.spawnEffect('meteor', primaryTarget.x, primaryTarget.y, rHex * 2.5, '#F97316', 0.65);
        for (const e of enemies) {
          if (hexDistance(primaryTarget, e) <= 1) {
            this.applyDamage(caster, e, power, 'magic', false);
            e.stunTimer = Math.max(e.stunTimer, 1.0);
          }
        }
        break;
      }
      case 'astral_rift': {
        this.spawnEffect('ring', primaryTarget.x, primaryTarget.y, rHex * 2.3, '#F59E0B', 0.55);
        for (const e of enemies) {
          if (hexDistance(primaryTarget, e) <= 1) {
            this.applyDamage(caster, e, power, 'magic', false);
          }
        }
        break;
      }
      case 'siege_barrage': {
        const targets = [...enemies]
          .sort((a, b) => hexDistance(caster, b) - hexDistance(caster, a))
          .slice(0, 3);
        for (const t of targets) {
          this.projectiles.push({
            id: nextId('spell'),
            fromX: caster.x,
            fromY: caster.y,
            x: caster.x,
            y: caster.y,
            targetUid: t.uid,
            targetX: t.x,
            targetY: t.y,
            speed: 390,
            color: '#F97316',
            radius: 9,
            isSpell: true,
            onHitDamage: power,
            damageType: 'physical',
            sourceUid: caster.uid,
            aoeRadius: rHex * 1.8,
          });
        }
        break;
      }
      case 'star_tempest': {
        const isAscended = caster.cost === 5 && caster.star === 3 && !caster.isNeutral;
        const picks = isAscended ? [...enemies] : [...enemies].slice(0, 5);
        for (const e of picks) {
          this.spawnEffect(
            'meteor',
            e.x,
            e.y,
            rHex * (isAscended ? 2.5 : 1.7),
            caster.accentColor,
            isAscended ? 0.85 : 0.65
          );
          this.applyDamage(caster, e, power, isAscended ? 'true' : 'magic', false);
        }
        break;
      }
      case 'iron_throne': {
        this.spawnEffect('ring', caster.x, caster.y, rHex * 2.6, '#F97316', 0.6);
        let totalDrained = 0;
        for (const e of enemies) {
          if (hexDistance(caster, e) <= 2) {
            const dealt = this.applyDamage(caster, e, power, 'magic', false);
            totalDrained += dealt;
          }
        }
        this.applyShield(caster, Math.round(power * 0.85 + totalDrained * 0.25));
        this.applyHeal(caster, caster, Math.round(totalDrained * 0.35));
        break;
      }
      case 'charmagon_aegis': {
        // Charmagon: 300/650/1050 self shield + 150/300/450 shield to 1 nearby ally
        const selfShield = this.applyShield(caster, power);
        const allyShieldBase = [150, 300, 450][caster.star - 1] ?? 150;
        const sharedShieldRaw = Math.round(allyShieldBase * apScale);
        this.spawnEffect('ring', caster.x, caster.y, rHex * 1.45, '#38BDF8', 0.5);
        this.spawnText(caster.x, caster.y - 26, `ESCUDO ${selfShield}`, '#7DD3FC', true);

        const nearestAlly = allies
          .filter((a) => a.uid !== caster.uid)
          .sort((a, b) => hexDistance(caster, a) - hexDistance(caster, b))[0];

        if (nearestAlly) {
          const shieldVal = this.applyShield(nearestAlly, sharedShieldRaw);
          this.spawnEffect('beam', caster.x, caster.y, 10, '#38BDF8', 0.38, nearestAlly.x, nearestAlly.y);
          this.spawnEffect('ring', nearestAlly.x, nearestAlly.y, rHex * 1.1, '#7DD3FC', 0.4);
          this.spawnText(nearestAlly.x, nearestAlly.y - 24, `ESCUDO ${shieldVal}`, '#7DD3FC');
        }
        break;
      }
      case 'titano_strike': {
        // Titano: guaranteed crit dealing 130/260/470 + 40% enemy max HP; heals 80% of dmg dealt; stuns 1.5s
        this.spawnEffect('slash', primaryTarget.x, primaryTarget.y, rHex * 1.45, '#0EA5E9', 0.45);
        const totalRaw = Math.round(power + primaryTarget.maxHp * 0.4);
        const dealt = this.applyDamage(caster, primaryTarget, totalRaw, 'physical', true);
        if (dealt > 0 && caster.alive) {
          this.applyHeal(caster, caster, Math.round(dealt * 0.8));
        }
        if (this.isTargetable(primaryTarget)) {
          primaryTarget.stunTimer = Math.max(primaryTarget.stunTimer, 1.5);
          this.spawnText(primaryTarget.x, primaryTarget.y - 34, 'ATORDOADO 1,5s!', '#38BDF8');
        }
        break;
      }
      case 'farren_ocean_laser': {
        // Farren: 6s escalating oceanic laser on 1/2/3 simultaneous enemies by star level, +50% dmg/s, heals 80%
        const targetCount = caster.star;
        const otherEnemies = enemies
          .filter((e) => e.uid !== primaryTarget.uid)
          .sort((a, b) => hexDistance(caster, a) - hexDistance(caster, b));
        const selectedTargets = [primaryTarget, ...otherEnemies].slice(0, targetCount);

        caster.farrenLaserTimer = 6.0;
        caster.farrenLaserElapsed = 0;
        caster.farrenLaserTickTimer = 0.05;
        caster.farrenLaserTargetUids = selectedTargets.map((e) => e.uid);
        caster.farrenLaserTargetUid = caster.farrenLaserTargetUids[0] ?? null;
        caster.farrenLaserTickDamage = Math.max(10, Math.round(power / 12));
        this.spawnEffect('ring', caster.x, caster.y, rHex * 1.35, '#06B6D4', 0.45);
        this.spawnText(
          caster.x,
          caster.y - 28,
          targetCount > 1 ? `LASER OCEÂNICO ×${targetCount}!` : 'LASER OCEÂNICO!',
          '#67E8F9',
          true
        );
        break;
      }
      case 'fanael_arrow_rain': {
        // Fanael: double volley of 2 magic arrows (350/550/1750 each) + 1 healing arrow (250/400/1200) + flat +35% AS per cast
        const dx = primaryTarget.x - caster.x;
        const dy = primaryTarget.y - caster.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const perpX = -dy / len;
        const perpY = dx / len;

        for (let idx = 0; idx < 2; idx++) {
          const offset = idx === 0 ? -9 : 9;
          this.projectiles.push({
            id: nextId('spell'),
            fromX: caster.x + perpX * offset,
            fromY: caster.y + perpY * offset,
            x: caster.x + perpX * offset,
            y: caster.y + perpY * offset,
            targetUid: primaryTarget.uid,
            targetX: primaryTarget.x,
            targetY: primaryTarget.y,
            speed: idx === 0 ? 540 : 480,
            color: idx === 0 ? '#38BDF8' : '#A855F7',
            radius: 7.5,
            isSpell: true,
            onHitDamage: power,
            damageType: 'magic',
            sourceUid: caster.uid,
          });
        }

        const healBase = [250, 400, 1200][caster.star - 1] ?? 250;
        const healAmount = Math.round(healBase * apScale);
        const woundedAlly = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (woundedAlly) {
          this.applyHeal(caster, woundedAlly, healAmount);
          if (woundedAlly.uid !== caster.uid) {
            this.spawnEffect('beam', caster.x, caster.y, 7, '#34D399', 0.38, woundedAlly.x, woundedAlly.y);
          }
          this.spawnEffect('heal', woundedAlly.x, woundedAlly.y, rHex * 1.1, '#34D399', 0.45);
        }

        // Flat +35% Attack Speed per cast (does NOT scale with AP)
        caster.attackSpeed = Math.min(4.5, caster.attackSpeed + caster.baseAttackSpeed * 0.35);
        this.spawnEffect('ring', caster.x, caster.y, rHex * 1.15, '#67E8F9', 0.4);
        this.spawnText(caster.x, caster.y - 28, 'RAJADA DUPLA · +35% VEL. ATK!', '#67E8F9', true);
        break;
      }
      case 'gohr_water_orb': {
        // Gohr: giant water orb at arena center, explodes after 3s dealing 500/850/10000 magic dmg to all enemies and heals Gohr for 30% of dmg dealt to each enemy
        const topMid = hexToPixel(3, 3, this.layout);
        const botMid = hexToPixel(3, 4, this.layout);
        const centerX = (topMid.x + botMid.x) / 2;
        const centerY = (topMid.y + botMid.y) / 2;
        const isAscended = caster.cost === 5 && caster.star === 3;

        this.delayedOrbs.push({
          id: nextId('orb'),
          ownerUid: caster.uid,
          ownerTeam: caster.team,
          x: centerX,
          y: centerY,
          elapsed: 0,
          duration: 3.0,
          power,
          isAscended,
          healPct: 0.3,
        });

        this.spawnEffect('beam', caster.x, caster.y, 14, '#0EA5E9', 0.45, centerX, centerY);
        this.spawnEffect('ring', centerX, centerY, rHex * 1.8, '#38BDF8', 0.5);
        this.spawnText(
          centerX,
          centerY - 30,
          isAscended ? 'ORBE ABISSAL ★★★ (3s)!' : 'ORBE DE ÁGUA (3s)!',
          '#7DD3FC',
          true
        );
        break;
      }
      case 'barelio_drain': {
        primaryTarget.stunTimer = Math.max(primaryTarget.stunTimer, 2.5);
        caster.barelioDrainTimer = 2.5;
        caster.barelioDrainTickTimer = 0.05;
        caster.barelioDrainTargetUid = primaryTarget.uid;
        caster.barelioDrainTickDamage = Math.max(20, Math.round(power / 5));
        this.spawnEffect('ring', primaryTarget.x, primaryTarget.y, rHex * 1.4, '#C084FC', 0.55);
        this.spawnText(primaryTarget.x, primaryTarget.y - 32, 'PRESO!', '#E879F9', true);
        this.spawnText(caster.x, caster.y - 28, 'DRENAR VITALIDADE!', '#D8B4FE', true);
        break;
      }
      case 'kaliel_blessing': {
        const totalHeal = caster.star === 3 ? Math.max(10000, Math.round(power)) : Math.round(power);
        const perTickHeal = Math.max(10, Math.round(totalHeal / 6));
        const dmgBoost = caster.star === 3 ? 1.0 : caster.star === 2 ? 0.2 : 0.15;
        const aliveAllies = this.units.filter((u) => u.alive && u.team === caster.team);

        for (const ally of aliveAllies) {
          ally.kalielHoTTimer = 3.0;
          ally.kalielHoTTickTimer = 0.05;
          ally.kalielHoTPerTick = Math.max(ally.kalielHoTPerTick, perTickHeal);
          ally.kalielDmgBuffTimer = 5.0;
          ally.kalielDmgBuffAmount = Math.max(ally.kalielDmgBuffAmount, dmgBoost);
          this.spawnEffect('heal', ally.x, ally.y, rHex * 1.35, '#FDE047', 0.55);
        }

        this.spawnEffect('ring', caster.x, caster.y, rHex * 2.8, '#FDE047', 0.65);
        this.spawnText(
          caster.x,
          caster.y - 34,
          caster.star === 3
            ? 'ASCENSÃO SUPREMA! +100% DANO'
            : `HINO DIVINO! +${Math.round(dmgBoost * 100)}% DANO`,
          '#FEF08A',
          true
        );
        break;
      }
    }
  }

  private isOnEnemyFire(unit: CombatUnit): boolean {
    if (unit.shadowStealthTimer > 0) return false;
    return this.burningTiles.some(
      (bt) => bt.ownerTeam !== unit.team && bt.col === unit.col && bt.row === unit.row
    );
  }

  private applyShield(target: CombatUnit, rawAmount: number, allowStack = false): number {
    if (!target.alive) return 0;
    const mult = this.isOnEnemyFire(target) ? 0.4 : 1.0;
    const actual = Math.max(0, Math.round(rawAmount * mult));
    if (actual <= 0) return 0;

    const prevShield = target.shield;
    let returned = 0;

    if (allowStack || target.canStackShield) {
      target.shield += actual;
      returned = actual;
    } else {
      // Shields do not stack by default: refresh to the new shield value without summing
      target.shield = Math.max(target.shield, actual);
      returned = target.shield;
    }

    // Tomo Sobrevivente: converts 20% of newly gained shield into Max HP
    const gained = target.shield - prevShield;
    if (gained > 0 && target.shieldToMaxHpPct > 0) {
      const bonusHp = Math.round(gained * target.shieldToMaxHpPct);
      if (bonusHp > 0) {
        target.maxHp += bonusHp;
        target.hp += bonusHp;
      }
    }

    return returned;
  }

  private applyHeal(healer: CombatUnit, target: CombatUnit, amount: number): void {
    if (!target.alive) return;
    const fireMult = this.isOnEnemyFire(target) ? 0.4 : 1.0;
    const healCutMult = target.healCutTimer > 0 ? Math.max(0.1, 1 - target.healCutAmount) : 1.0;
    const ampMult =
      healer.uid === target.uid ? target.healAmp : healer.healAmp * target.healAmp;
    const actual = Math.min(
      target.maxHp - target.hp,
      Math.max(0, Math.round(amount * fireMult * healCutMult * ampMult))
    );
    if (actual <= 0) return;
    target.hp += actual;
    healer.healingDone += actual;
    this.spawnText(target.x, target.y - 22, `+${actual}`, '#34D399');
  }

  private killUnit(target: CombatUnit, killerUid?: string): void {
    target.hp = 0;
    target.alive = false;
    target.guadanShieldActive = false;
    target.guadanExplosionPower = 0;
    target.farrenLaserTimer = 0;
    target.farrenLaserElapsed = 0;
    target.farrenLaserTargetUid = null;
    target.farrenLaserTargetUids = [];

    // Kamui passive: the first time Kamui or an ally dies, revive once with full HP, +100% AS for 5s, and Divine Drain Aura
    if (!target.kamuiRevivedOnce) {
      const saviorKamui = this.units.find(
        (u) =>
          u.team === target.team &&
          u.champId === 'kamui' &&
          !u.kamuiReviveUsed &&
          (u.alive || u.uid === target.uid)
      );
      if (saviorKamui) {
        saviorKamui.kamuiReviveUsed = true;
        target.kamuiRevivedOnce = true;
        target.kamuiRevivePending = true;
        target.kamuiAuraPower = Math.round(
          (saviorKamui.star === 3 ? 115 : saviorKamui.star === 2 ? 75 : 50) *
            (saviorKamui.ap / 100)
        );
        target.revivingTimer = 0.85;
        this.spawnEffect('ring', target.x, target.y, this.layout.hexRadius * 1.65, '#FEF08A', 0.85);
        this.spawnText(target.x, target.y - 28, 'BÊNÇÃO DE KAMUI!', '#FEF08A', true);
        return;
      }
    }

    if (target.reviveAvailable) {
      target.reviveAvailable = false;
      target.revivingTimer = 1.4;
      this.spawnEffect('ring', target.x, target.y, this.layout.hexRadius * 1.5, '#22C55E', 1.4);
      this.spawnText(target.x, target.y - 28, 'JOIA DA VIDA!', '#4ADE80', true);
    } else {
      this.spawnEffect('ring', target.x, target.y, this.layout.hexRadius * 1.1, '#F43F5E', 0.35);

      // Feras passive (2/4 pieces): generate +1g / +3g whenever an enemy is eliminated in combat
      if (target.team === 'enemy') {
        const feraGold = getFeraGoldPerKill(getTraitLevel(this.playerTraits, 'fera'));
        if (feraGold > 0) {
          this.playerCombatGold += feraGold;
          this.spawnEffect('ring', target.x, target.y, this.layout.hexRadius * 1.15, '#FBBF24', 0.45);
          this.spawnText(target.x, target.y - 42, `+${feraGold}g ✦`, '#FDE047', true);
        }
      }

      // Mavie passive: on kill or assist (participation), gains +40% Lifesteal and infinitely scaling bonus damage
      for (const u of this.units) {
        if (!u.alive || u.team === target.team || u.champId !== 'mavie') continue;
        const participated = u.uid === killerUid || target.damagedByUids.includes(u.uid);
        if (!participated) continue;

        u.mavieTakedowns += 1;
        if (u.mavieTakedowns === 1) {
          u.lifesteal += 0.4;
        }
        const adGain = u.star === 3 ? 45 : u.star === 2 ? 28 : 18;
        u.ad += adGain;
        u.ap += 20;
        u.bonusDamageMult += 0.15;

        this.spawnEffect('ring', u.x, u.y, this.layout.hexRadius * 1.5, '#FACC15', 0.55);
        this.spawnText(
          u.x,
          u.y - 32,
          u.mavieTakedowns === 1
            ? '+40% ROUBO · +DANO!'
            : `ABATE ×${u.mavieTakedowns} +DANO!`,
          '#FDE047',
          true
        );
      }
    }
  }

  private applyDamage(
    attacker: CombatUnit,
    target: CombatUnit,
    rawAmount: number,
    damageType: 'physical' | 'magic' | 'true',
    forceCrit: boolean,
    damageSource: 'basic' | 'spell' = 'spell'
  ): number {
    if (!target.alive || target.shadowStealthTimer > 0) return 0;

    if (attacker.team !== target.team && !target.damagedByUids.includes(attacker.uid)) {
      target.damagedByUids.push(attacker.uid);
    }

    // Critical strike: only from items or unit ability effects; doubles both physical & magic damage (+ bonus crit damage)
    const effectiveCrit =
      forceCrit ||
      ((damageType === 'physical' || damageType === 'magic') &&
        attacker.critChance > 0 &&
        Math.random() < Math.min(1, attacker.critChance));

    const kalielBuff = attacker.kalielDmgBuffTimer > 0 ? attacker.kalielDmgBuffAmount : 0;
    let amount = rawAmount * (attacker.bonusDamageMult + kalielBuff);
    if (effectiveCrit) {
      amount *= attacker.critMult;
    }

    // Mitigation
    if (damageType === 'physical') {
      amount = amount * (100 / (100 + Math.max(0, target.armor)));
    } else if (damageType === 'magic') {
      amount = amount * (100 / (100 + Math.max(0, target.mr)));
      // Elmo de Herox: -40% magic damage received
      if (target.magicDamageReduction > 0) {
        amount *= 1 - target.magicDamageReduction;
      }
    }

    // Selo dos Deuses / Joia da Vida: general damage reduction
    if (target.damageReduction > 0) {
      amount *= 1 - target.damageReduction;
    }

    // Guadan Carapaça Abissal: -30% general damage reduction while shield is active
    if (target.guadanShieldActive && target.shield > 0) {
      amount *= 0.7;
    }

    const finalDmg = Math.max(1, Math.round(amount));
    attacker.damageDealt += finalDmg;
    target.damageTaken += finalDmg;
    target.hitFlash = 1;

    // Ceifador: reduce healing received by attacked enemy by 50%
    if (attacker.grievousWounds > 0 && attacker.team !== target.team) {
      target.healCutTimer = Math.max(target.healCutTimer, 5.0);
      target.healCutAmount = Math.max(target.healCutAmount, attacker.grievousWounds);
    }

    // Mana gained from taking damage (blocked while Guadan's shield is active)
    if (!this.isManaLocked(target)) {
      target.mana = Math.min(target.maxMana, target.mana + 6);
    }

    // Abissal reflect (spell passive)
    if (attacker.uid !== target.uid && attacker.alive && target.reflectTimer > 0 && damageType === 'physical') {
      const refFinal = Math.round(35 * (100 / (100 + Math.max(0, attacker.mr))));
      attacker.hp = Math.max(1, attacker.hp - refFinal);
      target.damageDealt += refFinal;
    }

    // Absorb with Magic Shield first (Coração Místico — magic damage only), then regular Shield
    let remainingDmg = finalDmg;
    if (damageType === 'magic' && target.magicShield > 0) {
      const absorbedMagic = Math.min(target.magicShield, remainingDmg);
      target.magicShield -= absorbedMagic;
      remainingDmg -= absorbedMagic;
    }
    const hadGuadanShield = target.guadanShieldActive && target.shield > 0;
    if (remainingDmg > 0 && target.shield > 0) {
      const absorbed = Math.min(target.shield, remainingDmg);
      target.shield -= absorbed;
      remainingDmg -= absorbed;
    }
    if (hadGuadanShield && target.shield <= 0) {
      this.triggerGuadanShieldExplosion(target);
    }
    target.hp = Math.max(0, target.hp - remainingDmg);

    // Vampirismo (all damage), Roubo de Vida (basic attacks only), Spell Vamp (abilities only)
    const effectiveVamp =
      attacker.omnivamp + (damageSource === 'basic' ? attacker.lifesteal : attacker.spellVamp);
    if (effectiveVamp > 0 && attacker.alive) {
      const fireMult = this.isOnEnemyFire(attacker) ? 0.4 : 1.0;
      const healCutMult =
        attacker.healCutTimer > 0 ? Math.max(0.1, 1 - attacker.healCutAmount) : 1.0;
      const healMult = fireMult * healCutMult * attacker.healAmp;
      const heal = Math.round(finalDmg * effectiveVamp * healMult);
      if (heal >= 1) {
        const actualHeal = Math.min(attacker.maxHp - attacker.hp, heal);
        if (actualHeal > 0) {
          attacker.hp += actualHeal;
          attacker.healingDone += actualHeal;
          if (actualHeal >= 14) {
            this.spawnText(attacker.x, attacker.y - 22, `+${actualHeal}`, '#34D399');
          }
        }
      }
    }

    // Floating combat text
    const color =
      damageType === 'true'
        ? '#F8FAFC'
        : effectiveCrit
          ? damageType === 'magic'
            ? '#E879F9'
            : '#FBBF24'
          : damageType === 'magic'
            ? '#A5B4FC'
            : '#FCA5A5';
    this.spawnText(
      target.x + (Math.random() - 0.5) * 14,
      target.y - 20,
      effectiveCrit ? `${finalDmg}!` : `${finalDmg}`,
      color,
      effectiveCrit
    );

    // Sombrio Stealth passive: when a Sombrio unit drops to <= 50% HP (with Sombrio class active),
    // it hides and becomes intangible (untargetable & immune to all damage) for 6 seconds
    if (
      target.hp > 0 &&
      target.traits.includes('sombrio') &&
      !target.shadowStealthUsed &&
      target.hp / target.maxHp <= 0.5
    ) {
      const targetTraits = target.team === 'player' ? this.playerTraits : this.enemyTraits;
      if (getTraitLevel(targetTraits, 'sombrio') >= 2) {
        target.shadowStealthUsed = true;
        target.shadowStealthTimer = 6.0;
        target.stunTimer = 0;
        target.slowTimer = 0;
        for (const other of this.units) {
          if (other.targetUid === target.uid) other.targetUid = null;
          if (other.farrenLaserTargetUid === target.uid) other.farrenLaserTargetUid = null;
          if (other.farrenLaserTargetUids.includes(target.uid)) {
            other.farrenLaserTargetUids = other.farrenLaserTargetUids.filter((id) => id !== target.uid);
          }
          if (other.barelioDrainTargetUid === target.uid) {
            other.barelioDrainTimer = 0;
            other.barelioDrainTargetUid = null;
          }
        }
        this.spawnEffect('ring', target.x, target.y, this.layout.hexRadius * 1.45, '#A855F7', 0.65);
        this.spawnText(target.x, target.y - 34, 'INTANGÍVEL (6s)!', '#D8B4FE', true);
        return finalDmg;
      }
    }

    // Sombrio Execution check (<= 15% HP at 2 pieces, <= 35% HP at 4 pieces)
    if (target.hp > 0 && attacker.traits.includes('sombrio')) {
      const attackerTraits = attacker.team === 'player' ? this.playerTraits : this.enemyTraits;
      const sombrioTier = getTraitLevel(attackerTraits, 'sombrio');
      const threshold = getShadowExecuteThreshold(sombrioTier);
      if (threshold > 0 && target.hp / target.maxHp <= threshold) {
        const execDmg = target.hp;
        attacker.damageDealt += execDmg;
        target.shield = 0;
        target.magicShield = 0;
        this.spawnEffect('slash', target.x, target.y, this.layout.hexRadius * 1.45, '#A855F7', 0.5);
        this.spawnText(target.x, target.y - 34, 'EXECUTADO!', '#E879F9', true);
        this.killUnit(target, attacker.uid);
        return finalDmg + execDmg;
      }
    }

    // Standard death check
    if (target.hp <= 0) {
      this.killUnit(target, attacker.uid);
    }

    return finalDmg;
  }

  private updateFireTornado(team: 'player' | 'enemy', dt: number): void {
    const traits = team === 'player' ? this.playerTraits : this.enemyTraits;
    if (getTraitLevel(traits, 'fogo') < 5) return;

    let ticksLeft =
      team === 'player' ? this.playerFireTornadoTicksLeft : this.enemyFireTornadoTicksLeft;
    let nextTime =
      team === 'player' ? this.playerFireTornadoNextTime : this.enemyFireTornadoNextTime;
    let count =
      team === 'player' ? this.playerFireTornadoCount : this.enemyFireTornadoCount;

    // 1st activation at 10s; reappears every 5s after each tornado completes,
    // scaling damage by +50% on every new activation (1500 -> 2250 -> 3375 -> ...)
    if (ticksLeft <= 0 && this.elapsed >= nextTime) {
      const allies = this.units.filter((u) => u.alive && u.team === team);
      const enemies = this.units.filter((u) => u.alive && u.team !== team);
      if (allies.length === 0 || enemies.length === 0) return;

      count += 1;
      ticksLeft = 10;
      const startTickTimer = 0.01;

      if (team === 'player') {
        this.playerFireTornadoCount = count;
        this.playerFireTornadoTicksLeft = ticksLeft;
        this.playerFireTornadoTickTimer = startTickTimer;
      } else {
        this.enemyFireTornadoCount = count;
        this.enemyFireTornadoTicksLeft = ticksLeft;
        this.enemyFireTornadoTickTimer = startTickTimer;
      }

      const targetCenterY = team === 'player' ? this.layout.height * 0.34 : this.layout.height * 0.66;
      this.spawnEffect(
        'fire_tornado',
        this.layout.width / 2,
        targetCenterY,
        Math.min(this.layout.width, this.layout.height) * 0.44,
        '#F97316',
        5.0
      );
      const scaleMult = Math.pow(1.5, count - 1);
      const totalDmgLabel = Math.round(1500 * scaleMult);
      this.spawnText(
        this.layout.width / 2,
        targetCenterY - 26,
        count === 1
          ? 'TORNADO DE CHAMAS!'
          : `TORNADO #${count} (${totalDmgLabel} DANO)!`,
        '#FDBA74',
        true
      );
      soundEngine.playSpell();

      // Incinerate the tiles under all alive enemies for 5 seconds
      const fireSource =
        allies.find((a) => a.traits.includes('fogo')) ?? allies[0];
      const scaledTileDps = Math.round(95 * scaleMult);
      for (const enemy of enemies) {
        const existing = this.burningTiles.find(
          (bt) => bt.col === enemy.col && bt.row === enemy.row && bt.ownerTeam === team
        );
        if (existing) {
          existing.dps = Math.max(existing.dps, scaledTileDps);
          if (existing.remainingDuration !== undefined) {
            existing.remainingDuration = Math.max(existing.remainingDuration, 5.0);
          }
        } else {
          this.burningTiles.push({
            col: enemy.col,
            row: enemy.row,
            ownerTeam: team,
            dps: scaledTileDps,
            tickTimer: 0.25,
            remainingDuration: 5.0,
            sourceUid: fireSource.uid,
          });
        }
      }
    }

    if (ticksLeft <= 0) return;

    let tickTimer =
      (team === 'player' ? this.playerFireTornadoTickTimer : this.enemyFireTornadoTickTimer) - dt;
    let remainingTicks = ticksLeft;
    const damageScale = Math.pow(1.5, Math.max(0, count - 1));
    const perTickDamage = Math.round(150 * damageScale);

    while (tickTimer <= 0 && remainingTicks > 0) {
      tickTimer += 0.5;
      remainingTicks -= 1;

      const targetableEnemies = this.units.filter(
        (u) => this.isTargetable(u) && u.team !== team
      );
      if (targetableEnemies.length === 0) continue;

      const creditUnit =
        this.units.find((u) => u.alive && u.team === team && u.traits.includes('fogo')) ??
        this.units.find((u) => u.team === team && u.traits.includes('fogo')) ??
        this.units.find((u) => u.team === team);

      // 10 ticks over 5 seconds: 1500 total on 1st cast, +50% every subsequent cast
      for (const enemy of targetableEnemies) {
        if (creditUnit) {
          this.applyDamage(creditUnit, enemy, perTickDamage, 'magic', false);
        }
        this.spawnEffect('ring', enemy.x, enemy.y, this.layout.hexRadius * 1.15, '#F97316', 0.35);
      }
    }

    // Once the 5s tornado completes its 10 ticks, schedule the next reappearance 5s later
    if (remainingTicks <= 0) {
      nextTime = this.elapsed + 5.0;
    }

    if (team === 'player') {
      this.playerFireTornadoTicksLeft = remainingTicks;
      this.playerFireTornadoTickTimer = tickTimer;
      this.playerFireTornadoNextTime = nextTime;
    } else {
      this.enemyFireTornadoTicksLeft = remainingTicks;
      this.enemyFireTornadoTickTimer = tickTimer;
      this.enemyFireTornadoNextTime = nextTime;
    }
  }

  private triggerGuadanShieldExplosion(u: CombatUnit): void {
    u.guadanShieldActive = false;
    const explosionPower = u.guadanExplosionPower;
    u.guadanExplosionPower = 0;
    if (explosionPower <= 0) return;

    const rHex = this.layout.hexRadius;
    this.spawnEffect('meteor', u.x, u.y, rHex * 2.4, '#38BDF8', 0.55);
    this.spawnEffect('ring', u.x, u.y, rHex * 2.8, '#60A5FA', 0.48);
    this.spawnText(u.x, u.y - 30, 'EXPLOSÃO ABISSAL!', '#93C5FD', true);
    soundEngine.playSpell();

    const nearbyEnemies = this.units.filter(
      (e) => this.isTargetable(e) && e.team !== u.team && hexDistance(u, e) <= 2
    );
    for (const enemy of nearbyEnemies) {
      this.applyDamage(u, enemy, explosionPower, 'magic', false);
    }
  }

  private triggerWaterTsunami(team: 'player' | 'enemy'): void {
    const allies = this.units.filter((u) => u.alive && u.team === team);
    const enemies = this.units.filter((u) => this.isTargetable(u) && u.team !== team);
    const anyEnemiesAlive = this.units.some((u) => u.alive && u.team !== team);
    if (allies.length === 0 || !anyEnemiesAlive) return;

    if (team === 'player') {
      this.playerTsunamiCount += 1;
    } else {
      this.enemyTsunamiCount += 1;
    }
    const count = team === 'player' ? this.playerTsunamiCount : this.enemyTsunamiCount;
    const tsunamiDmg = 1500 + (count - 1) * 500;
    const tsunamiHeal = 750 + (count - 1) * 500;

    const waterAllies = allies
      .filter((a) => a.traits.includes('agua'))
      .sort((a, b) => b.cost - a.cost || b.star - a.star);
    const source = waterAllies[0] ?? allies[0];

    const startY = team === 'player' ? this.layout.height : 0;
    const endY = team === 'player' ? 0 : this.layout.height;
    this.spawnEffect(
      'tsunami',
      this.layout.width / 2,
      startY,
      this.layout.width,
      '#0EA5E9',
      0.95,
      this.layout.width / 2,
      endY
    );
    this.spawnText(
      this.layout.width / 2,
      this.layout.height / 2 - 18,
      count > 1 ? `TSUNAMI #${count} (${tsunamiDmg} DANO / ${tsunamiHeal} CURA)!` : 'TSUNAMI!',
      '#7DD3FC',
      true
    );
    soundEngine.playSpell();

    for (const enemy of enemies) {
      this.applyDamage(source, enemy, tsunamiDmg, 'magic', false);
      if (this.isTargetable(enemy)) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.5);
      }
      this.spawnEffect('frost', enemy.x, enemy.y, this.layout.hexRadius * 1.2, '#38BDF8', 0.45);
    }

    for (const ally of allies) {
      this.applyHeal(source, ally, tsunamiHeal);
      this.spawnEffect('heal', ally.x, ally.y, this.layout.hexRadius * 1.15, '#34D399', 0.45);
    }
  }

  private spawnEffect(
    kind: SpellEffect['kind'],
    x: number,
    y: number,
    radius: number,
    color: string,
    duration: number,
    toX?: number,
    toY?: number
  ): void {
    this.effects.push({
      id: nextId('fx'),
      kind,
      x,
      y,
      toX,
      toY,
      radius,
      color,
      age: 0,
      duration,
    });
  }

  private spawnText(x: number, y: number, text: string, color: string, large = false): void {
    this.floatingTexts.push({
      id: nextId('ft'),
      x,
      y,
      text,
      color,
      age: 0,
      duration: 0.78,
      large,
    });
  }

  public getSnapshot(): CombatStateSnapshot {
    const playerSurvivors = this.units.filter(
      (u) => u.team === 'player' && (u.alive || u.revivingTimer > 0)
    ).length;
    const enemySurvivors = this.units.filter(
      (u) => u.team === 'enemy' && (u.alive || u.revivingTimer > 0)
    ).length;

    return {
      units: this.units,
      projectiles: this.projectiles,
      effects: this.effects,
      floatingTexts: this.floatingTexts,
      burningTiles: this.burningTiles,
      waterSpots: this.waterSpots,
      delayedOrbs: this.delayedOrbs,
      elapsed: this.elapsed,
      finished: this.finished,
      winner: this.winner,
      playerSurvivors,
      enemySurvivors,
      playerCombatGold: this.playerCombatGold,
    };
  }
}
