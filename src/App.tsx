import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Eye,
  FastForward,
  Flag,
  Heart,
  Home,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Flame,
} from 'lucide-react';
import {
  computeActiveTraits,
  createInitialLobby,
  evolveRivalsForRound,
  generatePvEWave,
  pickNextOpponent,
  rollShopChampions,
  simulateOffscreenRivalBattles,
} from './game/aiLobby';
import { soundEngine } from './game/audio';
import { CombatEngine } from './game/combatEngine';
import {
  BASE_ITEMS,
  CHAMPION_MAP,
  CHAMPIONS,
  computePlayerDefeatDamage,
  findCraftResult,
  getBenchFullUpgradeSlots,
  getRandomCompletedItem,
  getSellValue,
  getStageLabel,
  ITEMS,
  MAX_PLAYER_LEVEL,
  XP_TO_LEVEL,
} from './game/data';
import { BOARD_COLS, computeHexLayout, HexLayout } from './game/hex';
import {
  ClientNavScreen,
  CombatStateSnapshot,
  Difficulty,
  GameScreen,
  HexCoord,
  ItemId,
  MatchRecord,
  RivalPlayer,
  RivalUnitBlueprint,
  RoundPhase,
  ShopSlot,
  UnitInstance,
  WaterSpot,
} from './game/types';
import {
  generateWaterSpotPool,
  getActiveWaterSpots,
  isCoordOnWaterSpot,
} from './game/unitStats';
import { AuthGateScreen } from './components/AuthGateScreen';
import { ClientTopBar } from './components/ClientTopBar';
import { GalleryScreen } from './components/GalleryScreen';
import { HexArenaCanvas } from './components/HexArenaCanvas';
import { HistoryScreen } from './components/HistoryScreen';
import { HowToPlayScreen } from './components/HowToPlayScreen';
import { ActiveItemAction, ItemDragGhost, ItemTray } from './components/ItemTray';
import { MatchEndModal } from './components/MatchEndModal';
import { OnlinePvpHub } from './components/OnlinePvpHub';
import { OnlinePvpMatch } from './components/OnlinePvpMatch';
import { ProfileScreen } from './components/ProfileScreen';
import { RightPanel } from './components/RightPanel';
import { SandboxArena } from './components/SandboxArena';
import { ShopDock } from './components/ShopDock';
import { StageRoundRuler } from './components/StageRoundRuler';
import { SynergyPanel } from './components/SynergyPanel';
import { TitleScreen } from './components/TitleScreen';
import {
  HoveredUnitSummaryTarget,
  UnitHoverSummaryCard,
} from './components/UnitHoverSummaryCard';
import { UnitInspector } from './components/UnitInspector';
import { useAuth } from './firebase/AuthContext';
import { recordOnlineMatchResult } from './firebase/profileService';
import { computePlacementPointsDelta } from './game/ranking';

const HISTORY_STORAGE_KEY = 'runa_tatica_history_v1';
const PREP_SECONDS = 30;

let uidCounter = 1;
function makeUid(): string {
  uidCounter += 1;
  return `u_${uidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

function loadMatchHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMatchHistory(records: MatchRecord[]): void {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

function makeShopSlots(
  level: number,
  divineOnly = false,
  excludedChampIds: ReadonlySet<string> = new Set(),
  unlockedSpecialChamps: ReadonlySet<string> = new Set()
): ShopSlot[] {
  return rollShopChampions(level, 5, divineOnly, excludedChampIds, unlockedSpecialChamps).map(
    (champId, idx) => ({
      slotIndex: idx,
      champId,
      purchased: false,
    })
  );
}

function addItemToList(
  currentItems: ItemId[],
  newItem: ItemId
): { items: ItemId[]; crafted: ItemId | null; overflow: ItemId[] } {
  const list = [...currentItems];
  const newDef = ITEMS[newItem];

  if (newDef?.isComponent) {
    const compIdx = list.findIndex((id) => ITEMS[id]?.isComponent);
    if (compIdx !== -1) {
      const crafted = findCraftResult(list[compIdx], newItem);
      if (crafted) {
        list.splice(compIdx, 1, crafted);
        return { items: list, crafted, overflow: [] };
      }
    }
  }

  if (list.length < 3) {
    list.push(newItem);
    return { items: list, crafted: null, overflow: [] };
  }

  return { items: list, crafted: null, overflow: [newItem] };
}

function resolveAutoMerges(
  units: UnitInstance[],
  inventory: ItemId[]
): {
  units: UnitInstance[];
  inventory: ItemId[];
  merges: Array<{ champId: string; star: 2 | 3; col?: number; row?: number }>;
} {
  let nextUnits = [...units];
  const nextInv = [...inventory];
  const merges: Array<{ champId: string; star: 2 | 3; col?: number; row?: number }> = [];

  let mergedAny = true;
  while (mergedAny) {
    mergedAny = false;
    const groups = new Map<string, UnitInstance[]>();
    for (const u of nextUnits) {
      if (u.star >= 3) continue;
      const key = `${u.champId}_${u.star}`;
      const arr = groups.get(key) ?? [];
      arr.push(u);
      groups.set(key, arr);
    }

    for (const group of groups.values()) {
      if (group.length >= 3) {
        // Prefer keeping a unit already on the board, then lowest real bench slot
        const sorted = [...group].sort((a, b) => {
          if (a.location !== b.location) return a.location === 'board' ? -1 : 1;
          if (a.items.length !== b.items.length) return b.items.length - a.items.length;
          return (a.benchIndex ?? 0) - (b.benchIndex ?? 0);
        });
        const [primary, second, third] = sorted;
        const removeIds = new Set([second.uid, third.uid]);

        // Merge items cleanly
        let combinedItems = [...primary.items];
        for (const extra of [...second.items, ...third.items]) {
          const res = addItemToList(combinedItems, extra);
          combinedItems = res.items;
          nextInv.push(...res.overflow);
        }

        const newStar = (primary.star + 1) as 2 | 3;
        nextUnits = nextUnits
          .filter((u) => !removeIds.has(u.uid))
          .map((u) =>
            u.uid === primary.uid
              ? { ...u, star: newStar, items: combinedItems }
              : u
          );

        merges.push({
          champId: primary.champId,
          star: newStar,
          col: primary.location === 'board' ? primary.col : undefined,
          row: primary.location === 'board' ? primary.row : undefined,
        });

        mergedAny = true;
        break;
      }
    }
  }

  return { units: nextUnits, inventory: nextInv, merges };
}

function getStreakBonus(streak: number): number {
  const abs = Math.abs(streak);
  if (abs >= 5) return 3;
  if (abs >= 4) return 2;
  if (abs >= 2) return 1;
  return 0;
}

export default function App() {
  const { authReady, user, profile, needsNickSetup, setLocalProfile } = useAuth();
  const playerDisplayNick = profile && !needsNickSetup ? profile.nickname : 'Você';
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [activePvpRoomCode, setActivePvpRoomCode] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('padrao');
  const [history, setHistory] = useState<MatchRecord[]>(() => loadMatchHistory());
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [combatSpeed, setCombatSpeed] = useState<1 | 2>(1);

  // Core Match State
  const [roundNumber, setRoundNumber] = useState(1);
  const [phase, setPhase] = useState<RoundPhase>('PREP');
  const [prepTimeLeft, setPrepTimeLeft] = useState(PREP_SECONDS);
  const [gold, setGold] = useState(6);
  const [level, setLevel] = useState(2);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [units, setUnits] = useState<UnitInstance[]>([]);
  const [inventory, setInventory] = useState<ItemId[]>([]);
  const [shop, setShop] = useState<ShopSlot[]>([]);
  const [shopLocked, setShopLocked] = useState(false);
  const [divineRollCounter, setDivineRollCounter] = useState(0);
  const [isDivineShop, setIsDivineShop] = useState(false);
  const [divineAllThreeStarActive, setDivineAllThreeStarActive] = useState(false);
  const [unlockedSpecialChamps, setUnlockedSpecialChamps] = useState<Set<string>>(() => new Set());
  const [waterSpotPool, setWaterSpotPool] = useState<HexCoord[]>(() =>
    generateWaterSpotPool('player')
  );
  const [lobby, setLobby] = useState<RivalPlayer[]>([]);
  const [currentOpponentId, setCurrentOpponentId] = useState<string | null>(null);
  const [scoutingId, setScoutingId] = useState<string | null>(null);
  const [finalPlacement, setFinalPlacement] = useState<number | null>(null);
  const [matchPointsDelta, setMatchPointsDelta] = useState<number | null>(null);
  const [didSurrender, setDidSurrender] = useState(false);
  const [showSurrenderConfirm, setShowSurrenderConfirm] = useState(false);
  const [isSpectating, setIsSpectating] = useState(false);
  const [spectatedRivalId, setSpectatedRivalId] = useState<string | null>(null);
  const [spectatorOpponentId, setSpectatorOpponentId] = useState<string | null>(null);
  const [spectatorChampionName, setSpectatorChampionName] = useState<string | null>(null);
  const soloOutcomeRecordedRef = useRef(false);

  // UI Interaction State
  const [selectedUnitUid, setSelectedUnitUid] = useState<string | null>(null);
  const [hoveredUnit, setHoveredUnit] = useState<HoveredUnitSummaryTarget | null>(null);
  const [draggingUnitUid, setDraggingUnitUid] = useState<string | null>(null);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [removerSelected, setRemoverSelected] = useState(false);
  const [draggingItemAction, setDraggingItemAction] = useState<ActiveItemAction | null>(null);
  const [itemDragPos, setItemDragPos] = useState<{ x: number; y: number } | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [combatSnapshot, setCombatSnapshot] = useState<CombatStateSnapshot | null>(null);
  const [mergeFlashCoords, setMergeFlashCoords] = useState<
    Array<{ col: number; row: number; timestamp: number; star: 2 | 3 }>
  >([]);

  const layoutRef = useRef<HexLayout>(computeHexLayout(820, 520));
  const combatEngineRef = useRef<CombatEngine | null>(null);
  const combatSpeedRef = useRef<1 | 2>(1);
  const combatGoldSyncedRef = useRef(0);
  const roundEndTimeoutRef = useRef<number | null>(null);
  const bannerTimeoutRef = useRef<number | null>(null);
  const goldRef = useRef(gold);
  const levelRef = useRef(level);
  const xpRef = useRef(xp);
  const shopLockedRef = useRef(shopLocked);
  const activeDivineRef = useRef(0);
  const divineRollCounterRef = useRef(0);
  const threeStarChampsRef = useRef<Set<string>>(new Set());
  const unlockedSpecialChampsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    combatSpeedRef.current = combatSpeed;
  }, [combatSpeed]);

  useEffect(() => {
    goldRef.current = gold;
  }, [gold]);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    xpRef.current = xp;
  }, [xp]);

  useEffect(() => {
    shopLockedRef.current = shopLocked;
  }, [shopLocked]);

  const showBanner = useCallback((msg: string, duration = 2600) => {
    setBannerMessage(msg);
    if (bannerTimeoutRef.current) window.clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = window.setTimeout(() => {
      setBannerMessage(null);
    }, duration);
  }, []);

  const rollNextShop = useCallback(
    (
      targetLevel: number,
      divineBreakpoint: number,
      excludedChampIds: ReadonlySet<string>,
      unlockedSpecial: ReadonlySet<string>
    ): boolean => {
      if (divineBreakpoint >= 2) {
        const nextCount = divineRollCounterRef.current + 1;
        if (nextCount >= 4) {
          divineRollCounterRef.current = 0;
          setDivineRollCounter(0);
          const nextSlots = makeShopSlots(targetLevel, true, excludedChampIds, unlockedSpecial);
          const hasDivineSlot = nextSlots.some(
            (s) => s.champId && CHAMPION_MAP[s.champId]?.traits.includes('divino')
          );
          setIsDivineShop(hasDivineSlot);
          setShop(nextSlots);
          if (hasDivineSlot) {
            showBanner('Loja Divina ativada! Todas as peças da loja são Divino.', 3000);
          } else {
            showBanner(
              'Todos os campeões Divino desbloqueados já estão ★★★! Loja normal exibida.',
              3000
            );
          }
          return hasDivineSlot;
        }
        divineRollCounterRef.current = nextCount;
        setDivineRollCounter(nextCount);
        setIsDivineShop(false);
        setShop(makeShopSlots(targetLevel, false, excludedChampIds, unlockedSpecial));
        return false;
      }

      setIsDivineShop(false);
      setShop(makeShopSlots(targetLevel, false, excludedChampIds, unlockedSpecial));
      return false;
    },
    [showBanner]
  );

  const stageInfo = useMemo(() => getStageLabel(roundNumber), [roundNumber]);

  const threeStarChampIds = useMemo(() => {
    const maxed = new Set<string>();
    for (const u of units) {
      if (u.star === 3) maxed.add(u.champId);
    }
    return maxed;
  }, [units]);

  useEffect(() => {
    threeStarChampsRef.current = threeStarChampIds;
  }, [threeStarChampIds]);

  const boardUnits = useMemo(
    () => units.filter((u) => u.location === 'board'),
    [units]
  );

  const benchUnits = useMemo(
    () => units.filter((u) => u.location === 'bench'),
    [units]
  );

  const activeTraits = useMemo(
    () => computeActiveTraits(boardUnits.map((u) => u.champId)),
    [boardUnits]
  );

  const activeDivineBreakpoint = useMemo(() => {
    const d = activeTraits.find((t) => t.trait.id === 'divino');
    return d ? d.activeBreakpoint : 0;
  }, [activeTraits]);

  useEffect(() => {
    activeDivineRef.current = activeDivineBreakpoint;
  }, [activeDivineBreakpoint]);

  const activeSombrioCount = useMemo(() => {
    const s = activeTraits.find((t) => t.trait.id === 'sombrio');
    return s ? s.count : 0;
  }, [activeTraits]);

  const activeAguaBreakpoint = useMemo(() => {
    const a = activeTraits.find((t) => t.trait.id === 'agua');
    return a ? a.activeBreakpoint : 0;
  }, [activeTraits]);

  const extraBoardSlots = useMemo(() => {
    let bonus = 0;
    for (const itemId of inventory) {
      bonus += ITEMS[itemId]?.stats.extraBoardSlots ?? 0;
    }
    for (const u of units) {
      for (const itemId of u.items) {
        bonus += ITEMS[itemId]?.stats.extraBoardSlots ?? 0;
      }
    }
    return bonus;
  }, [inventory, units]);

  const divineSecretSlots = activeDivineBreakpoint >= 7 ? 2 : 0;
  const totalBonusBoardSlots = extraBoardSlots + divineSecretSlots;
  const maxBoardUnits = level + totalBonusBoardSlots;

  const countedBoardUnits = useMemo(
    () => boardUnits.filter((u) => !CHAMPION_MAP[u.champId]?.doesNotCountTowardBoardCap),
    [boardUnits]
  );

  const activePlayerWaterSpots = useMemo(
    () => getActiveWaterSpots(waterSpotPool, activeAguaBreakpoint),
    [waterSpotPool, activeAguaBreakpoint]
  );

  const prepWaterSpots = useMemo<WaterSpot[]>(() => {
    if (scoutingId) return [];
    return activePlayerWaterSpots.map((s) => ({ ...s, team: 'player' }));
  }, [scoutingId, activePlayerWaterSpots]);

  const summonExtraUnit = useCallback((champId: string, flashStar: 2 | 3 = 3) => {
    setUnits((prev) => {
      const occupiedBoard = new Set(
        prev
          .filter((u) => u.location === 'board' && u.col !== undefined && u.row !== undefined)
          .map((u) => `${u.col},${u.row}`)
      );
      let spawnCol: number | undefined;
      let spawnRow: number | undefined;
      const preferredCols = [3, 2, 4, 1, 5, 0, 6];
      const preferredRows = [4, 5, 6, 7];

      outer: for (const r of preferredRows) {
        for (const c of preferredCols) {
          if (!occupiedBoard.has(`${c},${r}`)) {
            spawnCol = c;
            spawnRow = r;
            break outer;
          }
        }
      }

      let spawned: UnitInstance | null = null;
      if (spawnCol !== undefined && spawnRow !== undefined) {
        spawned = {
          uid: makeUid(),
          champId,
          star: 1,
          items: [],
          location: 'board',
          col: spawnCol,
          row: spawnRow,
        };
      } else {
        const occupiedBench = new Set(
          prev.filter((u) => u.location === 'bench').map((u) => u.benchIndex!)
        );
        for (let b = 0; b < 9; b++) {
          if (!occupiedBench.has(b)) {
            spawned = {
              uid: makeUid(),
              champId,
              star: 1,
              items: [],
              location: 'bench',
              benchIndex: b,
            };
            break;
          }
        }
      }

      if (!spawned) return prev;
      if (spawned.location === 'board' && spawned.col !== undefined && spawned.row !== undefined) {
        setMergeFlashCoords((flashes) => [
          ...flashes.slice(-4),
          {
            col: spawned!.col!,
            row: spawned!.row!,
            timestamp: performance.now(),
            star: flashStar,
          },
        ]);
      }
      return [...prev, spawned];
    });
  }, []);

  // Sombrio 2 & 4 extra summon effects:
  // - Nvl 1 (2 pieces): summons Gangnyr (extra unit, no board cap) and unlocks in shop
  // - Nvl 2 (4 pieces): summons Barelio (extra unit, no board cap) and unlocks in shop
  useEffect(() => {
    if (screen !== 'PLAYING') return;

    const needsGangnyr =
      activeSombrioCount >= 2 && !unlockedSpecialChampsRef.current.has('gangnyr');
    const needsBarelio =
      activeSombrioCount >= 4 && !unlockedSpecialChampsRef.current.has('barelio');

    if (!needsGangnyr && !needsBarelio) return;

    const nextUnlocked = new Set(unlockedSpecialChampsRef.current);
    if (needsGangnyr) nextUnlocked.add('gangnyr');
    if (needsBarelio) nextUnlocked.add('barelio');
    unlockedSpecialChampsRef.current = nextUnlocked;
    setUnlockedSpecialChamps(nextUnlocked);

    if (needsGangnyr) {
      summonExtraUnit('gangnyr', 2);
    }
    if (needsBarelio) {
      summonExtraUnit('barelio', 3);
    }

    if (needsBarelio) {
      soundEngine.playMerge(3);
      showBanner(
        needsGangnyr
          ? 'Sombrio 4 ativado! Gangnyr e Barelio surgiram na mesa (espaço extra) e agora estão na loja!'
          : 'Sombrio 4 ativado! Barelio surgiu na mesa (espaço extra) e agora está disponível na loja!',
        4400
      );
    } else if (needsGangnyr) {
      soundEngine.playMerge(2);
      showBanner(
        'Sombrio 2 ativado! Gangnyr surgiu na mesa (espaço extra) e agora está disponível na loja!',
        4200
      );
    }
  }, [screen, activeSombrioCount, unlockedSpecialChamps, summonExtraUnit, showBanner]);

  // Divino all-3★ secret effect: when all 6 base Divino champions reach 3★, grant +50g, +2g/s,
  // and summon Kaliel (Tier 5, extra unit, no board cap) + unlock him in the shop
  const allDivineChampIds = useMemo(
    () => CHAMPIONS.filter((c) => c.traits.includes('divino') && !c.requiresUnlock).map((c) => c.id),
    []
  );

  useEffect(() => {
    if (screen !== 'PLAYING' || divineAllThreeStarActive || allDivineChampIds.length === 0) return;
    const allMaxed = allDivineChampIds.every((id) => threeStarChampIds.has(id));
    if (!allMaxed) return;

    setDivineAllThreeStarActive(true);
    setGold((g) => g + 50);

    const nextUnlocked = new Set(unlockedSpecialChampsRef.current);
    nextUnlocked.add('kaliel');
    unlockedSpecialChampsRef.current = nextUnlocked;
    setUnlockedSpecialChamps(nextUnlocked);

    summonExtraUnit('kaliel', 3);
    soundEngine.playMerge(3);
    showBanner(
      'Panteão Divino ★★★ Completo! +50g, +2g/s e Kaliel (Tier 5 · espaço extra) surgiu na mesa e na loja!',
      5200
    );
  }, [screen, divineAllThreeStarActive, allDivineChampIds, threeStarChampIds, summonExtraUnit, showBanner]);

  useEffect(() => {
    if (screen !== 'PLAYING' || !divineAllThreeStarActive) return;
    const intervalId = window.setInterval(() => {
      setGold((g) => g + 2);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [screen, divineAllThreeStarActive]);

  // Secret effect: each unit equipped with 3x Cristal Solar simultaneously generates +1g/s during PREP
  const tripleSolarUnitsCount = useMemo(
    () => units.filter((u) => u.items.filter((id) => id === 'cristal_solar').length >= 3).length,
    [units]
  );

  useEffect(() => {
    if (screen !== 'PLAYING' || phase !== 'PREP' || isSpectating || tripleSolarUnitsCount <= 0) {
      return;
    }
    const intervalId = window.setInterval(() => {
      setGold((g) => g + tripleSolarUnitsCount);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [screen, phase, isSpectating, tripleSolarUnitsCount]);

  const humanPlayer = useMemo(
    () => lobby.find((p) => p.isHuman) ?? null,
    [lobby]
  );

  const currentOpponent = useMemo(
    () => lobby.find((p) => p.id === currentOpponentId) ?? null,
    [lobby, currentOpponentId]
  );

  const scoutingPlayer = useMemo(
    () => (scoutingId ? lobby.find((p) => p.id === scoutingId) ?? null : null),
    [lobby, scoutingId]
  );

  const spectatedRival = useMemo(() => {
    if (!isSpectating) return null;
    const found = spectatedRivalId
      ? lobby.find((p) => p.id === spectatedRivalId && !p.isHuman && !p.eliminated)
      : null;
    return found ?? lobby.find((p) => !p.isHuman && !p.eliminated) ?? null;
  }, [isSpectating, spectatedRivalId, lobby]);

  const spectatedBoardAsPlayer = useMemo<UnitInstance[]>(() => {
    if (!isSpectating || !spectatedRival) return [];
    return spectatedRival.board.map((u, idx) => ({
      uid: `spec_${spectatedRival.id}_${idx}_${u.champId}`,
      champId: u.champId,
      star: u.star,
      items: u.items,
      location: 'board',
      col: Math.max(0, Math.min(6, 6 - u.col)),
      row: Math.max(4, Math.min(7, 7 - u.row)),
    }));
  }, [isSpectating, spectatedRival]);

  const spectatorOpponent = useMemo(() => {
    if (!isSpectating || !spectatedRival) return null;
    const found = spectatorOpponentId
      ? lobby.find(
          (p) =>
            p.id === spectatorOpponentId &&
            p.id !== spectatedRival.id &&
            !p.isHuman &&
            !p.eliminated
        )
      : null;
    return (
      found ??
      lobby.find((p) => !p.isHuman && !p.eliminated && p.id !== spectatedRival.id) ??
      null
    );
  }, [isSpectating, spectatedRival, spectatorOpponentId, lobby]);

  const currentEnemyPreview = useMemo<RivalUnitBlueprint[]>(() => {
    if (isSpectating) {
      if (stageInfo.isPvE) return generatePvEWave(roundNumber).units;
      return spectatorOpponent?.board ?? [];
    }
    if (scoutingPlayer) return scoutingPlayer.board;
    if (stageInfo.isPvE) {
      return generatePvEWave(roundNumber).units;
    }
    return currentOpponent?.board ?? [];
  }, [isSpectating, spectatorOpponent, scoutingPlayer, stageInfo.isPvE, roundNumber, currentOpponent]);

  const clearTimers = useCallback(() => {
    if (roundEndTimeoutRef.current) {
      window.clearTimeout(roundEndTimeoutRef.current);
      roundEndTimeoutRef.current = null;
    }
    combatEngineRef.current = null;
  }, []);

  // Keep human player's Nick synced in Solo lobby if signed in
  useEffect(() => {
    setLobby((prev) =>
      prev.map((p) => (p.isHuman && p.name !== playerDisplayNick ? { ...p, name: playerDisplayNick } : p))
    );
  }, [playerDisplayNick]);

  // Start / Restart Match
  const startNewMatch = useCallback(() => {
    clearTimers();
    const initialLobby = createInitialLobby(playerDisplayNick);
    const starterPool = ['gael', 'vilma', 'charmagon', 'titano', 'ambroz'];
    const starter1 = starterPool[Math.floor(Math.random() * starterPool.length)];
    const starter2 = starterPool[(starterPool.indexOf(starter1) + 1) % starterPool.length];

    const initialUnits: UnitInstance[] = [
      {
        uid: makeUid(),
        champId: starter1,
        star: 1,
        items: [],
        location: 'board',
        col: 2,
        row: 5,
      },
      {
        uid: makeUid(),
        champId: starter2,
        star: 1,
        items: [],
        location: 'board',
        col: 4,
        row: 6,
      },
    ];

    const starterItem = BASE_ITEMS[Math.floor(Math.random() * BASE_ITEMS.length)];

    setLobby(initialLobby);
    setRoundNumber(1);
    setPhase('PREP');
    setPrepTimeLeft(PREP_SECONDS);
    setGold(6);
    setLevel(2);
    setXp(0);
    setStreak(0);
    setUnits(initialUnits);
    setInventory([starterItem]);
    setShop(makeShopSlots(2, false));
    setShopLocked(false);
    divineRollCounterRef.current = 0;
    setDivineRollCounter(0);
    setIsDivineShop(false);
    setDivineAllThreeStarActive(false);
    unlockedSpecialChampsRef.current = new Set();
    setUnlockedSpecialChamps(new Set());
    setWaterSpotPool(generateWaterSpotPool('player'));
    setCurrentOpponentId(null);
    setScoutingId(null);
    setSelectedUnitUid(null);
    setHoveredUnit(null);
    setDraggingUnitUid(null);
    setSelectedItemIndex(null);
    setRemoverSelected(false);
    setDraggingItemAction(null);
    setItemDragPos(null);
    setCombatSnapshot(null);
    setFinalPlacement(null);
    setMatchPointsDelta(null);
    setDidSurrender(false);
    setShowSurrenderConfirm(false);
    setIsSpectating(false);
    setSpectatedRivalId(null);
    setSpectatorOpponentId(null);
    setSpectatorChampionName(null);
    soloOutcomeRecordedRef.current = false;
    setScreen('PLAYING');
    showBanner('Estágio 1-1 · Posicione seus campeões e enfrente os Sentinelas!', 3200);
  }, [clearTimers, playerDisplayNick, showBanner]);

  // Global pointerup to release drag if dropped outside valid targets
  useEffect(() => {
    if (!draggingUnitUid) return;
    const handleUp = () => {
      setDraggingUnitUid(null);
    };
    window.addEventListener('pointerup', handleUp);
    return () => window.removeEventListener('pointerup', handleUp);
  }, [draggingUnitUid]);

  // Global pointer tracking for hold-and-drag items & fixed item remover
  useEffect(() => {
    if (!draggingItemAction) return;
    const handleMove = (e: PointerEvent) => {
      setItemDragPos({ x: e.clientX, y: e.clientY });
    };
    const handleUp = () => {
      setDraggingItemAction(null);
      setItemDragPos(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [draggingItemAction]);

  const applyXpGain = useCallback(
    (amount: number, currentLvl: number, currentXp: number): { level: number; xp: number; leveledUp: boolean } => {
      let lvl = currentLvl;
      let nextXp = currentXp + amount;
      let leveledUp = false;
      while (lvl < MAX_PLAYER_LEVEL && nextXp >= (XP_TO_LEVEL[lvl] ?? 999)) {
        nextXp -= XP_TO_LEVEL[lvl];
        lvl += 1;
        leveledUp = true;
      }
      if (lvl >= MAX_PLAYER_LEVEL) nextXp = 0;
      return { level: lvl, xp: nextXp, leveledUp };
    },
    []
  );

  // Actions: Buy XP, Reroll, Buy Champion, Sell Unit, Equip Item
  const handleBuyXp = useCallback(() => {
    if (gold < 4 || level >= MAX_PLAYER_LEVEL) return;
    setGold((g) => g - 4);
    const res = applyXpGain(4, level, xp);
    setLevel(res.level);
    setXp(res.xp);
    if (res.leveledUp) {
      soundEngine.playLevelUp();
      showBanner(
        `Nível ${res.level} alcançado! Agora você pode escalar ${res.level + totalBonusBoardSlots} campeões.`
      );
      setLobby((prev) =>
        prev.map((p) => (p.isHuman ? { ...p, level: res.level } : p))
      );
    } else {
      soundEngine.playBuy();
    }
  }, [gold, level, xp, totalBonusBoardSlots, applyXpGain, showBanner]);

  const handleReroll = useCallback(() => {
    if (gold < 2) return;
    setGold((g) => g - 2);
    const triggeredDivine = rollNextShop(
      level,
      activeDivineBreakpoint,
      threeStarChampIds,
      unlockedSpecialChamps
    );
    setShopLocked(false);
    if (triggeredDivine) {
      soundEngine.playLevelUp();
    } else {
      soundEngine.playReroll();
    }
  }, [gold, level, activeDivineBreakpoint, threeStarChampIds, unlockedSpecialChamps, rollNextShop]);

  const handleBuyChampion = useCallback(
    (slotIndex: number) => {
      const slot = shop[slotIndex];
      if (!slot || slot.purchased || !slot.champId) return;
      const def = CHAMPION_MAP[slot.champId];
      if (!def || gold < def.cost) return;

      const occupiedBench = new Set(
        units.filter((u) => u.location === 'bench').map((u) => u.benchIndex!)
      );
      let freeBenchIdx = -1;
      for (let i = 0; i < 9; i++) {
        if (!occupiedBench.has(i)) {
          freeBenchIdx = i;
          break;
        }
      }

      let slotIndicesToBuy: number[] = [slotIndex];

      if (freeBenchIdx === -1) {
        const upgradePlan = getBenchFullUpgradeSlots(def.id, slotIndex, shop, units);
        if (!upgradePlan) {
          showBanner('Banco cheio! Venda um campeão ou posicione no campo.');
          return;
        }
        const totalNeededGold = def.cost * upgradePlan.copiesNeeded;
        if (gold < totalNeededGold) {
          showBanner(
            `Banco cheio! Precisa de ${totalNeededGold}g para comprar ${upgradePlan.copiesNeeded}x ${def.name} e subir de nível.`
          );
          return;
        }
        slotIndicesToBuy = upgradePlan.slotIndices;
      }

      const purchasedSlotSet = new Set(slotIndicesToBuy);
      const totalCost = def.cost * slotIndicesToBuy.length;
      const newUnits: UnitInstance[] = slotIndicesToBuy.map((_, i) => ({
        uid: makeUid(),
        champId: def.id,
        star: 1,
        items: [],
        location: 'bench',
        benchIndex: freeBenchIdx === -1 ? 99 + i : freeBenchIdx,
      }));

      const mergeResult = resolveAutoMerges([...units, ...newUnits], inventory);
      const newlyMaxedThreeStar = new Set(
        mergeResult.merges.filter((m) => m.star === 3).map((m) => m.champId)
      );

      setGold((g) => g - totalCost);
      setShop((prev) =>
        prev.map((s) => {
          if (purchasedSlotSet.has(s.slotIndex)) return { ...s, purchased: true };
          if (s.champId && newlyMaxedThreeStar.has(s.champId)) {
            return { ...s, champId: null };
          }
          return s;
        })
      );
      setUnits(mergeResult.units);
      setInventory(mergeResult.inventory);

      if (mergeResult.merges.length > 0) {
        const highest = mergeResult.merges[mergeResult.merges.length - 1];
        soundEngine.playMerge(highest.star);
        const starLabel = highest.star === 3 ? '★★★' : '★★';
        const multiTag =
          slotIndicesToBuy.length > 1
            ? ` (${slotIndicesToBuy.length}x compradas da loja)`
            : '';
        showBanner(
          `${CHAMPION_MAP[highest.champId]?.name} evoluiu para ${starLabel}!${multiTag}`,
          2800
        );
        const flashes = mergeResult.merges
          .filter((m) => m.col !== undefined && m.row !== undefined)
          .map((m) => ({
            col: m.col!,
            row: m.row!,
            timestamp: performance.now(),
            star: m.star,
          }));
        if (flashes.length > 0) {
          setMergeFlashCoords((prev) => [...prev.slice(-4), ...flashes]);
        }
      } else {
        soundEngine.playBuy();
      }
    },
    [shop, gold, units, inventory, showBanner]
  );

  const handleSellUnit = useCallback(
    (uid: string) => {
      const target = units.find((u) => u.uid === uid);
      if (!target) return;
      if (phase !== 'PREP' && target.location === 'board') {
        showBanner('Não é possível vender campeões em combate.');
        return;
      }
      const def = CHAMPION_MAP[target.champId];
      const refund = getSellValue(def?.cost ?? 1, target.star);

      setUnits((prev) => prev.filter((u) => u.uid !== uid));
      if (target.items.length > 0) {
        setInventory((prev) => [...prev, ...target.items]);
      }
      setGold((g) => g + refund);
      setSelectedUnitUid((sel) => (sel === uid ? null : sel));
      setDraggingUnitUid(null);
      soundEngine.playSell();
    },
    [units, phase, showBanner]
  );

  const tryEquipOnUnit = useCallback(
    (unitUid: string, overrideItemIndex?: number) => {
      const idxToUse = overrideItemIndex !== undefined ? overrideItemIndex : selectedItemIndex;
      if (idxToUse === null) return false;
      const itemId = inventory[idxToUse];
      if (!itemId) return false;

      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return false;

      const res = addItemToList(unit.items, itemId);
      if (res.overflow.length > 0) {
        showBanner('Este campeão já possui 3 itens equipados.');
        return true;
      }

      setUnits((prev) =>
        prev.map((u) => (u.uid === unitUid ? { ...u, items: res.items } : u))
      );
      setInventory((prev) => prev.filter((_, idx) => idx !== idxToUse));
      setSelectedItemIndex(null);
      setRemoverSelected(false);
      soundEngine.playEquip();

      if (res.crafted) {
        showBanner(`Forjado: ${ITEMS[res.crafted].name}!`, 2600);
      }
      return true;
    },
    [selectedItemIndex, inventory, units, showBanner]
  );

  const handleRemoveItemsFromUnit = useCallback(
    (unitUid: string) => {
      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return false;
      if (phase !== 'PREP' && unit.location === 'board') {
        showBanner('Não é possível remover itens de campeões em combate.');
        return true;
      }
      if (unit.items.length === 0) {
        showBanner('Este campeão não possui itens equipados.');
        return true;
      }

      const removedItems = [...unit.items];
      setUnits((prev) =>
        prev.map((u) => (u.uid === unitUid ? { ...u, items: [] } : u))
      );
      setInventory((prev) => [...prev, ...removedItems]);
      setRemoverSelected(false);
      setSelectedItemIndex(null);
      soundEngine.playEquip();
      showBanner(
        `Itens removidos de ${CHAMPION_MAP[unit.champId]?.name ?? 'campeão'} (+${removedItems.length} no inventário).`,
        2600
      );
      return true;
    },
    [units, phase, showBanner]
  );

  const handleDropItemOnHex = useCallback(
    (coord: HexCoord) => {
      if (!draggingItemAction || scoutingId || coord.row < 4) return;
      const occupant = units.find(
        (u) => u.location === 'board' && u.col === coord.col && u.row === coord.row
      );
      if (occupant) {
        if (draggingItemAction.kind === 'remover') {
          handleRemoveItemsFromUnit(occupant.uid);
        } else {
          tryEquipOnUnit(occupant.uid, draggingItemAction.index);
        }
      }
      setDraggingItemAction(null);
      setItemDragPos(null);
    },
    [draggingItemAction, scoutingId, units, handleRemoveItemsFromUnit, tryEquipOnUnit]
  );

  const handleDropItemOnBench = useCallback(
    (benchIndex: number) => {
      if (!draggingItemAction) return;
      const occupant = units.find(
        (u) => u.location === 'bench' && u.benchIndex === benchIndex
      );
      if (occupant) {
        if (draggingItemAction.kind === 'remover') {
          handleRemoveItemsFromUnit(occupant.uid);
        } else {
          tryEquipOnUnit(occupant.uid, draggingItemAction.index);
        }
      }
      setDraggingItemAction(null);
      setItemDragPos(null);
    },
    [draggingItemAction, units, handleRemoveItemsFromUnit, tryEquipOnUnit]
  );

  // Move / Swap Unit onto Board Hex
  const moveUnitToHex = useCallback(
    (unitUid: string, coord: HexCoord) => {
      if (phase !== 'PREP' || scoutingId || coord.row < 4) return;
      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return;

      const occupant = units.find(
        (u) => u.location === 'board' && u.col === coord.col && u.row === coord.row
      );

      if (occupant && occupant.uid === unit.uid) return;

      // Enforce board unit cap when moving from bench onto the board (extra units cost 0 slots)
      const incomingCost = CHAMPION_MAP[unit.champId]?.doesNotCountTowardBoardCap ? 0 : 1;
      const outgoingCost =
        occupant && !CHAMPION_MAP[occupant.champId]?.doesNotCountTowardBoardCap ? 1 : 0;
      const boardCapDelta = unit.location === 'bench' ? incomingCost - outgoingCost : 0;

      if (boardCapDelta > 0 && countedBoardUnits.length + boardCapDelta > maxBoardUnits) {
        showBanner(
          `Limite do campo atingido (${maxBoardUnits}/${maxBoardUnits}). Suba de nível, consiga um Cristal Solar ou troque com um campeão em campo.`
        );
        return;
      }

      setUnits((prev) =>
        prev.map((u) => {
          if (u.uid === unit.uid) {
            return {
              ...u,
              location: 'board',
              col: coord.col,
              row: coord.row,
              benchIndex: undefined,
            };
          }
          if (occupant && u.uid === occupant.uid) {
            if (unit.location === 'board') {
              return { ...u, col: unit.col, row: unit.row };
            }
            return {
              ...u,
              location: 'bench',
              benchIndex: unit.benchIndex,
              col: undefined,
              row: undefined,
            };
          }
          return u;
        })
      );

      soundEngine.playDrop();
      setSelectedUnitUid(null);
      setDraggingUnitUid(null);
    },
    [phase, scoutingId, units, countedBoardUnits.length, maxBoardUnits, showBanner]
  );

  // Move / Swap Unit onto Bench Slot
  const moveUnitToBench = useCallback(
    (unitUid: string, benchIndex: number) => {
      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return;
      if (phase !== 'PREP' && unit.location === 'board') return;

      const occupant = units.find(
        (u) => u.location === 'bench' && u.benchIndex === benchIndex
      );
      if (occupant && occupant.uid === unit.uid) return;
      if (phase !== 'PREP' && occupant && unit.location === 'board') return;

      if (unit.location === 'board' && occupant) {
        const incomingCost = CHAMPION_MAP[occupant.champId]?.doesNotCountTowardBoardCap ? 0 : 1;
        const outgoingCost = CHAMPION_MAP[unit.champId]?.doesNotCountTowardBoardCap ? 0 : 1;
        const boardCapDelta = incomingCost - outgoingCost;
        if (boardCapDelta > 0 && countedBoardUnits.length + boardCapDelta > maxBoardUnits) {
          showBanner(
            `Limite do campo atingido (${maxBoardUnits}/${maxBoardUnits}). Unidades extras não liberam espaço ao sair da mesa.`
          );
          return;
        }
      }

      setUnits((prev) =>
        prev.map((u) => {
          if (u.uid === unit.uid) {
            return {
              ...u,
              location: 'bench',
              benchIndex,
              col: undefined,
              row: undefined,
            };
          }
          if (occupant && u.uid === occupant.uid) {
            if (unit.location === 'bench') {
              return { ...u, benchIndex: unit.benchIndex };
            }
            return {
              ...u,
              location: 'board',
              col: unit.col,
              row: unit.row,
              benchIndex: undefined,
            };
          }
          return u;
        })
      );

      soundEngine.playDrop();
      setSelectedUnitUid(null);
      setDraggingUnitUid(null);
    },
    [units, phase, countedBoardUnits.length, maxBoardUnits, showBanner]
  );

  const handleHexClick = useCallback(
    (coord: HexCoord) => {
      if (phase !== 'PREP' || scoutingId) return;
      if (coord.row < 4) return;

      const occupant = units.find(
        (u) => u.location === 'board' && u.col === coord.col && u.row === coord.row
      );

      if (removerSelected) {
        if (occupant) {
          handleRemoveItemsFromUnit(occupant.uid);
        } else {
          setRemoverSelected(false);
        }
        return;
      }

      if (selectedItemIndex !== null) {
        if (occupant) {
          tryEquipOnUnit(occupant.uid);
        } else {
          setSelectedItemIndex(null);
        }
        return;
      }

      if (selectedUnitUid) {
        if (occupant && occupant.uid === selectedUnitUid) {
          setSelectedUnitUid(null);
          return;
        }
        moveUnitToHex(selectedUnitUid, coord);
        return;
      }

      if (occupant) {
        setSelectedUnitUid(occupant.uid);
      }
    },
    [
      phase,
      scoutingId,
      units,
      removerSelected,
      selectedItemIndex,
      selectedUnitUid,
      handleRemoveItemsFromUnit,
      tryEquipOnUnit,
      moveUnitToHex,
    ]
  );

  const handleBenchSlotClick = useCallback(
    (benchIndex: number) => {
      const occupant = units.find(
        (u) => u.location === 'bench' && u.benchIndex === benchIndex
      );

      if (removerSelected) {
        if (occupant) {
          handleRemoveItemsFromUnit(occupant.uid);
        } else {
          setRemoverSelected(false);
        }
        return;
      }

      if (selectedItemIndex !== null) {
        if (occupant) {
          tryEquipOnUnit(occupant.uid);
        } else {
          setSelectedItemIndex(null);
        }
        return;
      }

      if (selectedUnitUid) {
        if (occupant && occupant.uid === selectedUnitUid) {
          setSelectedUnitUid(null);
          return;
        }
        moveUnitToBench(selectedUnitUid, benchIndex);
        return;
      }

      if (occupant) {
        setSelectedUnitUid(occupant.uid);
      }
    },
    [
      units,
      removerSelected,
      selectedItemIndex,
      selectedUnitUid,
      handleRemoveItemsFromUnit,
      tryEquipOnUnit,
      moveUnitToBench,
    ]
  );

  // Record Solo Ranked result & LP delta once per match
  const recordSoloRankedOutcome = useCallback(
    (place: number, finalLobby: RivalPlayer[], surrendered: boolean) => {
      if (soloOutcomeRecordedRef.current) return;
      soloOutcomeRecordedRef.current = true;
      setDidSurrender(surrendered);

      const topSyn =
        activeTraits.find((t) => t.activeTier !== 'none')?.trait.name ?? 'Formação Livre';
      const record: MatchRecord = {
        id: `m_${Date.now()}`,
        date: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
        placement: place,
        stageLabel: stageInfo.label,
        topSynergy: topSyn,
        level,
        difficulty,
      };
      setHistory((prev) => {
        const next = [record, ...prev].slice(0, 20);
        saveMatchHistory(next);
        return next;
      });

      if (profile && !needsNickSetup) {
        const leader = [...finalLobby].sort((a, b) => b.hp - a.hp)[0];
        const humanHpNow = finalLobby.find((p) => p.isHuman)?.hp ?? 0;
        void recordOnlineMatchResult(profile, {
          roomCode: 'SOLO01',
          placement: place,
          humanPlayers: 1,
          winnerName: place === 1 ? profile.nickname : leader?.name ?? 'Bot',
          roundsPlayed: roundNumber,
          finalHp: humanHpNow,
          topSynergy: topSyn,
        })
          .then(({ updatedProfile, eloDelta }) => {
            setLocalProfile(updatedProfile);
            setMatchPointsDelta(eloDelta);
          })
          .catch((err) => {
            console.error('Failed to persist Solo ranked outcome:', err);
          });
      }
    },
    [activeTraits, stageInfo.label, level, difficulty, profile, needsNickSetup, roundNumber, setLocalProfile]
  );

  // Surrender handler for Solo Ranked
  const handleConfirmSoloSurrender = useCallback(() => {
    setShowSurrenderConfirm(false);
    clearTimers();
    const aliveRivalsCount = lobby.filter((p) => !p.isHuman && !p.eliminated).length;
    const place = Math.max(2, Math.min(8, aliveRivalsCount + 1));
    const nextLobby = lobby.map((p) =>
      p.isHuman ? { ...p, hp: 0, eliminated: true, placement: place } : p
    );
    setLobby(nextLobby);
    setCombatSnapshot(null);
    setPhase('ROUND_END');
    soundEngine.playDefeat();
    recordSoloRankedOutcome(place, nextLobby, true);
    setFinalPlacement(place);
    setScreen('GAME_OVER');
  }, [clearTimers, lobby, recordSoloRankedOutcome]);

  // Enter live Spectator Mode in Solo after elimination/surrender
  const handleStartSoloSpectate = useCallback(() => {
    const aliveBots = lobby
      .filter((p) => !p.isHuman && !p.eliminated)
      .sort((a, b) => b.hp - a.hp);
    if (aliveBots.length < 2) return;
    setSpectatedRivalId(aliveBots[0].id);
    setSpectatorOpponentId(aliveBots[1].id);
    setIsSpectating(true);
    setSpectatorChampionName(null);
    setScreen('PLAYING');
    setCombatSnapshot(null);
    setPrepTimeLeft(3);
    setPhase('PREP');
    showBanner(`Modo Espectador ativo · Assistindo ${aliveBots[0].name}`, 2800);
  }, [lobby, showBanner]);

  // Start Combat Transition (supports both active player and live Spectator Mode!)
  const startCombat = useCallback(() => {
    if (phase !== 'PREP') return;
    setScoutingId(null);
    setSelectedUnitUid(null);
    setDraggingUnitUid(null);
    setSelectedItemIndex(null);
    setRemoverSelected(false);
    setDraggingItemAction(null);
    setItemDragPos(null);

    if (isSpectating) {
      if (!spectatedRival) return;
      const enemyUnits: RivalUnitBlueprint[] = stageInfo.isPvE
        ? generatePvEWave(roundNumber).units
        : spectatorOpponent?.board ?? [];

      const engine = new CombatEngine(spectatedBoardAsPlayer, enemyUnits, layoutRef.current, {
        player: waterSpotPool,
      });
      combatEngineRef.current = engine;
      combatGoldSyncedRef.current = 0;
      setCombatSnapshot(engine.getSnapshot());
      setPhase('COMBAT');
      soundEngine.playCombatStart();
      return;
    }

    // Auto-deploy bench units if player has spare board capacity (or extra units on bench)
    let nextUnits = [...units];
    let onBoard = nextUnits.filter((u) => u.location === 'board');
    const countedOnBoard = onBoard.filter(
      (u) => !CHAMPION_MAP[u.champId]?.doesNotCountTowardBoardCap
    ).length;
    const onBench = nextUnits
      .filter((u) => u.location === 'bench')
      .sort((a, b) => (a.benchIndex ?? 0) - (b.benchIndex ?? 0));
    const hasExtraOnBench = onBench.some(
      (u) => CHAMPION_MAP[u.champId]?.doesNotCountTowardBoardCap
    );

    if (onBench.length > 0 && (countedOnBoard < maxBoardUnits || hasExtraOnBench)) {
      const occupied = new Set(onBoard.map((u) => `${u.col},${u.row}`));
      const freeHexes: HexCoord[] = [];
      for (let r = 5; r <= 7; r++) {
        for (let c = 0; c < BOARD_COLS; c++) {
          if (!occupied.has(`${c},${r}`)) freeHexes.push({ col: c, row: r });
        }
      }
      for (let c = 0; c < BOARD_COLS; c++) {
        if (!occupied.has(`${c},4`)) freeHexes.push({ col: c, row: 4 });
      }

      let deployedTotal = 0;
      let deployedRegular = 0;
      for (const bu of onBench) {
        const isExtra = Boolean(CHAMPION_MAP[bu.champId]?.doesNotCountTowardBoardCap);
        if (!isExtra && countedOnBoard + deployedRegular >= maxBoardUnits) continue;
        const hex = freeHexes.shift();
        if (!hex) break;
        nextUnits = nextUnits.map((u) =>
          u.uid === bu.uid
            ? { ...u, location: 'board', col: hex.col, row: hex.row, benchIndex: undefined }
            : u
        );
        deployedTotal++;
        if (!isExtra) deployedRegular++;
      }
      if (deployedTotal > 0) {
        setUnits(nextUnits);
        onBoard = nextUnits.filter((u) => u.location === 'board');
      }
    }

    const enemyUnits: RivalUnitBlueprint[] = stageInfo.isPvE
      ? generatePvEWave(roundNumber).units
      : currentOpponent?.board ?? [];

    const engine = new CombatEngine(onBoard, enemyUnits, layoutRef.current, {
      player: waterSpotPool,
    });
    combatEngineRef.current = engine;
    combatGoldSyncedRef.current = 0;
    setCombatSnapshot(engine.getSnapshot());
    setPhase('COMBAT');
    soundEngine.playCombatStart();
  }, [
    phase,
    isSpectating,
    spectatedRival,
    spectatedBoardAsPlayer,
    spectatorOpponent,
    units,
    maxBoardUnits,
    stageInfo.isPvE,
    roundNumber,
    currentOpponent,
    waterSpotPool,
  ]);

  // Prep Phase Countdown Timer
  useEffect(() => {
    if (screen !== 'PLAYING' || phase !== 'PREP' || spectatorChampionName) return;
    const id = window.setInterval(() => {
      setPrepTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, phase, spectatorChampionName]);

  useEffect(() => {
    if (screen === 'PLAYING' && phase === 'PREP' && prepTimeLeft === 0 && !spectatorChampionName) {
      startCombat();
    }
  }, [screen, phase, prepTimeLeft, spectatorChampionName, startCombat]);

  // Finish Combat & Progress Round
  const handleCombatFinished = useCallback(
    (snapshot: CombatStateSnapshot) => {
      setPhase('ROUND_END');
      const playerWon = snapshot.winner === 'player';

      // Spectator Mode round progression (live bot vs bot tournament!)
      if (isSpectating) {
        const watchedId = spectatedRival?.id ?? null;
        const oppId = stageInfo.isPvE ? null : spectatorOpponent?.id ?? null;

        let nextLobby = lobby.map((p) => ({ ...p }));
        if (!stageInfo.isPvE && watchedId && oppId) {
          const watched = nextLobby.find((p) => p.id === watchedId);
          const opp = nextLobby.find((p) => p.id === oppId);
          if (watched && opp && !watched.eliminated && !opp.eliminated) {
            if (playerWon) {
              const dmg = computePlayerDefeatDamage(
                opp.hp,
                stageInfo.stage,
                Math.max(1, snapshot.playerSurvivors),
                false
              );
              opp.hp = Math.max(0, opp.hp - dmg);
              opp.streak = opp.streak < 0 ? opp.streak - 1 : -1;
              watched.streak = watched.streak > 0 ? watched.streak + 1 : 1;
            } else {
              const dmg = computePlayerDefeatDamage(
                watched.hp,
                stageInfo.stage,
                Math.max(1, snapshot.enemySurvivors),
                false
              );
              watched.hp = Math.max(0, watched.hp - dmg);
              watched.streak = watched.streak < 0 ? watched.streak - 1 : -1;
              opp.streak = opp.streak > 0 ? opp.streak + 1 : 1;
            }
          }
          // Simulate remaining offscreen bots (excluding watchedId & oppId)
          nextLobby = simulateOffscreenRivalBattles(
            nextLobby.map((p) => (p.id === watchedId ? { ...p, isHuman: true } : p)),
            roundNumber,
            oppId,
            null,
            1
          ).map((p) => (p.id === watchedId ? { ...p, isHuman: false } : p));
        }

        // Mark newly eliminated bots
        let aliveNow = nextLobby.filter((p) => !p.isHuman && !p.eliminated && p.hp > 0).length;
        for (const p of nextLobby) {
          if (!p.isHuman && !p.eliminated && p.hp <= 0) {
            p.eliminated = true;
            p.placement = aliveNow + 1;
            aliveNow = nextLobby.filter((x) => !x.isHuman && !x.eliminated && x.hp > 0).length;
          }
        }

        const survivors = nextLobby
          .filter((p) => !p.isHuman && !p.eliminated && p.hp > 0)
          .sort((a, b) => b.hp - a.hp);
        setLobby(nextLobby);

        if (survivors.length <= 1) {
          const champ = survivors[0];
          const champName = champ?.name ?? 'Campeão';
          setSpectatorChampionName(champName);
          soundEngine.playVictory();
          showBanner(`Fim da Partida! ${champName} venceu em 1º Lugar!`, 5000);
          return;
        }

        roundEndTimeoutRef.current = window.setTimeout(() => {
          const nextRound = roundNumber + 1;
          const evolved = evolveRivalsForRound(nextLobby, nextRound, difficulty);
          setLobby(evolved);

          const nextAlive = evolved
            .filter((p) => !p.isHuman && !p.eliminated)
            .sort((a, b) => b.hp - a.hp);
          const nextWatched =
            nextAlive.find((p) => p.id === watchedId) ?? nextAlive[0] ?? null;
          const nextOpp =
            nextAlive.find((p) => p.id !== nextWatched?.id) ?? null;

          if (nextWatched) setSpectatedRivalId(nextWatched.id);
          setSpectatorOpponentId(nextOpp?.id ?? null);
          setRoundNumber(nextRound);
          setCombatSnapshot(null);
          setPrepTimeLeft(3);
          setPhase('PREP');
        }, 1400);
        return;
      }

      let hpLoss = 0;
      let bonusGold = 0;
      const droppedItems: ItemId[] = [];
      const currentHumanHp = lobby.find((p) => p.isHuman)?.hp ?? 100;

      if (stageInfo.isPvE) {
        const wave = generatePvEWave(roundNumber);
        if (playerWon) {
          bonusGold += wave.goldDrop;
          for (let i = 0; i < wave.itemDropCount; i++) {
            droppedItems.push(BASE_ITEMS[Math.floor(Math.random() * BASE_ITEMS.length)]);
          }

          let completedDropName: string | null = null;
          if (wave.completedItemChance > 0 && Math.random() < wave.completedItemChance) {
            const completedId = getRandomCompletedItem();
            droppedItems.push(completedId);
            completedDropName = ITEMS[completedId]?.name ?? 'Item Completo';
          }

          let droppedSolarCrystal = false;
          if (wave.solarCrystalChance > 0 && Math.random() < wave.solarCrystalChance) {
            droppedItems.push('cristal_solar');
            droppedSolarCrystal = true;
          }

          if (droppedSolarCrystal) {
            soundEngine.playMerge(3);
          } else {
            soundEngine.playVictory();
          }

          if (wave.isBoss) {
            const lootParts = [
              `+${wave.goldDrop}g`,
              `+${wave.itemDropCount} componentes`,
            ];
            if (completedDropName) lootParts.push(`+1 ${completedDropName}`);
            if (droppedSolarCrystal) lootParts.push('✦ CRISTAL SOLAR (+1 mesa)');
            showBanner(
              `${wave.title} derrotado! ${lootParts.join(' · ')}`,
              droppedSolarCrystal ? 4800 : 3600
            );
          } else {
            showBanner(
              `${wave.title} derrotados! +${wave.goldDrop}g e +${wave.itemDropCount} ${
                wave.itemDropCount > 1 ? 'itens' : 'item'
              }.`,
              2600
            );
          }
        } else {
          soundEngine.playDefeat();
          hpLoss = computePlayerDefeatDamage(
            currentHumanHp,
            stageInfo.stage,
            snapshot.enemySurvivors,
            true
          );
          // Still drop 1 consolation component so player isn't locked out of items
          droppedItems.push(BASE_ITEMS[Math.floor(Math.random() * BASE_ITEMS.length)]);
          showBanner(
            wave.isBoss
              ? `${wave.title} venceu (-${hpLoss} HP). +1 componente coletado.`
              : `Guardiões venceram (-${hpLoss} HP). +1 componente coletado.`,
            2600
          );
        }
      } else {
        if (playerWon) {
          soundEngine.playVictory();
          bonusGold += 1;
          showBanner('Vitória na rodada! +1g de recompensa.', 2400);
        } else {
          soundEngine.playDefeat();
          hpLoss = computePlayerDefeatDamage(
            currentHumanHp,
            stageInfo.stage,
            snapshot.enemySurvivors,
            false
          );
          showBanner(
            currentHumanHp <= 50
              ? `Derrota em zona crítica (-${hpLoss} HP).`
              : `Derrota na rodada (-${hpLoss} HP).`,
            2400
          );
        }
      }

      if (droppedItems.length > 0) {
        setInventory((prev) => [...prev, ...droppedItems]);
      }

      // Compute updated streak (PvP rounds affect streak)
      const nextStreak = stageInfo.isPvE
        ? streak
        : playerWon
          ? streak > 0
            ? streak + 1
            : 1
          : streak < 0
            ? streak - 1
            : -1;
      setStreak(nextStreak);

      // Update lobby HP & offscreen AI battles
      const updatedLobbyPre = simulateOffscreenRivalBattles(
        lobby,
        roundNumber,
        stageInfo.isPvE ? null : currentOpponentId,
        stageInfo.isPvE ? null : playerWon,
        Math.max(1, snapshot.playerSurvivors)
      );

      let humanDied = false;
      let computedPlacement: number | null = null;

      const updatedLobby = updatedLobbyPre.map((p) => {
        if (!p.isHuman) return p;
        const nextHp = Math.max(0, p.hp - hpLoss);
        if (nextHp <= 0) humanDied = true;
        return {
          ...p,
          hp: nextHp,
          streak: nextStreak,
          eliminated: nextHp <= 0,
        };
      });

      const aliveRivalsCount = updatedLobby.filter((p) => !p.isHuman && !p.eliminated).length;
      if (humanDied) {
        computedPlacement = aliveRivalsCount + 1;
      } else if (aliveRivalsCount === 0) {
        computedPlacement = 1;
      }

      setLobby(updatedLobby);

      if (computedPlacement !== null) {
        const place = computedPlacement;
        recordSoloRankedOutcome(place, updatedLobby, false);

        roundEndTimeoutRef.current = window.setTimeout(() => {
          setFinalPlacement(place);
          setScreen('GAME_OVER');
        }, 1800);
        return;
      }

      // Schedule next round start (uses live refs so actions during ROUND_END aren't overwritten)
      roundEndTimeoutRef.current = window.setTimeout(() => {
        const nextRound = roundNumber + 1;
        const nextStage = getStageLabel(nextRound);

        const liveGold = goldRef.current;
        const liveLevel = levelRef.current;
        const liveXp = xpRef.current;
        const liveShopLocked = shopLockedRef.current;
        const liveDivine = activeDivineRef.current;

        // Passive income: +5 base + interest (max 5) + streak + victory bonus
        const interest = Math.min(5, Math.floor((liveGold + bonusGold) / 10));
        const streakGold = getStreakBonus(nextStreak);
        const totalIncome = 5 + interest + streakGold + bonusGold;

        const xpRes = applyXpGain(2, liveLevel, liveXp);
        setGold((g) => g + totalIncome);
        setLevel(xpRes.level);
        setXp(xpRes.xp);
        if (xpRes.leveledUp) soundEngine.playLevelUp();

        const evolved = evolveRivalsForRound(updatedLobby, nextRound, difficulty).map((p) =>
          p.isHuman ? { ...p, level: xpRes.level } : p
        );
        setLobby(evolved);

        if (nextStage.isPvE) {
          setCurrentOpponentId(null);
        } else {
          const nextOpp = pickNextOpponent(evolved, currentOpponentId);
          setCurrentOpponentId(nextOpp?.id ?? null);
        }

        if (!liveShopLocked) {
          const triggeredDivine = rollNextShop(
            xpRes.level,
            liveDivine,
            threeStarChampsRef.current,
            unlockedSpecialChampsRef.current
          );
          if (triggeredDivine) soundEngine.playLevelUp();
        } else {
          setShopLocked(false);
        }

        setRoundNumber(nextRound);
        setCombatSnapshot(null);
        setPrepTimeLeft(PREP_SECONDS);
        setPhase('PREP');

        if (nextStage.isBoss) {
          showBanner(
            `CHEFE DO ESTÁGIO ${nextStage.stage} (${nextStage.label}): ${nextStage.pveTitle}! Derrote-o para drops raros e chance de Cristal Solar!`,
            4200
          );
        }
      }, 2100);
    },
    [
      isSpectating,
      spectatedRival,
      spectatorOpponent,
      stageInfo,
      roundNumber,
      streak,
      lobby,
      currentOpponentId,
      difficulty,
      applyXpGain,
      rollNextShop,
      recordSoloRankedOutcome,
      showBanner,
    ]
  );

  // Real-time 60fps Combat RAF Loop
  useEffect(() => {
    if (screen !== 'PLAYING' || phase !== 'COMBAT') return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000) * combatSpeedRef.current;
      lastTime = now;

      const engine = combatEngineRef.current;
      if (!engine) return;

      const snap = engine.step(dt);
      const earnedCombatGold = snap.playerCombatGold - combatGoldSyncedRef.current;
      if (earnedCombatGold > 0) {
        combatGoldSyncedRef.current = snap.playerCombatGold;
        setGold((g) => g + earnedCombatGold);
      }
      setCombatSnapshot({ ...snap });

      if (snap.finished) {
        handleCombatFinished(snap);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, phase, handleCombatFinished]);

  // Keyboard Shortcuts: D = Reroll, F = Buy XP, E = Sell hovered/selected, Space = Fight Now
  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'd') {
        e.preventDefault();
        handleReroll();
      } else if (key === 'f') {
        e.preventDefault();
        handleBuyXp();
      } else if (key === 'e') {
        const targetUid =
          (hoveredUnit?.team === 'player' ? hoveredUnit.uid : null) ?? selectedUnitUid;
        if (targetUid) {
          e.preventDefault();
          handleSellUnit(targetUid);
        }
      } else if (key === 'escape') {
        setSelectedUnitUid(null);
        setSelectedItemIndex(null);
        setRemoverSelected(false);
        setDraggingItemAction(null);
        setItemDragPos(null);
        setScoutingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, handleReroll, handleBuyXp, handleSellUnit, hoveredUnit, selectedUnitUid]);

  const handleLayoutChange = useCallback((layout: HexLayout) => {
    layoutRef.current = layout;
    if (combatEngineRef.current) {
      combatEngineRef.current.updateLayout(layout);
    }
  }, []);

  const inspectedUnit = useMemo(() => {
    if (selectedUnitUid) {
      const u = units.find((x) => x.uid === selectedUnitUid);
      if (u) {
        return {
          uid: u.uid,
          champId: u.champId,
          star: u.star,
          items: u.items,
          team: 'player' as const,
          location: u.location,
          col: u.col,
          row: u.row,
        };
      }
    }
    return null;
  }, [selectedUnitUid, units]);

  // Mandatory Google Login & Nick Gate: blocks entire app until authenticated with Nick
  if (!authReady || !user || !profile || needsNickSetup) {
    return <AuthGateScreen />;
  }

  const isClientNavScreen = (s: GameScreen): s is ClientNavScreen =>
    s === 'TITLE' ||
    s === 'ONLINE_HUB' ||
    s === 'GALLERY' ||
    s === 'HOW_TO_PLAY' ||
    s === 'HISTORY' ||
    s === 'PROFILE';

  if (isClientNavScreen(screen)) {
    const handleNavigateClient = (next: ClientNavScreen) => {
      clearTimers();
      setScreen(next);
    };

    return (
      <div className="h-screen w-screen overflow-hidden bg-[#0B0F1A] text-slate-100 flex flex-col">
        <ClientTopBar
          activeScreen={screen}
          onNavigate={handleNavigateClient}
          onOpenSandbox={() => {
            clearTimers();
            setScreen('SANDBOX');
          }}
        />

        <main className="flex-1 min-h-0 overflow-y-auto">
          {screen === 'TITLE' && (
            <TitleScreen
              difficulty={difficulty}
              onChangeDifficulty={setDifficulty}
              onStartGame={startNewMatch}
              onOpenOnlinePvp={() => handleNavigateClient('ONLINE_HUB')}
              onOpenSandbox={() => {
                clearTimers();
                setScreen('SANDBOX');
              }}
              onOpenProfile={() => handleNavigateClient('PROFILE')}
            />
          )}

          {screen === 'ONLINE_HUB' && (
            <OnlinePvpHub
              onEnterRoom={(code) => {
                setActivePvpRoomCode(code);
                setScreen('ONLINE_PVP');
              }}
            />
          )}

          {screen === 'GALLERY' && <GalleryScreen />}

          {screen === 'HOW_TO_PLAY' && <HowToPlayScreen />}

          {screen === 'HISTORY' && <HistoryScreen localHistory={history} />}

          {screen === 'PROFILE' && <ProfileScreen />}
        </main>
      </div>
    );
  }

  if (screen === 'ONLINE_PVP' && activePvpRoomCode) {
    return (
      <OnlinePvpMatch
        roomCode={activePvpRoomCode}
        onExitToHub={() => {
          setActivePvpRoomCode(null);
          setScreen('ONLINE_HUB');
        }}
      />
    );
  }

  if (screen === 'SANDBOX') {
    return <SandboxArena onExit={() => setScreen('TITLE')} />;
  }

  const equippingItem: ItemId | null =
    draggingItemAction?.kind === 'item'
      ? draggingItemAction.itemId
      : selectedItemIndex !== null
        ? inventory[selectedItemIndex] ?? null
        : null;
  const effectiveRemovingItems =
    draggingItemAction?.kind === 'remover' || removerSelected;
  const interestPreview = Math.min(5, Math.floor(gold / 10));

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0F1A] text-slate-100 flex flex-col">
      {/* Compact Top Match HUD Bar */}
      <header className="h-12 px-4 bg-[#101728] border-b border-slate-800/90 flex items-center justify-between gap-4 shrink-0">
        {/* Left: Brand & Stage */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => {
              clearTimers();
              setScreen('TITLE');
            }}
            className="flex items-center gap-1.5 text-slate-400 hover:text-amber-200 transition-colors cursor-pointer"
            title="Voltar ao Menu Inicial"
          >
            <Home className="w-4 h-4" />
            <span className="font-display text-sm font-bold text-amber-200 whitespace-nowrap shrink-0">
              Runa Tática
            </span>
          </button>

          <div className="h-4 w-px bg-slate-800" />

          <div className="flex items-center gap-2.5 text-xs whitespace-nowrap">
            <span className="font-mono-tabular font-bold text-slate-100">
              Rodada {stageInfo.label}
            </span>
            <span className="text-slate-600">·</span>
            <span
              className={`truncate max-w-[220px] ${
                stageInfo.isBoss ? 'text-amber-300 font-bold' : 'text-slate-300'
              }`}
            >
              {stageInfo.isPvE
                ? stageInfo.pveTitle
                : currentOpponent
                  ? `vs ${currentOpponent.name}`
                  : 'Duelo de Arena'}
            </span>
          </div>
        </div>

        {/* Center: Phase Timer & Immediate Fight CTA */}
        <div className="flex items-center gap-3">
          {phase === 'PREP' ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-400 whitespace-nowrap">
                  Preparação
                </span>
                <span
                  className={`font-mono-tabular text-sm font-bold w-8 text-center ${
                    prepTimeLeft <= 5 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {prepTimeLeft}s
                </span>
              </div>
              <button
                type="button"
                onClick={startCombat}
                className="px-3.5 py-1.5 rounded-md bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" />
                Combater Agora
              </button>
            </>
          ) : phase === 'COMBAT' ? (
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold text-rose-300 whitespace-nowrap">
                Combate em Andamento
              </span>
              <span className="font-mono-tabular text-xs text-slate-400">
                {Math.floor(combatSnapshot?.elapsed ?? 0)}s
              </span>
              <button
                type="button"
                onClick={() => setCombatSpeed((s) => (s === 1 ? 2 : 1))}
                className={`px-2.5 py-1 rounded border text-xs font-mono-tabular font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  combatSpeed === 2
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
              >
                <FastForward className="w-3.5 h-3.5" />
                {combatSpeed}x
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold text-amber-200 whitespace-nowrap">
              Preparando próxima rodada...
            </span>
          )}
        </div>

        {/* Right: HP, Streak, Interest & Mute */}
        <div className="flex items-center gap-4 shrink-0 text-xs font-mono-tabular">
          {totalBonusBoardSlots > 0 && (
            <span
              title={
                divineSecretSlots > 0 && extraBoardSlots > 0
                  ? `Cristal Solar (+${extraBoardSlots}) e Divino Prismático (+${divineSecretSlots}): permite escalar unidades adicionais na mesa`
                  : divineSecretSlots > 0
                    ? 'Divino (7 · Prismático) ativo: +2 espaços de invocação na mesa'
                    : 'Cristal Solar ativo: permite colocar unidades adicionais na mesa e concede +20 em todos os atributos quando equipado'
              }
              className="px-2 py-0.5 rounded border border-yellow-300/60 bg-yellow-400/15 text-yellow-200 font-bold text-[11px] flex items-center gap-1 whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-yellow-300" />
              +{totalBonusBoardSlots} Mesa
            </span>
          )}
          {divineAllThreeStarActive && (
            <span
              title="Panteão Divino ★★★ ativo: gerando +2 de ouro por segundo até o fim da partida"
              className="px-2 py-0.5 rounded border border-amber-400/60 bg-amber-500/20 text-amber-200 font-bold text-[11px] whitespace-nowrap"
            >
              Divino ★★★ +2g/s
            </span>
          )}
          <div className="hidden md:flex items-center gap-3 text-slate-400">
            <span title="Juros acumulados para a próxima rodada (+1g por cada 10g, máx +5g)">
              Juros: <strong className="text-amber-300">+{interestPreview}g</strong>
            </span>
            {streak !== 0 && (
              <span className="flex items-center gap-1 text-slate-300">
                <Flame
                  className={`w-3.5 h-3.5 ${streak > 0 ? 'text-amber-400' : 'text-sky-400'}`}
                />
                {streak > 0 ? `${streak}V` : `${Math.abs(streak)}D`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-bold text-sm">
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500/30" />
            <span
              className={
                (humanPlayer?.hp ?? 100) > 50
                  ? 'text-emerald-400'
                  : (humanPlayer?.hp ?? 100) > 25
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }
            >
              {humanPlayer?.hp ?? 100}
            </span>
          </div>

          {!isSpectating && !humanPlayer?.eliminated && (
            <button
              type="button"
              onClick={() => setShowSurrenderConfirm(true)}
              className="px-2.5 py-1 rounded-md border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Render-se e encerrar sua participação nesta partida"
            >
              <Flag className="w-3.5 h-3.5" />
              Render-se
            </button>
          )}

          {isSpectating && (
            <span className="px-2.5 py-1 rounded-md border border-sky-400/50 bg-sky-500/15 text-sky-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Eye className="w-3.5 h-3.5" />
              Espectador
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              soundEngine.setMuted(next);
            }}
            className="p-1.5 rounded-md border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            aria-label={muted ? 'Ativar som' : 'Silenciar som'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Stage & Round Progression Ruler */}
      <StageRoundRuler
        roundNumber={roundNumber}
        phase={phase}
        prepTimeLeft={phase === 'PREP' ? prepTimeLeft : undefined}
        prepTotalSeconds={PREP_SECONDS}
        showCountdownBar={false}
        matchupText={
          stageInfo.isPvE
            ? stageInfo.pveTitle
            : currentOpponent
              ? `vs ${currentOpponent.name}`
              : 'Duelo de Arena'
        }
      />

      {/* Main 3-Column Tactical Workspace */}
      <div className="flex-1 min-h-0 p-2.5 grid grid-cols-12 gap-2.5 overflow-hidden">
        {/* Left Sidebar: Synergies + Item Tray */}
        <aside className="col-span-3 xl:col-span-2 bg-[#101728]/90 border border-slate-800/90 rounded-lg p-2.5 flex flex-col justify-between gap-3 overflow-y-auto">
          <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
            <SynergyPanel traits={activeTraits} />
          </div>
          <div className="pt-2 border-t border-slate-800/80 shrink-0">
            <ItemTray
              inventory={inventory}
              selectedItemIndex={selectedItemIndex}
              removerSelected={removerSelected}
              draggingAction={draggingItemAction}
              onSelectItem={(idx) => {
                setSelectedItemIndex(idx);
                setRemoverSelected(false);
                if (idx !== null) setSelectedUnitUid(null);
              }}
              onToggleRemover={() => {
                setRemoverSelected((cur) => {
                  const next = !cur;
                  if (next) {
                    setSelectedItemIndex(null);
                    setSelectedUnitUid(null);
                  }
                  return next;
                });
              }}
              onStartItemDrag={(action, clientX, clientY) => {
                if (isSpectating) return;
                setDraggingItemAction(action);
                setItemDragPos({ x: clientX, y: clientY });
                setSelectedUnitUid(null);
              }}
            />
          </div>
        </aside>

        {/* Center: Hex Arena + Bench + Shop Dock */}
        <main className="col-span-6 xl:col-span-8 flex flex-col gap-2 min-h-0 relative">
          <div className="flex-1 min-h-0 relative">
            <HexArenaCanvas
              phase={phase}
              playerBoard={isSpectating ? spectatedBoardAsPlayer : boardUnits}
              enemyPreview={currentEnemyPreview}
              combatSnapshot={combatSnapshot}
              waterSpots={isSpectating ? [] : prepWaterSpots}
              selectedUnitUid={isSpectating ? null : selectedUnitUid}
              draggingUnitUid={isSpectating ? null : draggingUnitUid}
              draggedUnit={
                !isSpectating && draggingUnitUid
                  ? units.find((u) => u.uid === draggingUnitUid) ?? null
                  : null
              }
              equippingItem={isSpectating ? null : equippingItem}
              isRemovingItems={isSpectating ? false : effectiveRemovingItems}
              isDraggingItem={!isSpectating && Boolean(draggingItemAction)}
              gold={gold}
              maxBoardUnits={maxBoardUnits}
              scoutingName={
                isSpectating
                  ? `Assistindo: ${spectatedRival?.name ?? 'Arena'}`
                  : scoutingPlayer?.name ?? null
              }
              mergeFlashCoords={mergeFlashCoords}
              onLayoutChange={handleLayoutChange}
              onHexClick={isSpectating ? () => {} : handleHexClick}
              onUnitSelect={isSpectating ? () => {} : setSelectedUnitUid}
              onStartBoardDrag={(uid) => {
                if (!isSpectating && phase === 'PREP' && !scoutingId) {
                  setDraggingUnitUid(uid);
                }
              }}
              onDropOnHex={(coord) => {
                if (!isSpectating && draggingUnitUid) {
                  moveUnitToHex(draggingUnitUid, coord);
                }
              }}
              onDropItemOnHex={isSpectating ? undefined : handleDropItemOnHex}
              onHoverUnit={setHoveredUnit}
            />

            {/* Contextual Toast Banner */}
            {bannerMessage && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-[#101728]/95 border border-amber-500/45 px-4 py-1.5 rounded-md shadow-xl text-xs font-semibold text-amber-100 whitespace-nowrap">
                {bannerMessage}
              </div>
            )}

            {/* Hover Summary Card (full ability + summarized stats; click opens full UnitInspector) */}
            {hoveredUnit &&
              !draggingUnitUid &&
              !draggingItemAction &&
              hoveredUnit.uid !== selectedUnitUid && (
                <UnitHoverSummaryCard
                  unit={hoveredUnit}
                  activeTraits={activeTraits}
                  onWaterSpot={(() => {
                    if (hoveredUnit.team !== 'player' || hoveredUnit.location === 'bench') {
                      return false;
                    }
                    const boardMatch = boardUnits.find((u) => u.uid === hoveredUnit.uid);
                    return Boolean(
                      boardMatch &&
                        isCoordOnWaterSpot(boardMatch.col, boardMatch.row, activePlayerWaterSpots)
                    );
                  })()}
                  className="absolute top-3 left-3 z-30"
                />
              )}
          </div>

          {isSpectating ? (
            <div className="rounded-lg border border-sky-500/35 bg-[#101728] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                  <Eye className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100 truncate">
                    {spectatorChampionName
                      ? `Partida encerrada · Campeão: ${spectatorChampionName}`
                      : `Assistindo ${spectatedRival?.name ?? 'Arena'} (Nv ${spectatedRival?.level ?? 2} · ${spectatedRival?.hp ?? 0} HP)`}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {spectatorChampionName
                      ? `Você terminou em ${finalPlacement ?? '—'}º Lugar.`
                      : 'Clique em qualquer jogador vivo na lista ao lado para alternar a câmera.'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCombatSpeed((s) => (s === 1 ? 2 : 1))}
                  className="px-3 py-1.5 rounded-md border border-slate-700 bg-[#141D32] text-xs font-mono-tabular font-bold text-amber-200 cursor-pointer"
                >
                  {combatSpeed}x
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('GAME_OVER')}
                  className="px-3.5 py-1.5 rounded-md border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-200 cursor-pointer"
                >
                  Ver Resultado
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearTimers();
                    setScreen('TITLE');
                  }}
                  className="px-3.5 py-1.5 rounded-md bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Menu Inicial
                </button>
              </div>
            </div>
          ) : (
            <ShopDock
              gold={gold}
              level={level}
              xp={xp}
              shop={shop}
              shopLocked={shopLocked}
              benchUnits={benchUnits}
              allOwnedUnits={units}
              selectedUnitUid={selectedUnitUid}
              draggingUnitUid={draggingUnitUid}
              equippingItem={equippingItem}
              isRemovingItems={effectiveRemovingItems}
              isDraggingItem={Boolean(draggingItemAction)}
              phase={phase}
              divineActive={activeDivineBreakpoint >= 2}
              divineRollCounter={divineRollCounter}
              isDivineShop={isDivineShop}
              onBuyChampion={handleBuyChampion}
              onReroll={handleReroll}
              onBuyXp={handleBuyXp}
              onToggleLock={() => setShopLocked((l) => !l)}
              onBenchSlotClick={handleBenchSlotClick}
              onStartBenchDrag={(uid) => setDraggingUnitUid(uid)}
              onDropOnBench={(benchIdx) => {
                if (draggingUnitUid) {
                  moveUnitToBench(draggingUnitUid, benchIdx);
                }
              }}
              onDropItemOnBench={handleDropItemOnBench}
              onSellUnit={handleSellUnit}
              onHoverUnit={setHoveredUnit}
            />
          )}
        </main>

        {/* Right Sidebar: Unit Inspector (when selected) or 8-Player Lobby Standings & Damage Meter */}
        <aside className="col-span-3 xl:col-span-2 bg-[#101728]/90 border border-slate-800/90 rounded-lg p-2.5 overflow-y-auto">
          {inspectedUnit && !isSpectating ? (
            <UnitInspector
              unit={inspectedUnit}
              activeTraits={activeTraits}
              onWaterSpot={
                inspectedUnit.location === 'board' &&
                isCoordOnWaterSpot(inspectedUnit.col, inspectedUnit.row, activePlayerWaterSpots)
              }
              canSell={phase === 'PREP' || inspectedUnit.location === 'bench'}
              onSell={() => handleSellUnit(inspectedUnit.uid)}
              onClose={() => setSelectedUnitUid(null)}
            />
          ) : (
            <RightPanel
              lobby={lobby}
              currentOpponentId={
                isSpectating
                  ? stageInfo.isPvE
                    ? null
                    : spectatorOpponent?.id ?? null
                  : stageInfo.isPvE
                    ? null
                    : currentOpponentId
              }
              scoutingId={isSpectating ? spectatedRival?.id ?? null : scoutingId}
              combatUnits={combatSnapshot?.units ?? []}
              onToggleScout={(id) => {
                if (isSpectating) {
                  if (id) {
                    const target = lobby.find((p) => p.id === id && !p.isHuman && !p.eliminated);
                    if (target) {
                      setSpectatedRivalId(target.id);
                      const other = lobby.find(
                        (p) => !p.isHuman && !p.eliminated && p.id !== target.id
                      );
                      setSpectatorOpponentId(other?.id ?? null);
                    }
                  }
                } else {
                  setScoutingId(id);
                }
              }}
            />
          )}
        </aside>
      </div>

      {/* Floating Drag Ghost for Hold-and-Drag Items & Fixed Item Remover */}
      <ItemDragGhost action={draggingItemAction} pos={itemDragPos} />

      {/* Solo Surrender Confirmation Dialog */}
      {showSurrenderConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl border border-rose-500/40 bg-[#111829] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-300 shrink-0">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-50">
                  Render-se da Partida?
                </h3>
                <p className="text-xs text-slate-400">
                  Você será eliminado agora em{' '}
                  <strong className="text-slate-100">
                    {Math.max(2, lobby.filter((p) => !p.isHuman && !p.eliminated).length + 1)}º Lugar
                  </strong>{' '}
                  (
                  {(() => {
                    const d = computePlacementPointsDelta(
                      Math.max(2, lobby.filter((p) => !p.isHuman && !p.eliminated).length + 1)
                    );
                    return `${d >= 0 ? `+${d}` : d} pts`;
                  })()}
                  ).
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowSurrenderConfirm(false)}
                className="px-4 py-2 rounded-md border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmSoloSurrender}
                className="px-4 py-2 rounded-md bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Confirmar Rendição
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match End Summary Modal */}
      {screen === 'GAME_OVER' && finalPlacement !== null && (
        <MatchEndModal
          placement={finalPlacement}
          stageLabel={stageInfo.label}
          level={level}
          boardUnits={boardUnits}
          activeTraits={activeTraits}
          pointsDelta={matchPointsDelta}
          currentRankPoints={profile.elo}
          surrendered={didSurrender}
          canSpectate={
            !spectatorChampionName &&
            lobby.filter((p) => !p.isHuman && !p.eliminated).length >= 2
          }
          onSpectate={handleStartSoloSpectate}
          onPlayAgain={startNewMatch}
          onReturnTitle={() => {
            clearTimers();
            setScreen('TITLE');
          }}
        />
      )}
    </div>
  );
}
