import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  Flag,
  Flame,
  Heart,
  Home,
  Play,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { computeActiveTraits, generatePvEWave, rollShopChampions } from '../game/aiLobby';
import { soundEngine } from '../game/audio';
import { CombatEngine } from '../game/combatEngine';
import {
  BASE_ITEMS,
  CHAMPION_MAP,
  CHAMPIONS,
  findCraftResult,
  getBenchFullUpgradeSlots,
  getRandomCompletedItem,
  getSellValue,
  getStageLabel,
  ITEMS,
  MAX_PLAYER_LEVEL,
  XP_TO_LEVEL,
} from '../game/data';
import { BOARD_COLS, computeHexLayout, HexLayout } from '../game/hex';
import {
  CombatStateSnapshot,
  HexCoord,
  ItemId,
  RivalUnitBlueprint,
  RoundPhase,
  ShopSlot,
  UnitInstance,
  WaterSpot,
} from '../game/types';
import {
  generateWaterSpotPool,
  getActiveWaterSpots,
  isCoordOnWaterSpot,
} from '../game/unitStats';
import { useAuth } from '../firebase/AuthContext';
import { recordOnlineMatchResult } from '../firebase/profileService';
import {
  closeActiveRoomAsHost,
  hostResolveTournamentRound,
  hostStartCombatRound,
  leaveWaitingPvpRoom,
  MAX_PVP_PLAYERS,
  mirrorOpponentBoard,
  PvpBoardUnit,
  PvpRoomDoc,
  PvpRoomPlayerDoc,
  startPvpTournament,
  submitPlayerCombatReport,
  submitPlayerReady,
  subscribeToPvpRoom,
  subscribeToPvpRoomPlayers,
  surrenderTournamentPlayer,
} from '../firebase/pvpService';
import { computePlacementPointsDelta, formatRankShort } from '../game/ranking';
import { HexArenaCanvas } from './HexArenaCanvas';
import { ActiveItemAction, ItemDragGhost, ItemTray } from './ItemTray';
import { RankBadge } from './RankBadge';
import { ShopDock } from './ShopDock';
import { StageRoundRuler } from './StageRoundRuler';
import { SynergyPanel } from './SynergyPanel';
import {
  HoveredUnitSummaryTarget,
  UnitHoverSummaryCard,
} from './UnitHoverSummaryCard';
import { UnitInspector } from './UnitInspector';

interface OnlinePvpMatchProps {
  roomCode: string;
  onExitToHub: () => void;
}

const PVP_PREP_SECONDS = 30;

let pvpUidCounter = 1;
function makePvpUid(): string {
  pvpUidCounter += 1;
  return `pvp_${pvpUidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

function makePvpShopSlots(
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
        const sorted = [...group].sort((a, b) => {
          if (a.location !== b.location) return a.location === 'board' ? -1 : 1;
          if (a.items.length !== b.items.length) return b.items.length - a.items.length;
          return (a.benchIndex ?? 0) - (b.benchIndex ?? 0);
        });
        const [primary, second, third] = sorted;
        const removeIds = new Set([second.uid, third.uid]);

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
            u.uid === primary.uid ? { ...u, star: newStar, items: combinedItems } : u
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

function createStarterUnits(): UnitInstance[] {
  const starterPool = ['gael', 'vilma', 'charmagon', 'titano', 'ambroz'];
  const s1 = starterPool[Math.floor(Math.random() * starterPool.length)];
  const s2 = starterPool[(starterPool.indexOf(s1) + 1) % starterPool.length];
  return [
    { uid: makePvpUid(), champId: s1, star: 1, items: [], location: 'board', col: 2, row: 5 },
    { uid: makePvpUid(), champId: s2, star: 1, items: [], location: 'board', col: 4, row: 6 },
  ];
}

function pvpBoardToUnitInstances(board: PvpBoardUnit[], prefix: string): UnitInstance[] {
  return board.map((u, idx) => ({
    uid: `${prefix}_${idx}_${u.champId}`,
    champId: u.champId,
    star: u.star,
    items: u.items ?? [],
    location: 'board',
    col: Math.max(0, Math.min(6, Math.round(u.col))),
    row: Math.max(4, Math.min(7, Math.round(u.row))),
  }));
}

export const OnlinePvpMatch: React.FC<OnlinePvpMatchProps> = ({ roomCode, onExitToHub }) => {
  const { authReady, user, profile, setLocalProfile } = useAuth();
  const uid = user?.uid ?? '';

  // Room & 8-Player Sync State
  const [room, setRoom] = useState<PvpRoomDoc | null>(null);
  const [players, setPlayers] = useState<PvpRoomPlayerDoc[]>([]);
  const [roomMissing, setRoomMissing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [startingMatch, setStartingMatch] = useState(false);
  const [submittingReady, setSubmittingReady] = useState(false);
  const [leavingRoom, setLeavingRoom] = useState(false);
  const [scoutingPlayerId, setScoutingPlayerId] = useState<string | null>(null);
  const [eloDeltaResult, setEloDeltaResult] = useState<number | null>(null);
  const [showSurrenderConfirm, setShowSurrenderConfirm] = useState(false);
  const [surrendering, setSurrendering] = useState(false);
  const [didSurrender, setDidSurrender] = useState(false);
  const [isSpectating, setIsSpectating] = useState(false);
  const [spectatedPlayerId, setSpectatedPlayerId] = useState<string | null>(null);

  // Local Tactician State
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [prepClock, setPrepClock] = useState<{ round: number; secondsLeft: number }>({
    round: 0,
    secondsLeft: PVP_PREP_SECONDS,
  });
  const [gold, setGold] = useState(8);
  const [level, setLevel] = useState(2);
  const [xp, setXp] = useState(0);
  const [units, setUnits] = useState<UnitInstance[]>(() => createStarterUnits());
  const [inventory, setInventory] = useState<ItemId[]>(() => [
    BASE_ITEMS[Math.floor(Math.random() * BASE_ITEMS.length)],
  ]);
  const [shop, setShop] = useState<ShopSlot[]>(() => makePvpShopSlots(2, false));
  const [shopLocked, setShopLocked] = useState(false);
  const [divineRollCounter, setDivineRollCounter] = useState(0);
  const [isDivineShop, setIsDivineShop] = useState(false);
  const [divineAllThreeStarActive, setDivineAllThreeStarActive] = useState(false);
  const [unlockedSpecialChamps, setUnlockedSpecialChamps] = useState<Set<string>>(() => new Set());
  const [waterSpotPool] = useState<HexCoord[]>(() => generateWaterSpotPool('player'));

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

  // Refs for clean async & RAF coordination
  const layoutRef = useRef<HexLayout>(computeHexLayout(820, 520));
  const combatEngineRef = useRef<CombatEngine | null>(null);
  const combatGoldSyncedRef = useRef(0);
  const bannerTimeoutRef = useRef<number | null>(null);
  const divineRollCounterRef = useRef(0);
  const unlockedSpecialChampsRef = useRef<Set<string>>(new Set());
  const processedPrepRoundRef = useRef(0);
  const prepDeadlineRoundRef = useRef(0);
  const prepDeadlineMsRef = useRef(0);
  const startedCombatRoundRef = useRef(0);
  const startedSpectatorKeyRef = useRef('');
  const reportedCombatRoundRef = useRef(0);
  const hostTriggeredCombatRoundRef = useRef(0);
  const hostTriggeredResolveRoundRef = useRef(0);
  const resultRecordedRef = useRef(false);
  const roomRef = useRef<PvpRoomDoc | null>(null);
  const playersRef = useRef<PvpRoomPlayerDoc[]>([]);
  const unitsRef = useRef(units);
  const goldRef = useRef(gold);
  const levelRef = useRef(level);
  const xpRef = useRef(xp);
  const shopLockedRef = useRef(shopLocked);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);
  useEffect(() => {
    playersRef.current = players;
  }, [players]);
  useEffect(() => {
    unitsRef.current = units;
  }, [units]);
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

  const showBanner = useCallback((msg: string, duration = 2800) => {
    setBannerMessage(msg);
    if (bannerTimeoutRef.current) window.clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = window.setTimeout(() => {
      setBannerMessage(null);
    }, duration);
  }, []);

  // Subscribe to live Firestore room + 8-player subcollection
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubRoom = subscribeToPvpRoom(roomCode, (docData) => {
      if (!docData) {
        setRoomMissing(true);
        setRoom(null);
        return;
      }
      setRoomMissing(false);
      setRoom(docData);
    });
    const unsubPlayers = subscribeToPvpRoomPlayers(roomCode, (list) => {
      setPlayers(list);
    });
    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [authReady, uid, roomCode]);

  const isHost = Boolean(room && uid && room.hostUid === uid);
  const myPlayer = useMemo(
    () => players.find((p) => p.playerId === uid) ?? null,
    [players, uid]
  );
  const myReady = Boolean(room && myPlayer && myPlayer.readyRound >= room.round);
  const myEliminated = Boolean(myPlayer?.eliminated);
  const myHp = myPlayer?.hp ?? 100;
  const myStreak = myPlayer?.streak ?? 0;

  const roundNumber = room?.round ?? 1;
  const stageInfo = useMemo(() => getStageLabel(roundNumber), [roundNumber]);

  const humanPlayers = useMemo(() => players.filter((p) => !p.isBot), [players]);
  const alivePlayers = useMemo(() => players.filter((p) => !p.eliminated), [players]);
  const aliveHumans = useMemo(
    () => players.filter((p) => !p.isBot && !p.eliminated),
    [players]
  );

  const sortedStandings = useMemo(() => {
    return [...players].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (!a.eliminated) return b.hp - a.hp || a.nick.localeCompare(b.nick);
      return (a.placement || 9) - (b.placement || 9);
    });
  }, [players]);

  // Identify current matchup opponent for this player (on PvP rounds)
  const myMatchup = useMemo(() => {
    if (!room || !uid || stageInfo.isPvE) return null;
    const pair = room.pairings.find((p) => p.p1Id === uid || (!p.isGhost && p.p2Id === uid));
    if (!pair) return null;
    const oppId = pair.p1Id === uid ? pair.p2Id : pair.p1Id;
    const opponent = players.find((p) => p.playerId === oppId) ?? null;
    return opponent ? { opponent, isGhost: pair.isGhost } : null;
  }, [room, uid, stageInfo.isPvE, players]);

  const scoutingPlayer = useMemo(
    () => (scoutingPlayerId ? players.find((p) => p.playerId === scoutingPlayerId) ?? null : null),
    [scoutingPlayerId, players]
  );

  // Spectator target (defaults to top alive player if current target is eliminated or unset)
  const spectatedPlayer = useMemo(() => {
    if (!isSpectating) return null;
    const chosen = spectatedPlayerId
      ? alivePlayers.find((p) => p.playerId === spectatedPlayerId) ?? null
      : null;
    if (chosen) return chosen;
    return sortedStandings.find((p) => !p.eliminated) ?? null;
  }, [isSpectating, spectatedPlayerId, alivePlayers, sortedStandings]);

  useEffect(() => {
    if (!isSpectating) return;
    if (spectatedPlayer && spectatedPlayer.playerId !== spectatedPlayerId) {
      setSpectatedPlayerId(spectatedPlayer.playerId);
    }
  }, [isSpectating, spectatedPlayer, spectatedPlayerId]);

  const spectatedMatchup = useMemo(() => {
    if (!room || !spectatedPlayer || stageInfo.isPvE) return null;
    const pair = room.pairings.find(
      (p) => p.p1Id === spectatedPlayer.playerId || (!p.isGhost && p.p2Id === spectatedPlayer.playerId)
    );
    if (!pair) return null;
    const oppId = pair.p1Id === spectatedPlayer.playerId ? pair.p2Id : pair.p1Id;
    const opponent = players.find((p) => p.playerId === oppId) ?? null;
    return opponent ? { opponent, isGhost: pair.isGhost } : null;
  }, [room, spectatedPlayer, stageInfo.isPvE, players]);

  const spectatedBoardUnits = useMemo<UnitInstance[]>(() => {
    if (!spectatedPlayer) return [];
    return pvpBoardToUnitInstances(spectatedPlayer.board, `spec_${spectatedPlayer.playerId}`);
  }, [spectatedPlayer]);

  const spectatedActiveTraits = useMemo(
    () => computeActiveTraits(spectatedBoardUnits.map((u) => u.champId)),
    [spectatedBoardUnits]
  );

  const localPhase: RoundPhase =
    room?.status === 'combat' ? 'COMBAT' : room?.status === 'finished' ? 'ROUND_END' : 'PREP';

  const prepTimeLeft =
    room?.status === 'prep' && prepClock.round === room.round
      ? prepClock.secondsLeft
      : PVP_PREP_SECONDS;
  const isPrepClockExpired = Boolean(
    room?.status === 'prep' &&
      prepClock.round === room.round &&
      prepClock.secondsLeft === 0
  );

  const canEditBoard =
    room?.status === 'prep' &&
    !isPrepClockExpired &&
    !myReady &&
    !myEliminated &&
    !scoutingPlayer &&
    !isSpectating;

  // Derived board / synergy / cap state
  const boardUnits = useMemo(() => units.filter((u) => u.location === 'board'), [units]);
  const benchUnits = useMemo(() => units.filter((u) => u.location === 'bench'), [units]);

  const threeStarChampIds = useMemo(() => {
    const maxed = new Set<string>();
    for (const u of units) {
      if (u.star === 3) maxed.add(u.champId);
    }
    return maxed;
  }, [units]);

  const activeTraits = useMemo(
    () => computeActiveTraits(boardUnits.map((u) => u.champId)),
    [boardUnits]
  );

  const activeDivineBreakpoint = useMemo(() => {
    const d = activeTraits.find((t) => t.trait.id === 'divino');
    return d ? d.activeBreakpoint : 0;
  }, [activeTraits]);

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
    if (scoutingPlayer) return [];
    return activePlayerWaterSpots.map((s) => ({ ...s, team: 'player' }));
  }, [scoutingPlayer, activePlayerWaterSpots]);

  const enemyPreviewUnits = useMemo<RivalUnitBlueprint[]>(() => {
    if (isSpectating && spectatedPlayer) {
      if (stageInfo.isPvE) {
        return generatePvEWave(roundNumber).units;
      }
      if (spectatedMatchup) {
        return mirrorOpponentBoard(
          spectatedMatchup.opponent.board,
          `spec_opp_${spectatedMatchup.opponent.playerId}`
        );
      }
      return [];
    }
    if (scoutingPlayer) {
      return mirrorOpponentBoard(scoutingPlayer.board, `scout_${scoutingPlayer.playerId}`);
    }
    if (stageInfo.isPvE) {
      return generatePvEWave(roundNumber).units;
    }
    if (myMatchup) {
      return mirrorOpponentBoard(myMatchup.opponent.board, `opp_${myMatchup.opponent.playerId}`);
    }
    return [];
  }, [
    isSpectating,
    spectatedPlayer,
    spectatedMatchup,
    scoutingPlayer,
    stageInfo.isPvE,
    roundNumber,
    myMatchup,
  ]);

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
          const nextSlots = makePvpShopSlots(targetLevel, true, excludedChampIds, unlockedSpecial);
          const hasDivineSlot = nextSlots.some(
            (s) => s.champId && CHAMPION_MAP[s.champId]?.traits.includes('divino')
          );
          setIsDivineShop(hasDivineSlot);
          setShop(nextSlots);
          if (hasDivineSlot) {
            showBanner('Loja Divina ativada! Todas as peças da loja são Divino.', 3000);
          }
          return hasDivineSlot;
        }
        divineRollCounterRef.current = nextCount;
        setDivineRollCounter(nextCount);
        setIsDivineShop(false);
        setShop(makePvpShopSlots(targetLevel, false, excludedChampIds, unlockedSpecial));
        return false;
      }

      setIsDivineShop(false);
      setShop(makePvpShopSlots(targetLevel, false, excludedChampIds, unlockedSpecial));
      return false;
    },
    [showBanner]
  );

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
          uid: makePvpUid(),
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
              uid: makePvpUid(),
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

  // Sombrio 2 & 4 extra summon effects
  useEffect(() => {
    if (!room || room.status === 'waiting' || room.status === 'finished' || myEliminated) return;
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

    if (needsGangnyr) summonExtraUnit('gangnyr', 2);
    if (needsBarelio) summonExtraUnit('barelio', 3);

    soundEngine.playMerge(needsBarelio ? 3 : 2);
    showBanner(
      needsBarelio
        ? 'Sombrio 4 ativado! Barelio surgiu na mesa (espaço extra) e agora está na loja!'
        : 'Sombrio 2 ativado! Gangnyr surgiu na mesa (espaço extra) e agora está na loja!',
      4200
    );
  }, [room, myEliminated, activeSombrioCount, unlockedSpecialChamps, summonExtraUnit, showBanner]);

  // Divino all-3★ secret Kaliel summon + gold passive
  const allDivineChampIds = useMemo(
    () => CHAMPIONS.filter((c) => c.traits.includes('divino') && !c.requiresUnlock).map((c) => c.id),
    []
  );

  useEffect(() => {
    if (!room || room.status === 'waiting' || room.status === 'finished' || myEliminated) return;
    if (divineAllThreeStarActive || allDivineChampIds.length === 0) return;
    if (!allDivineChampIds.every((id) => threeStarChampIds.has(id))) return;

    setDivineAllThreeStarActive(true);
    setGold((g) => g + 50);

    const nextUnlocked = new Set(unlockedSpecialChampsRef.current);
    nextUnlocked.add('kaliel');
    unlockedSpecialChampsRef.current = nextUnlocked;
    setUnlockedSpecialChamps(nextUnlocked);

    summonExtraUnit('kaliel', 3);
    soundEngine.playMerge(3);
    showBanner(
      'Panteão Divino ★★★ Completo! +50g, +2g/s e Kaliel (Tier 5 · espaço extra) surgiu na mesa!',
      5200
    );
  }, [room, myEliminated, divineAllThreeStarActive, allDivineChampIds, threeStarChampIds, summonExtraUnit, showBanner]);

  useEffect(() => {
    if (!room || room.status === 'waiting' || room.status === 'finished' || myEliminated || !divineAllThreeStarActive)
      return;
    const id = window.setInterval(() => setGold((g) => g + 2), 1000);
    return () => window.clearInterval(id);
  }, [room, myEliminated, divineAllThreeStarActive]);

  // Secret effect: each unit equipped with 3x Cristal Solar simultaneously generates +1g/s during PREP
  const tripleSolarUnitsCount = useMemo(
    () => units.filter((u) => u.items.filter((id) => id === 'cristal_solar').length >= 3).length,
    [units]
  );

  useEffect(() => {
    if (!room || room.status !== 'prep' || myEliminated || tripleSolarUnitsCount <= 0) return;
    const id = window.setInterval(() => setGold((g) => g + tripleSolarUnitsCount), 1000);
    return () => window.clearInterval(id);
  }, [room, myEliminated, tripleSolarUnitsCount]);

  const applyXpGain = useCallback(
    (amount: number, currentLvl: number, currentXp: number) => {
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

  // Sync round transitions whenever room enters a new PREP round
  useEffect(() => {
    if (!room || room.status !== 'prep' || !myPlayer) return;
    if (room.round <= processedPrepRoundRef.current) return;

    processedPrepRoundRef.current = room.round;
    combatEngineRef.current = null;
    setCombatSnapshot(null);
    setScoutingPlayerId(null);
    setSelectedUnitUid(null);
    setDraggingUnitUid(null);
    setSelectedItemIndex(null);
    setRemoverSelected(false);
    setDraggingItemAction(null);
    setItemDragPos(null);

    if (room.round === 1) {
      showBanner(
        `Estágio ${stageInfo.label} · ${stageInfo.isPvE ? stageInfo.pveTitle : 'Organização'} · 30s para posicionar sua equipe!`,
        3600
      );
      return;
    }

    if (myPlayer.eliminated) return;

    const liveGold = goldRef.current;
    const interest = Math.min(5, Math.floor(liveGold / 10));
    const streakBonus = getStreakBonus(myPlayer.streak);
    const winBonus = myPlayer.lastRoundResult === 'win' ? 1 : 0;
    const totalIncome = 5 + interest + streakBonus + winBonus;
    setGold((g) => g + totalIncome);

    const xpRes = applyXpGain(2, levelRef.current, xpRef.current);
    setLevel(xpRes.level);
    setXp(xpRes.xp);
    if (xpRes.leveledUp) soundEngine.playLevelUp();

    if (!shopLockedRef.current) {
      rollNextShop(
        xpRes.level,
        activeDivineBreakpoint,
        threeStarChampIds,
        unlockedSpecialChampsRef.current
      );
    } else {
      setShopLocked(false);
    }

    if (myPlayer.lastRoundResult === 'win') {
      soundEngine.playVictory();
      showBanner(`Vitória na rodada anterior! +${totalIncome}g · Estágio ${stageInfo.label}`, 3400);
    } else if (myPlayer.lastRoundResult === 'loss') {
      soundEngine.playDefeat();
      showBanner(
        `Derrota (-${myPlayer.lastRoundDamage} HP) · +${totalIncome}g · Estágio ${stageInfo.label}`,
        3400
      );
    } else {
      showBanner(`Estágio ${stageInfo.label} · +${totalIncome}g`, 3000);
    }
  }, [
    room,
    myPlayer,
    stageInfo,
    applyXpGain,
    rollNextShop,
    activeDivineBreakpoint,
    threeStarChampIds,
    showBanner,
  ]);

  // Strict 30-second synchronized prep clock for EVERY online round (cannot be skipped or accelerated)
  useEffect(() => {
    if (!room || room.status !== 'prep') return;
    const activeRound = room.round;

    if (prepDeadlineRoundRef.current !== activeRound) {
      prepDeadlineRoundRef.current = activeRound;
      const nowMs = Date.now();
      const serverStartMs = room.updatedAt?.toMillis?.();
      // Only adopt server timestamp if fresh (0..8s ago) so stale pending-write timestamps or client clock skew never truncate prep time
      const elapsedFromServer =
        typeof serverStartMs === 'number' ? nowMs - serverStartMs : Number.NaN;
      const startMs =
        elapsedFromServer >= 0 && elapsedFromServer <= 8000 ? serverStartMs! : nowMs;
      prepDeadlineMsRef.current = startMs + PVP_PREP_SECONDS * 1000;
      setPrepClock({ round: activeRound, secondsLeft: PVP_PREP_SECONDS });
    }

    const updateCountdown = () => {
      const remaining = Math.max(0, Math.ceil((prepDeadlineMsRef.current - Date.now()) / 1000));
      setPrepClock((prev) =>
        prev.round === activeRound && prev.secondsLeft === remaining
          ? prev
          : { round: activeRound, secondsLeft: remaining }
      );
    };

    updateCountdown();
    const id = window.setInterval(updateCountdown, 250);
    return () => window.clearInterval(id);
  }, [room?.status, room?.round]);

  // HOST EFFECT 1: Strictly wait full 30s (isPrepClockExpired === true) before starting COMBAT
  useEffect(() => {
    if (!isHost || !room || room.status !== 'prep') return;
    if (hostTriggeredCombatRoundRef.current === room.round) return;
    if (!isPrepClockExpired) return;
    if (prepDeadlineRoundRef.current !== room.round) return;
    if (Date.now() < prepDeadlineMsRef.current - 50) return;

    const roundToStart = room.round;

    const triggerStart = () => {
      const latestRoom = roomRef.current;
      if (!latestRoom || latestRoom.status !== 'prep' || latestRoom.round !== roundToStart) return;
      if (hostTriggeredCombatRoundRef.current === roundToStart) return;
      hostTriggeredCombatRoundRef.current = roundToStart;
      const latestAlive = playersRef.current.filter((p) => !p.eliminated);
      void hostStartCombatRound(roomCode, roundToStart, latestAlive).catch((err) => {
        console.error('Failed to start combat round:', err);
        if (hostTriggeredCombatRoundRef.current === roundToStart) {
          hostTriggeredCombatRoundRef.current = 0;
        }
      });
    };

    if (aliveHumans.length === 0) {
      if (!isSpectating || alivePlayers.length <= 1) return;
      triggerStart();
      return;
    }

    const allSubmitted = aliveHumans.every((p) => p.readyRound >= room.round);
    if (allSubmitted) {
      triggerStart();
      return;
    }

    // Grace timeout after 30s expires so a disconnected player never stalls the lobby
    const graceTimer = window.setTimeout(triggerStart, 3500);
    return () => window.clearTimeout(graceTimer);
  }, [isHost, room, isPrepClockExpired, aliveHumans, alivePlayers, isSpectating, roomCode]);

  // HOST EFFECT 2: When all alive humans have reported combat done for room.round, reconcile round
  // NOTE: Never cancel the post-combat resolve timer when Firestore sends server-timestamp snapshots!
  useEffect(() => {
    if (!isHost || !room || room.status !== 'combat') return;
    if (aliveHumans.length === 0) return;
    if (hostTriggeredResolveRoundRef.current === room.round) return;

    const allDone = aliveHumans.every((p) => p.combatDoneRound >= room.round);
    if (!allDone) return;

    const roundToResolve = room.round;
    hostTriggeredResolveRoundRef.current = roundToResolve;

    window.setTimeout(() => {
      const latestRoom = roomRef.current;
      if (!latestRoom || latestRoom.status !== 'combat' || latestRoom.round !== roundToResolve) {
        return;
      }
      void hostResolveTournamentRound(
        roomCode,
        roundToResolve,
        playersRef.current,
        latestRoom.pairings
      ).catch((err) => {
        console.error('Failed to resolve online combat round:', err);
        if (hostTriggeredResolveRoundRef.current === roundToResolve) {
          hostTriggeredResolveRoundRef.current = 0;
        }
      });
    }, 900);
  }, [isHost, room, aliveHumans, roomCode]);

  // HOST EFFECT 2B: Failsafe timeout (65s max combat) so a disconnected guest can never freeze the room
  useEffect(() => {
    if (!isHost || !room || room.status !== 'combat') return;
    const roundToWatch = room.round;
    const failsafe = window.setTimeout(() => {
      const latestRoom = roomRef.current;
      if (!latestRoom || latestRoom.status !== 'combat' || latestRoom.round !== roundToWatch) {
        return;
      }
      if (hostTriggeredResolveRoundRef.current === roundToWatch) return;
      hostTriggeredResolveRoundRef.current = roundToWatch;
      void hostResolveTournamentRound(
        roomCode,
        roundToWatch,
        playersRef.current,
        latestRoom.pairings
      ).catch((err) => {
        console.error('Failsafe round resolve failed:', err);
        if (hostTriggeredResolveRoundRef.current === roundToWatch) {
          hostTriggeredResolveRoundRef.current = 0;
        }
      });
    }, 65000);
    return () => window.clearTimeout(failsafe);
  }, [isHost, room?.status, room?.round, roomCode]);

  // Auto-submit board strictly when the 30-second timer finishes (auto-deploys spare bench units first)
  const autoSubmitBoardForRound = useCallback(async () => {
    if (!room || !uid || room.status !== 'prep' || myReady || myEliminated || submittingReady)
      return;
    setSubmittingReady(true);
    setSelectedUnitUid(null);
    setDraggingUnitUid(null);
    setSelectedItemIndex(null);
    setRemoverSelected(false);
    setDraggingItemAction(null);
    setItemDragPos(null);
    setScoutingPlayerId(null);

    let nextUnits = [...unitsRef.current];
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

    try {
      await submitPlayerReady(roomCode, uid, onBoard, levelRef.current, room.round);
    } catch (err) {
      console.error('Failed to auto-submit PvP board:', err);
      showBanner('Erro ao sincronizar tabuleiro. Tentando novamente...');
    } finally {
      setSubmittingReady(false);
    }
  }, [room, uid, myReady, myEliminated, submittingReady, maxBoardUnits, roomCode, showBanner]);

  useEffect(() => {
    if (
      room?.status === 'prep' &&
      isPrepClockExpired &&
      prepDeadlineRoundRef.current === room.round &&
      Date.now() >= prepDeadlineMsRef.current - 50 &&
      !myReady &&
      !myEliminated
    ) {
      void autoSubmitBoardForRound();
    }
  }, [room, isPrepClockExpired, myReady, myEliminated, autoSubmitBoardForRound]);

  // Launch synchronized real-time combat whenever room enters 'combat'
  useEffect(() => {
    if (!room || room.status !== 'combat' || !uid || myEliminated) return;
    if (startedCombatRoundRef.current === room.round) return;

    startedCombatRoundRef.current = room.round;
    setSelectedUnitUid(null);
    setDraggingUnitUid(null);
    setSelectedItemIndex(null);
    setRemoverSelected(false);
    setDraggingItemAction(null);
    setItemDragPos(null);
    setScoutingPlayerId(null);

    const myBoardNow = unitsRef.current.filter((u) => u.location === 'board');
    let enemies: RivalUnitBlueprint[] = [];

    if (stageInfo.isPvE) {
      enemies = generatePvEWave(room.round).units;
    } else if (myMatchup) {
      enemies = mirrorOpponentBoard(myMatchup.opponent.board, `r${room.round}_opp`);
    }

    const engine = new CombatEngine(myBoardNow, enemies, layoutRef.current, {
      player: waterSpotPool,
    });
    combatEngineRef.current = engine;
    combatGoldSyncedRef.current = 0;
    setCombatSnapshot(engine.getSnapshot());
    soundEngine.playCombatStart();
  }, [room, uid, myEliminated, stageInfo.isPvE, myMatchup, waterSpotPool]);

  // 60fps Combat RAF loop (strictly 1x real-time speed in Online PvP)
  useEffect(() => {
    const activeStatus = room?.status;
    const activeRound = room?.round ?? 0;
    if (activeStatus !== 'combat' || !activeRound || !uid || myEliminated) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const engine = combatEngineRef.current;
      if (!engine) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const snap = engine.step(dt);
      const earnedCombatGold = snap.playerCombatGold - combatGoldSyncedRef.current;
      if (earnedCombatGold > 0) {
        combatGoldSyncedRef.current = snap.playerCombatGold;
        setGold((g) => g + earnedCombatGold);
      }
      setCombatSnapshot({ ...snap });

      if (snap.finished) {
        if (reportedCombatRoundRef.current !== activeRound) {
          reportedCombatRoundRef.current = activeRound;
          const won = snap.winner === 'player';
          const survivors = won ? Math.max(1, snap.playerSurvivors) : Math.max(1, snap.enemySurvivors);

          // Grant PvE monster & Stage Boss drops immediately on victory!
          if (stageInfo.isPvE && won) {
            const wave = generatePvEWave(activeRound);
            const drops: ItemId[] = [];
            for (let i = 0; i < wave.itemDropCount; i++) {
              if (wave.completedItemChance > 0 && Math.random() < wave.completedItemChance) {
                drops.push(getRandomCompletedItem());
              } else {
                drops.push(BASE_ITEMS[Math.floor(Math.random() * BASE_ITEMS.length)]);
              }
            }
            let gotSolarCrystal = false;
            if (wave.solarCrystalChance > 0 && Math.random() < wave.solarCrystalChance) {
              drops.push('cristal_solar');
              gotSolarCrystal = true;
            }
            if (drops.length > 0) {
              setInventory((prev) => [...prev, ...drops]);
            }
            if (wave.goldDrop > 0) {
              setGold((g) => g + wave.goldDrop);
            }
            if (gotSolarCrystal) {
              soundEngine.playMerge(3);
              showBanner(
                `CHEFE DERROTADO! Você obteve um CRISTAL SOLAR (+20 atributos e +1 espaço) e +${wave.goldDrop}g!`,
                4600
              );
            } else {
              showBanner(
                `${wave.isBoss ? 'Chefe derrotado!' : 'Onda vencida!'} +${wave.goldDrop}g e +${drops.length} item(ns).`,
                3200
              );
            }
          }

          void submitPlayerCombatReport(roomCode, uid, activeRound, won, survivors).catch((err) => {
            console.error('Failed to report combat result:', err);
            if (reportedCombatRoundRef.current === activeRound) {
              reportedCombatRoundRef.current = 0;
            }
          });
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [room?.status, room?.round, uid, myEliminated, stageInfo.isPvE, roomCode, showBanner]);

  // SPECTATOR COMBAT LAUNCH: Simulate watched player's battle live during COMBAT
  useEffect(() => {
    if (!room || room.status !== 'combat' || !myEliminated || !isSpectating || !spectatedPlayer) {
      return;
    }
    const specKey = `${room.round}:${spectatedPlayer.playerId}`;
    if (startedSpectatorKeyRef.current === specKey) return;
    startedSpectatorKeyRef.current = specKey;

    let enemies: RivalUnitBlueprint[] = [];
    if (stageInfo.isPvE) {
      enemies = generatePvEWave(room.round).units;
    } else if (spectatedMatchup) {
      enemies = mirrorOpponentBoard(
        spectatedMatchup.opponent.board,
        `spec_r${room.round}_opp`
      );
    }

    const engine = new CombatEngine(spectatedBoardUnits, enemies, layoutRef.current, {
      player: waterSpotPool,
    });
    combatEngineRef.current = engine;
    setCombatSnapshot(engine.getSnapshot());
    soundEngine.playCombatStart();
  }, [
    room,
    myEliminated,
    isSpectating,
    spectatedPlayer,
    spectatedMatchup,
    spectatedBoardUnits,
    stageInfo.isPvE,
    waterSpotPool,
  ]);

  // SPECTATOR 60fps RAF LOOP (also advances bot-only combat rounds when host is spectating)
  useEffect(() => {
    const activeStatus = room?.status;
    const activeRound = room?.round ?? 0;
    if (activeStatus !== 'combat' || !activeRound || !myEliminated || !isSpectating) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const engine = combatEngineRef.current;
      if (!engine) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const snap = engine.step(dt);
      setCombatSnapshot({ ...snap });

      if (snap.finished) {
        const latestHumansAlive = playersRef.current.filter((p) => !p.isBot && !p.eliminated).length;
        if (
          isHost &&
          latestHumansAlive === 0 &&
          hostTriggeredResolveRoundRef.current !== activeRound
        ) {
          hostTriggeredResolveRoundRef.current = activeRound;
          window.setTimeout(() => {
            const latestRoom = roomRef.current;
            if (!latestRoom || latestRoom.status !== 'combat' || latestRoom.round !== activeRound) {
              return;
            }
            void hostResolveTournamentRound(
              roomCode,
              activeRound,
              playersRef.current,
              latestRoom.pairings
            ).catch((err) => {
              console.error('Spectator bot round resolve failed:', err);
              if (hostTriggeredResolveRoundRef.current === activeRound) {
                hostTriggeredResolveRoundRef.current = 0;
              }
            });
          }, 900);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [room?.status, room?.round, myEliminated, isSpectating, isHost, roomCode]);

  // Clear spectator combat snapshot cleanly on new prep round
  useEffect(() => {
    if (room?.status === 'prep') {
      startedSpectatorKeyRef.current = '';
    }
  }, [room?.status, room?.round]);

  // Persist online match outcome & ranked points once when player is eliminated OR room finishes
  const myFinalPlacement = useMemo(() => {
    if (!myPlayer) return null;
    if (myPlayer.placement > 0) return myPlayer.placement;
    if (room?.status === 'finished') {
      const idx = sortedStandings.findIndex((p) => p.playerId === uid);
      return idx >= 0 ? idx + 1 : 8;
    }
    return null;
  }, [myPlayer, room, sortedStandings, uid]);

  const isMatchResultReady = Boolean(
    room && room.status !== 'waiting' && (room.status === 'finished' || myEliminated)
  );

  const canSpectateOnline = Boolean(
    myEliminated && room && room.status !== 'finished' && alivePlayers.length >= 2
  );

  const showResultModal = Boolean(
    isMatchResultReady && (!isSpectating || room?.status === 'finished')
  );

  useEffect(() => {
    if (!isMatchResultReady || !room || !profile || !uid || !myFinalPlacement) return;
    if (resultRecordedRef.current) return;

    resultRecordedRef.current = true;
    const topSyn =
      activeTraits.find((t) => t.activeTier !== 'none')?.trait.name ?? 'Formação Livre';
    const winnerName =
      room.winnerName || sortedStandings[0]?.nick || profile.nickname;

    if (myFinalPlacement <= 4) {
      soundEngine.playVictory();
    } else {
      soundEngine.playDefeat();
    }

    void recordOnlineMatchResult(profile, {
      roomCode: room.roomCode,
      placement: myFinalPlacement,
      humanPlayers: Math.max(1, humanPlayers.length),
      winnerName,
      roundsPlayed: room.round,
      finalHp: myHp,
      topSynergy: topSyn,
    })
      .then(({ updatedProfile, eloDelta }) => {
        setLocalProfile(updatedProfile);
        setEloDeltaResult(eloDelta);
      })
      .catch((err) => {
        console.error('Failed to persist online tournament outcome:', err);
      });
  }, [
    isMatchResultReady,
    room,
    profile,
    uid,
    myFinalPlacement,
    activeTraits,
    sortedStandings,
    humanPlayers.length,
    myHp,
    setLocalProfile,
  ]);

  // Global pointerup to cancel drag cleanly
  useEffect(() => {
    if (!draggingUnitUid) return;
    const handleUp = () => setDraggingUnitUid(null);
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

  // Shop / Economy / Board handlers
  const handleBuyXp = useCallback(() => {
    if (gold < 4 || level >= MAX_PLAYER_LEVEL || myEliminated) return;
    setGold((g) => g - 4);
    const res = applyXpGain(4, level, xp);
    setLevel(res.level);
    setXp(res.xp);
    if (res.leveledUp) {
      soundEngine.playLevelUp();
      showBanner(`Nível ${res.level} alcançado! Capacidade: ${res.level + totalBonusBoardSlots}.`);
    } else {
      soundEngine.playBuy();
    }
  }, [gold, level, xp, myEliminated, totalBonusBoardSlots, applyXpGain, showBanner]);

  const handleReroll = useCallback(() => {
    if (gold < 2 || myEliminated) return;
    setGold((g) => g - 2);
    const triggeredDivine = rollNextShop(
      level,
      activeDivineBreakpoint,
      threeStarChampIds,
      unlockedSpecialChamps
    );
    setShopLocked(false);
    if (triggeredDivine) soundEngine.playLevelUp();
    else soundEngine.playReroll();
  }, [
    gold,
    myEliminated,
    level,
    activeDivineBreakpoint,
    threeStarChampIds,
    unlockedSpecialChamps,
    rollNextShop,
  ]);

  const handleBuyChampion = useCallback(
    (slotIndex: number) => {
      if (myEliminated) return;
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
        uid: makePvpUid(),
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
          if (s.champId && newlyMaxedThreeStar.has(s.champId)) return { ...s, champId: null };
          return s;
        })
      );
      setUnits(mergeResult.units);
      setInventory(mergeResult.inventory);

      if (mergeResult.merges.length > 0) {
        const highest = mergeResult.merges[mergeResult.merges.length - 1];
        soundEngine.playMerge(highest.star);
        const multiTag =
          slotIndicesToBuy.length > 1
            ? ` (${slotIndicesToBuy.length}x compradas da loja)`
            : '';
        showBanner(
          `${CHAMPION_MAP[highest.champId]?.name} evoluiu para ${highest.star === 3 ? '★★★' : '★★'}!${multiTag}`
        );
      } else {
        soundEngine.playBuy();
      }
    },
    [myEliminated, shop, gold, units, inventory, showBanner]
  );

  const handleSellUnit = useCallback(
    (unitUid: string) => {
      const target = units.find((u) => u.uid === unitUid);
      if (!target) return;
      if (!canEditBoard && target.location === 'board') {
        showBanner('Tabuleiro travado durante o combate.');
        return;
      }
      const def = CHAMPION_MAP[target.champId];
      const refund = getSellValue(def?.cost ?? 1, target.star);
      setUnits((prev) => prev.filter((u) => u.uid !== unitUid));
      if (target.items.length > 0) {
        setInventory((prev) => [...prev, ...target.items]);
      }
      setGold((g) => g + refund);
      setSelectedUnitUid((sel) => (sel === unitUid ? null : sel));
      setDraggingUnitUid(null);
      soundEngine.playSell();
    },
    [units, canEditBoard, showBanner]
  );

  const tryEquipOnUnit = useCallback(
    (unitUid: string, overrideItemIndex?: number) => {
      const idxToUse = overrideItemIndex !== undefined ? overrideItemIndex : selectedItemIndex;
      if (idxToUse === null) return false;
      const itemId = inventory[idxToUse];
      if (!itemId) return false;
      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return false;
      if (!canEditBoard && unit.location === 'board') {
        showBanner('Não é possível alterar equipamentos no campo agora.');
        return true;
      }

      const res = addItemToList(unit.items, itemId);
      if (res.overflow.length > 0) {
        showBanner('Este campeão já possui 3 itens equipados.');
        return true;
      }

      setUnits((prev) => prev.map((u) => (u.uid === unitUid ? { ...u, items: res.items } : u)));
      setInventory((prev) => prev.filter((_, idx) => idx !== idxToUse));
      setSelectedItemIndex(null);
      setRemoverSelected(false);
      soundEngine.playEquip();
      if (res.crafted) showBanner(`Forjado: ${ITEMS[res.crafted].name}!`, 2600);
      return true;
    },
    [selectedItemIndex, inventory, units, canEditBoard, showBanner]
  );

  const handleRemoveItemsFromUnit = useCallback(
    (unitUid: string) => {
      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return false;
      if (!canEditBoard && unit.location === 'board') {
        showBanner('Não é possível remover itens no campo agora.');
        return true;
      }
      if (unit.items.length === 0) {
        showBanner('Este campeão não possui itens equipados.');
        return true;
      }

      const removedItems = [...unit.items];
      setUnits((prev) => prev.map((u) => (u.uid === unitUid ? { ...u, items: [] } : u)));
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
    [units, canEditBoard, showBanner]
  );

  const handleDropItemOnHex = useCallback(
    (coord: HexCoord) => {
      if (!draggingItemAction || !canEditBoard || coord.row < 4) return;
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
    [draggingItemAction, canEditBoard, units, handleRemoveItemsFromUnit, tryEquipOnUnit]
  );

  const handleDropItemOnBench = useCallback(
    (benchIndex: number) => {
      if (!draggingItemAction || myEliminated) return;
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
    [draggingItemAction, myEliminated, units, handleRemoveItemsFromUnit, tryEquipOnUnit]
  );

  const moveUnitToHex = useCallback(
    (unitUid: string, coord: HexCoord) => {
      if (!canEditBoard || coord.row < 4) return;
      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return;
      const occupant = units.find(
        (u) => u.location === 'board' && u.col === coord.col && u.row === coord.row
      );
      if (occupant && occupant.uid === unit.uid) return;

      const incomingCost = CHAMPION_MAP[unit.champId]?.doesNotCountTowardBoardCap ? 0 : 1;
      const outgoingCost =
        occupant && !CHAMPION_MAP[occupant.champId]?.doesNotCountTowardBoardCap ? 1 : 0;
      const boardCapDelta = unit.location === 'bench' ? incomingCost - outgoingCost : 0;
      if (boardCapDelta > 0 && countedBoardUnits.length + boardCapDelta > maxBoardUnits) {
        showBanner(`Limite do campo atingido (${maxBoardUnits}/${maxBoardUnits}).`);
        return;
      }

      setUnits((prev) =>
        prev.map((u) => {
          if (u.uid === unit.uid) {
            return { ...u, location: 'board', col: coord.col, row: coord.row, benchIndex: undefined };
          }
          if (occupant && u.uid === occupant.uid) {
            if (unit.location === 'board') return { ...u, col: unit.col, row: unit.row };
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
    [canEditBoard, units, countedBoardUnits.length, maxBoardUnits, showBanner]
  );

  const moveUnitToBench = useCallback(
    (unitUid: string, benchIndex: number) => {
      const unit = units.find((u) => u.uid === unitUid);
      if (!unit) return;
      if (!canEditBoard && unit.location === 'board') return;
      const occupant = units.find(
        (u) => u.location === 'bench' && u.benchIndex === benchIndex
      );
      if (occupant && occupant.uid === unit.uid) return;
      if (!canEditBoard && occupant && unit.location === 'board') return;

      if (unit.location === 'board' && occupant) {
        const incomingCost = CHAMPION_MAP[occupant.champId]?.doesNotCountTowardBoardCap ? 0 : 1;
        const outgoingCost = CHAMPION_MAP[unit.champId]?.doesNotCountTowardBoardCap ? 0 : 1;
        const boardCapDelta = incomingCost - outgoingCost;
        if (boardCapDelta > 0 && countedBoardUnits.length + boardCapDelta > maxBoardUnits) {
          showBanner(`Limite do campo atingido (${maxBoardUnits}/${maxBoardUnits}).`);
          return;
        }
      }

      setUnits((prev) =>
        prev.map((u) => {
          if (u.uid === unit.uid) {
            return { ...u, location: 'bench', benchIndex, col: undefined, row: undefined };
          }
          if (occupant && u.uid === occupant.uid) {
            if (unit.location === 'bench') return { ...u, benchIndex: unit.benchIndex };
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
    [units, canEditBoard, countedBoardUnits.length, maxBoardUnits, showBanner]
  );

  const handleHexClick = useCallback(
    (coord: HexCoord) => {
      if (!canEditBoard || coord.row < 4) return;
      const occupant = units.find(
        (u) => u.location === 'board' && u.col === coord.col && u.row === coord.row
      );
      if (removerSelected) {
        if (occupant) handleRemoveItemsFromUnit(occupant.uid);
        else setRemoverSelected(false);
        return;
      }
      if (selectedItemIndex !== null) {
        if (occupant) tryEquipOnUnit(occupant.uid);
        else setSelectedItemIndex(null);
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
      if (occupant) setSelectedUnitUid(occupant.uid);
    },
    [
      canEditBoard,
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
        if (occupant) handleRemoveItemsFromUnit(occupant.uid);
        else setRemoverSelected(false);
        return;
      }
      if (selectedItemIndex !== null) {
        if (occupant) tryEquipOnUnit(occupant.uid);
        else setSelectedItemIndex(null);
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
      if (occupant) setSelectedUnitUid(occupant.uid);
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

  // Keyboard shortcuts
  useEffect(() => {
    if (!room || room.status === 'waiting' || room.status === 'finished' || myEliminated) return;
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
        setScoutingPlayerId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [room, myEliminated, handleReroll, handleBuyXp, handleSellUnit, hoveredUnit, selectedUnitUid]);

  const handleLayoutChange = useCallback((layout: HexLayout) => {
    layoutRef.current = layout;
    if (combatEngineRef.current) {
      combatEngineRef.current.updateLayout(layout);
    }
  }, []);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard blocked in iframe fallback
    }
  };

  const handleStartTournament = async () => {
    if (!isHost || !room || room.status !== 'waiting' || startingMatch) return;
    setStartingMatch(true);
    try {
      await startPvpTournament(roomCode, uid, humanPlayers);
    } catch (err) {
      console.error('Failed to start 8-player match:', err);
      showBanner('Não foi possível iniciar a partida. Tente novamente.');
    } finally {
      setStartingMatch(false);
    }
  };

  const handleConfirmSurrender = async () => {
    if (!uid || !room || surrendering || myEliminated || room.status === 'waiting' || room.status === 'finished') {
      return;
    }
    setSurrendering(true);
    try {
      await surrenderTournamentPlayer(roomCode, uid, players);
      setDidSurrender(true);
      setShowSurrenderConfirm(false);
    } catch (err) {
      console.error('Failed to surrender online match:', err);
      showBanner('Não foi possível confirmar rendição. Tente novamente.');
    } finally {
      setSurrendering(false);
    }
  };

  const handleExitToHub = async () => {
    if (!uid || leavingRoom) return;
    if (!room || room.status === 'finished') {
      onExitToHub();
      return;
    }
    setLeavingRoom(true);
    try {
      if (room.status === 'waiting') {
        await leaveWaitingPvpRoom(roomCode, uid, isHost);
      } else if (isHost) {
        await closeActiveRoomAsHost(roomCode, uid, players);
      } else if (!myEliminated) {
        await surrenderTournamentPlayer(roomCode, uid, players);
      }
      onExitToHub();
    } catch (err) {
      console.error('Failed to leave room:', err);
      onExitToHub();
    } finally {
      setLeavingRoom(false);
    }
  };

  const handleStartSpectating = () => {
    const firstAlive = sortedStandings.find((p) => !p.eliminated) ?? null;
    setSpectatedPlayerId(firstAlive?.playerId ?? null);
    setScoutingPlayerId(null);
    setSelectedUnitUid(null);
    setDraggingUnitUid(null);
    setSelectedItemIndex(null);
    startedSpectatorKeyRef.current = '';
    setIsSpectating(true);
  };

  const inspectedUnit = useMemo(() => {
    if (!selectedUnitUid) return null;
    const u = units.find((x) => x.uid === selectedUnitUid);
    if (!u) return null;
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
  }, [selectedUnitUid, units]);

  const damageMeters = useMemo(() => {
    if (!combatSnapshot) return [];
    const list = combatSnapshot.units
      .filter((u) => u.team === 'player')
      .map((u) => ({
        uid: u.uid,
        name: CHAMPION_MAP[u.champId]?.name ?? u.champId,
        star: u.star,
        damage: Math.round(u.damageDealt),
      }))
      .sort((a, b) => b.damage - a.damage);
    return list;
  }, [combatSnapshot]);

  // Missing / cancelled room fallback
  if (roomMissing) {
    return (
      <div className="min-h-screen bg-[#0B0F1A] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#111829] p-6 text-center space-y-4">
          <div className="text-base font-bold text-slate-100">Sala encerrada</div>
          <p className="text-xs text-slate-400">
            Esta sala PvP foi cancelada pelo anfitrião ou não existe mais.
          </p>
          <button
            type="button"
            onClick={onExitToHub}
            className="px-4 py-2.5 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-xs cursor-pointer"
          >
            Voltar ao Lobby Online
          </button>
        </div>
      </div>
    );
  }

  if (!room || !profile) {
    return (
      <div className="min-h-screen bg-[#0B0F1A] text-slate-100 flex items-center justify-center">
        <div className="text-sm text-slate-400">Conectando à sala {roomCode}...</div>
      </div>
    );
  }

  // WAITING LOBBY UI (Up to 8 Players + Bot Auto-Fill Preview)
  if (room.status === 'waiting') {
    const botsToFill = Math.max(0, MAX_PVP_PLAYERS - humanPlayers.length);

    return (
      <div className="h-screen w-screen overflow-hidden bg-[#0B0F1A] text-slate-100 flex flex-col">
        <header className="shrink-0 z-40 h-14 w-full bg-[#0C1220]/98 border-b border-slate-800/90 backdrop-blur-md">
          <div className="max-w-5xl w-full h-full mx-auto px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 font-display text-base font-bold text-amber-200 whitespace-nowrap shrink-0">
              <Swords className="w-4 h-4 shrink-0" />
              Sala Online · {room.roomCode}
            </div>
            <button
              type="button"
              disabled={leavingRoom}
              onClick={() => void handleExitToHub()}
              className="px-3.5 py-1.5 rounded-md border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isHost ? 'Cancelar Sala' : 'Sair da Sala'}
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-4xl w-full mx-auto px-6 py-8 min-h-full flex flex-col justify-center gap-6">
          <div className="rounded-2xl border border-slate-800 bg-[#111829] p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-300">
                  {room.isOpen ? 'Sala Pública · Visível no Lobby' : 'Sala Privada · Somente por Código'}
                </div>
                <h1 className="font-display text-2xl font-bold text-slate-50 mt-1">
                  Saguão da Partida ({humanPlayers.length}/{MAX_PVP_PLAYERS} jogadores)
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Convide até {MAX_PVP_PLAYERS} pessoas com o código ao lado. As {botsToFill} vagas restantes serão completadas automaticamente com bots quando o anfitrião iniciar.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="px-4 py-2.5 rounded-xl bg-[#0B1120] border-2 border-amber-400/50 font-mono-tabular text-2xl font-bold tracking-[0.2em] text-amber-200">
                  {room.roomCode}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="px-3.5 py-3 rounded-xl bg-[#1E2B45] hover:bg-[#27395C] border border-slate-700 text-xs font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 8-Slot Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {Array.from({ length: MAX_PVP_PLAYERS }, (_, slotIdx) => {
                const occupant = humanPlayers[slotIdx] ?? null;
                const isSlotHost = occupant?.playerId === room.hostUid;
                const isMe = occupant?.playerId === uid;

                if (occupant) {
                  return (
                    <div
                      key={occupant.playerId}
                      className={`rounded-xl border p-3.5 flex items-center gap-3 ${
                        isMe
                          ? 'border-amber-400/60 bg-amber-500/10'
                          : 'border-emerald-500/35 bg-[#0D1424]'
                      }`}
                    >
                      {occupant.photoUrl ? (
                        <img
                          src={occupant.photoUrl}
                          alt={occupant.nick}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-amber-400/50 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center text-sm font-bold text-amber-200 shrink-0">
                          {occupant.nick.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                          {isSlotHost && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                          <span className="truncate">{occupant.nick}</span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-400">
                          {formatRankShort(occupant.elo)} {isMe ? '· Você' : ''}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={`empty_${slotIdx}`}
                    className="rounded-xl border border-dashed border-slate-700/90 bg-[#0C1222] p-3.5 flex items-center gap-3 opacity-80"
                  >
                    <div className="w-10 h-10 rounded-full bg-slate-800/80 flex items-center justify-center text-slate-500 shrink-0">
                      <Bot className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-400">
                        Vaga #{slotIdx + 1}
                      </div>
                      <div className="text-[10px] text-slate-500">Bot ao iniciar</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Host Start Action or Guest Waiting Notice */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  {humanPlayers.length} {humanPlayers.length === 1 ? 'jogador real' : 'jogadores reais'}
                  {botsToFill > 0 ? ` + ${botsToFill} bots = ${MAX_PVP_PLAYERS} participantes` : ' (Sala completa!)'}
                </span>
              </div>

              {isHost ? (
                <button
                  type="button"
                  disabled={startingMatch || humanPlayers.length === 0}
                  onClick={() => void handleStartTournament()}
                  className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {startingMatch
                    ? 'Iniciando Partida...'
                    : botsToFill > 0
                      ? `Iniciar Partida (+${botsToFill} Bots)`
                      : 'Iniciar Partida (8 Jogadores)'}
                </button>
              ) : (
                <div className="text-xs font-semibold text-amber-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  Aguardando {room.hostName} iniciar a partida...
                </div>
              )}
            </div>
          </div>
          </div>
        </main>
      </div>
    );
  }

  // ACTIVE 8-PLAYER TOURNAMENT HUD
  const doneHumansCount = aliveHumans.filter((p) => p.combatDoneRound >= room.round).length;

  const headerMatchupLabel =
    isSpectating && spectatedPlayer
      ? `Assistindo ${spectatedPlayer.nick}${
          stageInfo.isPvE
            ? ` · ${stageInfo.pveTitle}`
            : spectatedMatchup
              ? ` vs ${spectatedMatchup.opponent.nick}`
              : ''
        }`
      : stageInfo.isPvE
        ? stageInfo.pveTitle ?? 'Rodada PvE'
        : myMatchup
          ? `vs ${myMatchup.opponent.nick}${myMatchup.isGhost ? ' (Fantasma)' : ''}`
          : 'Ranqueada Online';

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0F1A] text-slate-100 flex flex-col select-none">
      {/* Compact Top Tournament HUD */}
      <header className="h-12 shrink-0 px-3 border-b border-slate-800/90 bg-[#0E1526] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {room.status === 'finished' || myEliminated ? (
            <button
              type="button"
              onClick={() => void handleExitToHub()}
              disabled={leavingRoom}
              title="Voltar ao Lobby Online"
              className="px-2.5 py-1 rounded bg-[#141D32] hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Home className="w-3.5 h-3.5" />
              Lobby
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowSurrenderConfirm(true)}
              disabled={surrendering}
              title="Render-se da partida"
              className="px-2.5 py-1 rounded bg-[#141D32] hover:bg-rose-500/20 border border-slate-700 hover:border-rose-400/50 text-xs text-slate-300 hover:text-rose-200 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Flag className="w-3.5 h-3.5" />
              Render-se
            </button>
          )}

          <div className="hidden md:flex items-center gap-1.5 text-xs font-mono-tabular text-slate-400 shrink-0">
            <span>Sala {room.roomCode}</span>
            <span>·</span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 font-mono-tabular text-xs font-bold text-amber-200 shrink-0">
              {stageInfo.label}
            </span>
            <span className="text-xs font-semibold text-slate-200 truncate">
              {isSpectating && spectatedPlayer ? (
                <span className="text-sky-300 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 inline shrink-0" />
                  {headerMatchupLabel}
                </span>
              ) : stageInfo.isBoss ? (
                <span className="text-amber-300 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 inline shrink-0" />
                  {stageInfo.pveTitle}
                </span>
              ) : (
                headerMatchupLabel
              )}
            </span>
          </div>
        </div>

        {/* Center Status: Strict 30s Organization Timer OR 1x Online Combat */}
        <div className="flex items-center gap-2.5 shrink-0">
          {room.status === 'prep' && (
            <span
              className={`font-mono-tabular text-xs font-bold px-3 py-1 rounded border flex items-center gap-1.5 ${
                isSpectating
                  ? 'text-sky-200 bg-sky-500/15 border-sky-400/40'
                  : prepTimeLeft <= 5
                    ? 'text-rose-200 bg-rose-500/15 border-rose-500/50'
                    : 'text-amber-200 bg-[#141D32] border-amber-400/35'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {prepTimeLeft > 0
                ? isSpectating
                  ? `Organização · ${prepTimeLeft}s`
                  : `Organização · ${prepTimeLeft}s`
                : 'Iniciando combate...'}
            </span>
          )}

          {room.status === 'combat' && (
            <span className="px-3 py-1 rounded bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-200 font-mono-tabular">
              {aliveHumans.length > 0
                ? `Combate (${doneHumansCount}/${aliveHumans.length})`
                : 'Combate Ao Vivo'}
            </span>
          )}
        </div>

        {/* Right Quick Metrics */}
        <div className="flex items-center gap-3 shrink-0">
          {isSpectating && spectatedPlayer ? (
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono-tabular text-sky-300">
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
              <span className="font-bold">{spectatedPlayer.hp}</span>
              <span className="text-slate-500">· Nv {spectatedPlayer.level}</span>
            </div>
          ) : (
            <>
              <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono-tabular">
                <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                <span className="font-bold text-slate-100">{myHp}</span>
              </div>
              <div className="text-xs font-mono-tabular text-amber-300 font-bold">
                {countedBoardUnits.length}/{maxBoardUnits}
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              soundEngine.setMuted(next);
              setMuted(next);
            }}
            className="p-1.5 rounded bg-[#141D32] border border-slate-700 text-slate-300 hover:text-amber-200 cursor-pointer"
            title={muted ? 'Ativar som' : 'Silenciar'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Stage & Round Progression Ruler */}
      <StageRoundRuler
        roundNumber={roundNumber}
        phase={localPhase}
        prepTimeLeft={room.status === 'prep' ? prepTimeLeft : undefined}
        prepTotalSeconds={PVP_PREP_SECONDS}
        showCountdownBar
        matchupText={headerMatchupLabel}
      />

      {/* Main Arena 3-Column Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sidebar: Synergies + Items */}
        <aside className="w-52 shrink-0 border-r border-slate-800/80 bg-[#0D1322] p-2.5 flex flex-col gap-2.5 overflow-y-auto">
          {isSpectating && spectatedPlayer && (
            <div className="px-2 py-1.5 rounded-md bg-sky-500/15 border border-sky-400/40 text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Sinergias: {spectatedPlayer.nick}</span>
            </div>
          )}
          <SynergyPanel traits={isSpectating ? spectatedActiveTraits : activeTraits} />
          {!isSpectating && (
            <div className="border-t border-slate-800/80 pt-2">
              <ItemTray
                inventory={inventory}
                selectedItemIndex={selectedItemIndex}
                removerSelected={removerSelected}
                draggingAction={draggingItemAction}
                onSelectItem={(idx) => {
                  setSelectedItemIndex((cur) => (cur === idx ? null : idx));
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
                  if (myEliminated) return;
                  setDraggingItemAction(action);
                  setItemDragPos({ x: clientX, y: clientY });
                  setSelectedUnitUid(null);
                }}
              />
            </div>
          )}
        </aside>

        {/* Center: Hex Arena Canvas */}
        <main className="flex-1 min-w-0 relative flex flex-col bg-[#080C16]">
          {bannerMessage && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-lg bg-[#0E1629]/95 border border-amber-400/50 text-xs font-semibold text-amber-100 shadow-xl pointer-events-none max-w-[90%] text-center">
              {bannerMessage}
            </div>
          )}

          {!isSpectating && scoutingPlayer && (
            <div className="absolute top-3 right-3 z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-xs font-semibold text-sky-200">
              <Eye className="w-3.5 h-3.5" />
              Espiando {scoutingPlayer.nick} (Nv {scoutingPlayer.level})
              <button
                type="button"
                onClick={() => setScoutingPlayerId(null)}
                className="ml-1 px-2 py-0.5 rounded bg-sky-500 text-slate-950 font-bold text-[11px] cursor-pointer"
              >
                Voltar
              </button>
            </div>
          )}

          <div className="flex-1 min-h-0 relative">
            <HexArenaCanvas
              phase={localPhase}
              playerBoard={
                isSpectating ? spectatedBoardUnits : scoutingPlayer ? [] : boardUnits
              }
              enemyPreview={enemyPreviewUnits}
              combatSnapshot={
                isSpectating ? combatSnapshot : scoutingPlayer ? null : combatSnapshot
              }
              waterSpots={isSpectating ? [] : prepWaterSpots}
              selectedUnitUid={isSpectating ? null : selectedUnitUid}
              draggingUnitUid={isSpectating ? null : draggingUnitUid}
              draggedUnit={
                !isSpectating && draggingUnitUid
                  ? units.find((x) => x.uid === draggingUnitUid) ?? null
                  : null
              }
              equippingItem={
                isSpectating
                  ? null
                  : draggingItemAction?.kind === 'item'
                    ? draggingItemAction.itemId
                    : selectedItemIndex !== null
                      ? inventory[selectedItemIndex] ?? null
                      : null
              }
              isRemovingItems={
                !isSpectating && (draggingItemAction?.kind === 'remover' || removerSelected)
              }
              isDraggingItem={!isSpectating && Boolean(draggingItemAction)}
              gold={isSpectating ? 0 : gold}
              maxBoardUnits={isSpectating ? spectatedPlayer?.level ?? 1 : maxBoardUnits}
              scoutingName={!isSpectating && scoutingPlayer ? scoutingPlayer.nick : null}
              mergeFlashCoords={isSpectating ? [] : mergeFlashCoords}
              onLayoutChange={handleLayoutChange}
              onHexClick={handleHexClick}
              onUnitSelect={setSelectedUnitUid}
              onStartBoardDrag={(unitUid) => {
                if (!canEditBoard) return;
                setDraggingUnitUid(unitUid);
              }}
              onDropOnHex={(coord) => {
                if (draggingUnitUid) moveUnitToHex(draggingUnitUid, coord);
              }}
              onDropItemOnHex={isSpectating ? undefined : handleDropItemOnHex}
              onHoverUnit={setHoveredUnit}
            />

            {/* Hover Summary Card (full ability + summarized stats; click opens full UnitInspector) */}
            {hoveredUnit &&
              !draggingUnitUid &&
              !draggingItemAction &&
              hoveredUnit.uid !== selectedUnitUid && (
                <UnitHoverSummaryCard
                  unit={hoveredUnit}
                  activeTraits={isSpectating ? spectatedActiveTraits : activeTraits}
                  onWaterSpot={(() => {
                    if (
                      isSpectating ||
                      hoveredUnit.team !== 'player' ||
                      hoveredUnit.location === 'bench'
                    ) {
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
        </main>

        {/* Right Sidebar: 8-Player Standings + Combat Damage + Unit Inspector */}
        <aside className="w-64 shrink-0 border-l border-slate-800/80 bg-[#0D1322] p-2.5 flex flex-col gap-2.5 overflow-y-auto">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 px-1">
              <span>Jogadores ({alivePlayers.length}/{players.length} vivos)</span>
              <span className="font-mono-tabular text-amber-300">
                {humanPlayers.length}H / {players.length - humanPlayers.length}B
              </span>
            </div>

            <div className="space-y-1">
              {sortedStandings.map((p, idx) => {
                const isMe = p.playerId === uid;
                const isOpp = !isSpectating && myMatchup?.opponent.playerId === p.playerId && !stageInfo.isPvE;
                const isSpectatedThis = isSpectating && spectatedPlayer?.playerId === p.playerId;
                const isScoutingThis = !isSpectating && scoutingPlayerId === p.playerId;
                const canWatchThis = isSpectating && !p.eliminated;

                return (
                  <div
                    key={p.playerId}
                    onClick={() => {
                      if (canWatchThis) {
                        setSpectatedPlayerId(p.playerId);
                      }
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors ${
                      canWatchThis ? 'cursor-pointer hover:border-sky-400/60' : ''
                    } ${
                      p.eliminated
                        ? 'border-slate-800/50 bg-[#090D18] opacity-50'
                        : isSpectatedThis
                          ? 'border-sky-400 bg-sky-500/15'
                          : isMe
                            ? 'border-amber-400/60 bg-amber-500/10'
                            : isOpp
                              ? 'border-rose-500/50 bg-rose-500/10'
                              : 'border-slate-800 bg-[#111829]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-[10px] font-mono-tabular text-slate-500 w-3.5 shrink-0">
                        {p.placement > 0 ? `${p.placement}º` : `${idx + 1}`}
                      </span>
                      {p.isBot ? (
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] bg-slate-800 border border-slate-700 shrink-0"
                          style={{ color: p.accentColor }}
                        >
                          <Bot className="w-3 h-3" />
                        </span>
                      ) : p.photoUrl ? (
                        <img
                          src={p.photoUrl}
                          alt={p.nick}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover border border-amber-400/50 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold bg-slate-800 shrink-0"
                          style={{ color: p.accentColor }}
                        >
                          {p.nick.slice(0, 1).toUpperCase()}
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] font-bold text-slate-100 truncate">
                            {p.nick}
                          </span>
                          {isOpp && (
                            <span className="text-[9px] font-bold text-rose-300 shrink-0">VS</span>
                          )}
                          {isSpectatedThis && (
                            <span className="text-[9px] font-bold text-sky-300 shrink-0">CAM</span>
                          )}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-0.5">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(0, Math.min(100, p.hp))}%`,
                              backgroundColor: isSpectatedThis
                                ? '#38BDF8'
                                : isMe
                                  ? '#D4A853'
                                  : p.accentColor || '#38BDF8',
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-right font-mono-tabular">
                        <div className="text-[11px] font-bold text-slate-100">{p.hp}</div>
                        <div className="text-[9px] text-slate-500">Nv {p.level}</div>
                      </div>
                      {!p.eliminated && (isSpectating || !isMe) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isSpectating) {
                              setSpectatedPlayerId(p.playerId);
                            } else {
                              setScoutingPlayerId((cur) => (cur === p.playerId ? null : p.playerId));
                            }
                          }}
                          title={isSpectating ? `Assistir ${p.nick}` : `Espiar ${p.nick}`}
                          className={`p-1 rounded border transition-colors cursor-pointer ${
                            isSpectatedThis || isScoutingThis
                              ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                              : 'border-slate-700 bg-[#0D1424] text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Combat Damage Meter */}
          {room.status === 'combat' && damageMeters.length > 0 && (
            <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400 px-1">Dano no Combate</div>
              <div className="space-y-1">
                {damageMeters.slice(0, 6).map((m) => {
                  const maxDmg = Math.max(1, damageMeters[0]?.damage ?? 1);
                  return (
                    <div key={m.uid} className="space-y-0.5 px-1">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-200 truncate">
                          {m.name} {'★'.repeat(m.star)}
                        </span>
                        <span className="font-mono-tabular text-amber-300">{m.damage}</span>
                      </div>
                      <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full"
                          style={{ width: `${Math.min(100, (m.damage / maxDmg) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Unit Inspector */}
          {inspectedUnit && (
            <div className="border-t border-slate-800/80 pt-2">
              <UnitInspector
                unit={inspectedUnit}
                activeTraits={activeTraits}
                onWaterSpot={
                  inspectedUnit.location === 'board'
                    ? isCoordOnWaterSpot(
                        inspectedUnit.col,
                        inspectedUnit.row,
                        activePlayerWaterSpots
                      )
                    : false
                }
                canSell={canEditBoard || inspectedUnit.location === 'bench'}
                onSell={() => handleSellUnit(inspectedUnit.uid)}
                onClose={() => setSelectedUnitUid(null)}
              />
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Shop Dock OR Spectator Control Bar */}
      {isSpectating ? (
        <footer className="h-20 shrink-0 border-t border-sky-500/30 bg-[#0D1528] px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-sky-200 flex items-center gap-2">
                <span>MODO ESPECTADOR</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-100 truncate">
                  {spectatedPlayer ? spectatedPlayer.nick : 'Aguardando...'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Clique em qualquer jogador vivo na lista à direita para trocar a câmera.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsSpectating(false)}
              className="px-3.5 py-2 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-200 cursor-pointer"
            >
              Ver Resultado
            </button>
            <button
              type="button"
              disabled={leavingRoom}
              onClick={() => void handleExitToHub()}
              className="px-3.5 py-2 rounded-lg bg-[#1A243C] hover:bg-[#233152] border border-slate-700 text-xs font-bold text-slate-100 cursor-pointer disabled:opacity-50"
            >
              Voltar ao Lobby
            </button>
          </div>
        </footer>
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
          equippingItem={
            draggingItemAction?.kind === 'item'
              ? draggingItemAction.itemId
              : selectedItemIndex !== null
                ? inventory[selectedItemIndex] ?? null
                : null
          }
          isRemovingItems={draggingItemAction?.kind === 'remover' || removerSelected}
          isDraggingItem={Boolean(draggingItemAction)}
          phase={localPhase}
          divineActive={activeDivineBreakpoint >= 2}
          divineRollCounter={divineRollCounter}
          isDivineShop={isDivineShop}
          onBuyChampion={handleBuyChampion}
          onReroll={handleReroll}
          onBuyXp={handleBuyXp}
          onToggleLock={() => setShopLocked((l) => !l)}
          onBenchSlotClick={handleBenchSlotClick}
          onStartBenchDrag={(unitUid) => setDraggingUnitUid(unitUid)}
          onDropOnBench={(benchIndex) => {
            if (draggingUnitUid) moveUnitToBench(draggingUnitUid, benchIndex);
          }}
          onDropItemOnBench={handleDropItemOnBench}
          onSellUnit={handleSellUnit}
          onHoverUnit={setHoveredUnit}
        />
      )}

      {/* Floating Drag Ghost for Hold-and-Drag Items & Fixed Item Remover */}
      <ItemDragGhost action={draggingItemAction} pos={itemDragPos} />

      {/* Surrender Confirmation Modal */}
      {showSurrenderConfirm && !myEliminated && room.status !== 'finished' && (
        <div className="fixed inset-0 z-50 bg-[#050811]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl border border-rose-500/40 bg-[#111829] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-300 shrink-0">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-50">
                  Render-se da Partida?
                </h3>
                <p className="text-xs text-slate-400">
                  Você encerrará em {alivePlayers.length}º Lugar (
                  {computePlacementPointsDelta(alivePlayers.length) >= 0
                    ? `+${computePlacementPointsDelta(alivePlayers.length)}`
                    : computePlacementPointsDelta(alivePlayers.length)}{' '}
                  pts).
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Sua colocação ranqueada será registrada imediatamente e você ainda poderá continuar assistindo à partida como espectador.
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={surrendering}
                onClick={() => setShowSurrenderConfirm(false)}
                className="flex-1 py-2.5 px-3 rounded-lg border border-slate-700 bg-[#162038] hover:bg-[#1E2B4A] text-xs font-bold text-slate-200 cursor-pointer"
              >
                Continuar Jogando
              </button>
              <button
                type="button"
                disabled={surrendering}
                onClick={() => void handleConfirmSurrender()}
                className="flex-1 py-2.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {surrendering ? 'Rendendo...' : 'Confirmar Rendição'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tournament Result Modal (Shown on Elimination or Match Finish) */}
      {showResultModal && myFinalPlacement !== null && (
        <div className="fixed inset-0 z-50 bg-[#050811]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl border border-amber-400/40 bg-[#111829] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 ${
                    myFinalPlacement === 1
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : myFinalPlacement <= 4
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-400/50 text-rose-300'
                  }`}
                >
                  {myFinalPlacement === 1 ? (
                    <Crown className="w-6 h-6" />
                  ) : myFinalPlacement <= 4 ? (
                    <Trophy className="w-6 h-6" />
                  ) : (
                    <Shield className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-2xl font-bold text-slate-50">
                      {myFinalPlacement}º Lugar
                    </h2>
                    {didSurrender && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/40 text-[10px] font-bold text-rose-300 uppercase">
                        Rendição
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    {myFinalPlacement === 1
                      ? `Vitória Suprema! ${profile.nickname} dominou a arena.`
                      : myFinalPlacement <= 4
                        ? 'Top 4 garantido! Pontos ranqueados conquistados.'
                        : 'Eliminado da partida ranqueada.'}
                  </p>
                </div>
              </div>

              {eloDeltaResult !== null && (
                <div
                  className={`px-3 py-1.5 rounded-lg font-mono-tabular text-sm font-bold border shrink-0 ${
                    eloDeltaResult >= 0
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {eloDeltaResult >= 0 ? `+${eloDeltaResult}` : eloDeltaResult} pts
                </div>
              )}
            </div>

            {/* Updated Rank Progress */}
            <div className="rounded-xl border border-slate-800 bg-[#0C1222] p-3.5">
              <RankBadge points={profile.elo} showProgress />
            </div>

            {room.status === 'finished' && room.winnerName && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-amber-200 font-semibold flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-300" />
                  Campeão da Partida
                </span>
                <span className="font-bold text-amber-100">{room.winnerName}</span>
              </div>
            )}

            {/* Standings Snapshot */}
            <div className="rounded-xl border border-slate-800 bg-[#0C1222] p-3 space-y-1.5 max-h-48 overflow-y-auto">
              <div className="text-[11px] font-semibold text-slate-400 px-1">
                Classificação da Sala {room.roomCode}
              </div>
              {sortedStandings.map((p, idx) => (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs ${
                    p.playerId === uid ? 'bg-amber-500/15 text-amber-200 font-bold' : 'text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular text-slate-500 w-5">
                      {p.placement > 0 ? `${p.placement}º` : `${idx + 1}º`}
                    </span>
                    <span className="truncate">{p.nick}</span>
                    {p.isBot && <span className="text-[10px] text-slate-500">(Bot)</span>}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {p.eliminated ? 'Eliminado' : `${p.hp} HP`}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {canSpectateOnline && (
                <button
                  type="button"
                  onClick={handleStartSpectating}
                  className="flex-1 py-3 px-4 rounded-lg border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  Assistir Partida
                </button>
              )}
              <button
                type="button"
                disabled={leavingRoom}
                onClick={() => void handleExitToHub()}
                className="flex-1 py-3 px-4 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                Voltar ao Lobby Online
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
