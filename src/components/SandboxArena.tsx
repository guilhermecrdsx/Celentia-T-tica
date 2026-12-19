import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlaskConical,
  Home,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { computeActiveTraits } from '../game/aiLobby';
import { soundEngine } from '../game/audio';
import { CombatEngine } from '../game/combatEngine';
import {
  BASE_ITEMS,
  CHAMPION_MAP,
  CHAMPIONS,
  findCraftResult,
  ITEMS,
  NEUTRAL_CHAMPIONS,
  TIER_COLORS,
  TRAITS,
} from '../game/data';
import { BOARD_COLS, computeHexLayout, HexLayout } from '../game/hex';
import {
  CombatStateSnapshot,
  HexCoord,
  ItemId,
  RivalUnitBlueprint,
  RoundPhase,
  TraitId,
  UnitInstance,
  WaterSpot,
} from '../game/types';
import {
  computeEffectiveUnitStats,
  generateWaterSpotPool,
  getActiveWaterSpots,
  isCoordOnWaterSpot,
  traitSummariesToMap,
} from '../game/unitStats';
import { ChampionArtBackdrop } from './ChampionArtBackdrop';
import { HexArenaCanvas } from './HexArenaCanvas';
import { ItemSquareTile } from './ItemSquareTile';
import { SynergyPanel } from './SynergyPanel';
import {
  HoveredUnitSummaryTarget,
  UnitHoverSummaryCard,
} from './UnitHoverSummaryCard';

interface SandboxArenaProps {
  onExit: () => void;
}

let sbSeq = 1;
function nextSbUid(prefix: string): string {
  sbSeq += 1;
  return `sb_${prefix}_${sbSeq}`;
}

function addItemSandbox(current: ItemId[], incoming: ItemId): ItemId[] {
  const list = [...current];
  const def = ITEMS[incoming];
  if (def?.isComponent) {
    const idx = list.findIndex((id) => ITEMS[id]?.isComponent);
    if (idx !== -1) {
      const crafted = findCraftResult(list[idx], incoming);
      if (crafted) {
        list.splice(idx, 1, crafted);
        return list;
      }
    }
  }
  if (list.length < 3) {
    list.push(incoming);
  }
  return list;
}

const ALL_ITEMS = Object.values(ITEMS);
const NEUTRAL_LIST = Object.values(NEUTRAL_CHAMPIONS);

export const SandboxArena: React.FC<SandboxArenaProps> = ({ onExit }) => {
  // Default ready-to-test setup: 5 Fogo vs mixed Água/Divino squad so player can click Play right away!
  const [playerUnits, setPlayerUnits] = useState<UnitInstance[]>(() => [
    { uid: nextSbUid('p'), champId: 'gael', star: 2, items: [], location: 'board', col: 2, row: 4 },
    { uid: nextSbUid('p'), champId: 'helio', star: 1, items: [], location: 'board', col: 4, row: 4 },
    { uid: nextSbUid('p'), champId: 'vilma', star: 2, items: [], location: 'board', col: 1, row: 6 },
    { uid: nextSbUid('p'), champId: 'salazar', star: 2, items: [], location: 'board', col: 3, row: 6 },
    { uid: nextSbUid('p'), champId: 'inariel', star: 2, items: [], location: 'board', col: 5, row: 6 },
  ]);

  const [enemyUnits, setEnemyUnits] = useState<RivalUnitBlueprint[]>(() => [
    { uid: nextSbUid('e'), champId: 'guadan', star: 2, col: 2, row: 3, items: [] },
    { uid: nextSbUid('e'), champId: 'charmagon', star: 2, col: 4, row: 3, items: [] },
    { uid: nextSbUid('e'), champId: 'cristalys', star: 2, col: 1, row: 1, items: [] },
    { uid: nextSbUid('e'), champId: 'farren', star: 2, col: 3, row: 1, items: [] },
    { uid: nextSbUid('e'), champId: 'fanael', star: 1, col: 5, row: 1, items: [] },
  ]);

  const [phase, setPhase] = useState<RoundPhase>('PREP');
  const [combatSpeed, setCombatSpeed] = useState<0.5 | 1 | 2>(1);
  const [combatSnapshot, setCombatSnapshot] = useState<CombatStateSnapshot | null>(null);

  // Left sidebar controls
  const [leftTab, setLeftTab] = useState<'units' | 'items'>('units');
  const [classFilter, setClassFilter] = useState<'all' | TraitId | 'neutral'>('all');
  const [itemCategoryFilter, setItemCategoryFilter] = useState<
    'all' | 'base' | 'complete' | 'relic'
  >('all');
  const [itemBaseFilter, setItemBaseFilter] = useState<ItemId | null>(null);
  const [brushChampId, setBrushChampId] = useState<string | null>('gael');
  const [brushStar, setBrushStar] = useState<1 | 2 | 3>(2);
  const [equippingItem, setEquippingItem] = useState<ItemId | null>(null);

  // Right panel tabs
  const [rightTab, setRightTab] = useState<'synergies' | 'meters' | 'unit'>('synergies');

  // Selection & Dragging
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [hoveredUnit, setHoveredUnit] = useState<HoveredUnitSummaryTarget | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [playerWaterSpotPool, setPlayerWaterSpotPool] = useState<HexCoord[]>(() =>
    generateWaterSpotPool('player')
  );
  const [enemyWaterSpotPool, setEnemyWaterSpotPool] = useState<HexCoord[]>(() =>
    generateWaterSpotPool('enemy')
  );
  const [banner, setBanner] = useState<string | null>(
    'Clique em qualquer casa (baixo = Seu Time, cima = Inimigo) para posicionar ou editar peças.'
  );

  const layoutRef = useRef<HexLayout>(computeHexLayout(820, 520));
  const engineRef = useRef<CombatEngine | null>(null);
  const speedRef = useRef<0.5 | 1 | 2>(1);

  useEffect(() => {
    speedRef.current = combatSpeed;
  }, [combatSpeed]);

  useEffect(() => {
    if (!draggingUid) return;
    const onUp = () => setDraggingUid(null);
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, [draggingUid]);

  useEffect(() => {
    if (selectedUid) {
      setRightTab('unit');
    } else {
      setRightTab((prev) => (prev === 'unit' ? 'synergies' : prev));
    }
  }, [selectedUid]);

  const playerTraits = useMemo(
    () => computeActiveTraits(playerUnits.map((u) => u.champId)),
    [playerUnits]
  );
  const enemyTraits = useMemo(
    () => computeActiveTraits(enemyUnits.map((u) => u.champId)),
    [enemyUnits]
  );

  const playerAguaTier = useMemo(
    () => playerTraits.find((t) => t.trait.id === 'agua')?.activeBreakpoint ?? 0,
    [playerTraits]
  );
  const enemyAguaTier = useMemo(
    () => enemyTraits.find((t) => t.trait.id === 'agua')?.activeBreakpoint ?? 0,
    [enemyTraits]
  );

  const activePlayerWaterSpots = useMemo(
    () => getActiveWaterSpots(playerWaterSpotPool, playerAguaTier),
    [playerWaterSpotPool, playerAguaTier]
  );
  const activeEnemyWaterSpots = useMemo(
    () => getActiveWaterSpots(enemyWaterSpotPool, enemyAguaTier),
    [enemyWaterSpotPool, enemyAguaTier]
  );

  const prepWaterSpots = useMemo<WaterSpot[]>(
    () => [
      ...activePlayerWaterSpots.map((s) => ({ ...s, team: 'player' as const })),
      ...activeEnemyWaterSpots.map((s) => ({ ...s, team: 'enemy' as const })),
    ],
    [activePlayerWaterSpots, activeEnemyWaterSpots]
  );

  const catalogList = useMemo(() => {
    if (classFilter === 'neutral') return NEUTRAL_LIST;
    return CHAMPIONS.filter((c) =>
      classFilter === 'all' ? true : c.traits.includes(classFilter)
    ).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  }, [classFilter]);

  const filteredSandboxItems = useMemo(() => {
    return ALL_ITEMS.filter((it) => {
      if (itemCategoryFilter === 'base' && !it.isComponent) return false;
      if (itemCategoryFilter === 'complete' && (it.isComponent || it.isSpecial)) return false;
      if (itemCategoryFilter === 'relic' && !it.isSpecial) return false;
      if (itemBaseFilter) {
        if (it.id === itemBaseFilter) return true;
        if (it.recipe && (it.recipe[0] === itemBaseFilter || it.recipe[1] === itemBaseFilter)) {
          return true;
        }
        return false;
      }
      return true;
    });
  }, [itemCategoryFilter, itemBaseFilter]);

  const selectedEntity = useMemo(() => {
    if (!selectedUid) return null;
    const pu = playerUnits.find((u) => u.uid === selectedUid);
    if (pu) {
      return {
        team: 'player' as const,
        uid: pu.uid,
        champId: pu.champId,
        star: pu.star,
        items: pu.items,
        col: pu.col,
        row: pu.row,
      };
    }
    const eu = enemyUnits.find((u) => u.uid === selectedUid);
    if (eu && eu.uid) {
      return {
        team: 'enemy' as const,
        uid: eu.uid,
        champId: eu.champId,
        star: eu.star,
        items: eu.items,
        col: eu.col,
        row: eu.row,
      };
    }
    return null;
  }, [selectedUid, playerUnits, enemyUnits]);

  const draggedUnitAsInstance = useMemo<UnitInstance | null>(() => {
    if (!draggingUid) return null;
    const pu = playerUnits.find((u) => u.uid === draggingUid);
    if (pu) return pu;
    const eu = enemyUnits.find((u) => u.uid === draggingUid);
    if (eu && eu.uid) {
      return {
        uid: eu.uid,
        champId: eu.champId,
        star: eu.star,
        items: eu.items,
        location: 'board',
        col: eu.col,
        row: eu.row,
      };
    }
    return null;
  }, [draggingUid, playerUnits, enemyUnits]);

  const startCombat = useCallback(() => {
    if (playerUnits.length === 0 || enemyUnits.length === 0) {
      setBanner('Adicione pelo menos 1 unidade em cada lado para iniciar o combate.');
      return;
    }
    setDraggingUid(null);
    setEquippingItem(null);
    const engine = new CombatEngine(playerUnits, enemyUnits, layoutRef.current, {
      player: playerWaterSpotPool,
      enemy: enemyWaterSpotPool,
    });
    engineRef.current = engine;
    setCombatSnapshot(engine.getSnapshot());
    setPhase('COMBAT');
    setRightTab('meters');
    setBanner(null);
    soundEngine.playCombatStart();
  }, [playerUnits, enemyUnits, playerWaterSpotPool, enemyWaterSpotPool]);

  const resetCombat = useCallback(() => {
    engineRef.current = null;
    setCombatSnapshot(null);
    setPhase('PREP');
    setBanner('Formações restauradas. Ajuste peças, estrelas ou itens e teste novamente.');
  }, []);

  // Combat Loop
  useEffect(() => {
    if (phase !== 'COMBAT') return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000) * speedRef.current;
      lastTime = now;
      const engine = engineRef.current;
      if (!engine) return;

      const snap = engine.step(dt);
      setCombatSnapshot({ ...snap });

      if (snap.finished) {
        setPhase('ROUND_END');
        if (snap.winner === 'player') {
          soundEngine.playVictory();
          setBanner(`Seu time venceu em ${snap.elapsed.toFixed(1)}s!`);
        } else if (snap.winner === 'enemy') {
          soundEngine.playDefeat();
          setBanner(`Time inimigo venceu em ${snap.elapsed.toFixed(1)}s!`);
        } else {
          setBanner(`Empate após ${snap.elapsed.toFixed(1)}s.`);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase]);

  // Spawn helper on next open hex for a side
  const spawnUnitOnSide = useCallback(
    (champId: string, side: 'player' | 'enemy', star: 1 | 2 | 3) => {
      if (phase !== 'PREP') return;
      const def = CHAMPION_MAP[champId];
      if (!def) return;
      const isFront = def.role === 'Tank' || def.role === 'Lutador' || def.role === 'Guardião';

      if (side === 'player') {
        const occupied = new Set(playerUnits.map((u) => `${u.col},${u.row}`));
        const rows = isFront ? [4, 5, 6, 7] : [6, 7, 5, 4];
        const cols = [3, 2, 4, 1, 5, 0, 6];
        for (const r of rows) {
          for (const c of cols) {
            if (!occupied.has(`${c},${r}`)) {
              const uid = nextSbUid('p');
              setPlayerUnits((prev) => [
                ...prev,
                { uid, champId, star, items: [], location: 'board', col: c, row: r },
              ]);
              soundEngine.playDrop();
              return;
            }
          }
        }
      } else {
        const occupied = new Set(enemyUnits.map((u) => `${u.col},${u.row}`));
        const rows = isFront ? [3, 2, 1, 0] : [1, 0, 2, 3];
        const cols = [3, 2, 4, 1, 5, 0, 6];
        for (const r of rows) {
          for (const c of cols) {
            if (!occupied.has(`${c},${r}`)) {
              const uid = nextSbUid('e');
              setEnemyUnits((prev) => [
                ...prev,
                { uid, champId, star, items: [], col: c, row: r },
              ]);
              soundEngine.playDrop();
              return;
            }
          }
        }
      }
    },
    [phase, playerUnits, enemyUnits]
  );

  // Quick class team preset loader
  const loadClassTeam = useCallback(
    (traitId: TraitId, side: 'player' | 'enemy') => {
      if (phase !== 'PREP') return;
      const members = CHAMPIONS.filter((c) => c.traits.includes(traitId));
      const colsFront = [2, 4, 3, 1, 5, 0, 6];
      const colsBack = [1, 3, 5, 2, 4, 0, 6];
      let fIdx = 0;
      let bIdx = 0;

      if (side === 'player') {
        const built: UnitInstance[] = members.map((m) => {
          const front = m.role === 'Tank' || m.role === 'Lutador';
          const idx = front ? fIdx++ : bIdx++;
          const col = front ? colsFront[idx % BOARD_COLS] : colsBack[idx % BOARD_COLS];
          const row = front ? (idx < BOARD_COLS ? 4 : 5) : (idx < BOARD_COLS ? 6 : 7);
          return {
            uid: nextSbUid('p'),
            champId: m.id,
            star: brushStar,
            items: [],
            location: 'board',
            col,
            row,
          };
        });
        setPlayerUnits(built);
      } else {
        const built: RivalUnitBlueprint[] = members.map((m) => {
          const front = m.role === 'Tank' || m.role === 'Lutador';
          const idx = front ? fIdx++ : bIdx++;
          const col = front ? colsFront[idx % BOARD_COLS] : colsBack[idx % BOARD_COLS];
          const row = front ? (idx < BOARD_COLS ? 3 : 2) : (idx < BOARD_COLS ? 1 : 0);
          return {
            uid: nextSbUid('e'),
            champId: m.id,
            star: brushStar,
            items: [],
            col,
            row,
          };
        });
        setEnemyUnits(built);
      }
      setSelectedUid(null);
      soundEngine.playReroll();
      setBanner(
        `Equipe completa de ${TRAITS[traitId].name} (${members.length} peças ${'★'.repeat(brushStar)}) carregada no ${side === 'player' ? 'Seu Time' : 'Time Inimigo'}.`
      );
    },
    [phase, brushStar]
  );

  const handleHexClick = useCallback(
    (coord: HexCoord) => {
      if (phase !== 'PREP') return;
      const isPlayerSide = coord.row >= 4;

      const existingPlayer = playerUnits.find(
        (u) => u.col === coord.col && u.row === coord.row
      );
      const existingEnemy = enemyUnits.find(
        (u) => u.col === coord.col && u.row === coord.row
      );

      // 1. Equip item mode
      if (equippingItem) {
        if (existingPlayer) {
          setPlayerUnits((prev) =>
            prev.map((u) =>
              u.uid === existingPlayer.uid
                ? { ...u, items: addItemSandbox(u.items, equippingItem) }
                : u
            )
          );
          soundEngine.playEquip();
          return;
        }
        if (existingEnemy && existingEnemy.uid) {
          setEnemyUnits((prev) =>
            prev.map((u) =>
              u.uid === existingEnemy.uid
                ? { ...u, items: addItemSandbox(u.items, equippingItem) }
                : u
            )
          );
          soundEngine.playEquip();
          return;
        }
        return;
      }

      // 2. Selecting an existing unit
      if (existingPlayer) {
        setSelectedUid(existingPlayer.uid);
        return;
      }
      if (existingEnemy && existingEnemy.uid) {
        setSelectedUid(existingEnemy.uid);
        return;
      }

      // 3. Place active brush champion on empty hex
      if (brushChampId) {
        if (isPlayerSide) {
          const uid = nextSbUid('p');
          setPlayerUnits((prev) => [
            ...prev,
            {
              uid,
              champId: brushChampId,
              star: brushStar,
              items: [],
              location: 'board',
              col: coord.col,
              row: coord.row,
            },
          ]);
        } else {
          const uid = nextSbUid('e');
          setEnemyUnits((prev) => [
            ...prev,
            {
              uid,
              champId: brushChampId,
              star: brushStar,
              items: [],
              col: coord.col,
              row: coord.row,
            },
          ]);
        }
        soundEngine.playDrop();
      }
    },
    [phase, playerUnits, enemyUnits, equippingItem, brushChampId, brushStar]
  );

  // Drag & drop repositioning (supports moving within or across sides!)
  const handleDropOnHex = useCallback(
    (coord: HexCoord) => {
      if (phase !== 'PREP' || !draggingUid) return;
      const targetIsPlayer = coord.row >= 4;

      const srcP = playerUnits.find((u) => u.uid === draggingUid);
      const srcE = enemyUnits.find((u) => u.uid === draggingUid);
      if (!srcP && !srcE) return;

      if (srcP && srcP.col === coord.col && srcP.row === coord.row) {
        setDraggingUid(null);
        return;
      }
      if (srcE && srcE.col === coord.col && srcE.row === coord.row) {
        setDraggingUid(null);
        return;
      }

      const dstP = playerUnits.find((u) => u.col === coord.col && u.row === coord.row);
      const dstE = enemyUnits.find((u) => u.col === coord.col && u.row === coord.row);

      if (srcP && targetIsPlayer) {
        setPlayerUnits((prev) =>
          prev.map((u) => {
            if (u.uid === srcP.uid) return { ...u, col: coord.col, row: coord.row };
            if (dstP && u.uid === dstP.uid) return { ...u, col: srcP.col, row: srcP.row };
            return u;
          })
        );
      } else if (srcE && !targetIsPlayer) {
        setEnemyUnits((prev) =>
          prev.map((u) => {
            if (u.uid === srcE.uid) return { ...u, col: coord.col, row: coord.row };
            if (dstE && u.uid === dstE.uid) return { ...u, col: srcE.col, row: srcE.row };
            return u;
          })
        );
      } else if (srcP && !targetIsPlayer && !dstE) {
        setPlayerUnits((prev) => prev.filter((u) => u.uid !== srcP.uid));
        setEnemyUnits((prev) => [
          ...prev,
          {
            uid: srcP.uid,
            champId: srcP.champId,
            star: srcP.star,
            items: srcP.items,
            col: coord.col,
            row: coord.row,
          },
        ]);
      } else if (srcE && targetIsPlayer && !dstP && srcE.uid) {
        setEnemyUnits((prev) => prev.filter((u) => u.uid !== srcE.uid));
        setPlayerUnits((prev) => [
          ...prev,
          {
            uid: srcE.uid!,
            champId: srcE.champId,
            star: srcE.star,
            items: srcE.items,
            location: 'board',
            col: coord.col,
            row: coord.row,
          },
        ]);
      }

      soundEngine.playDrop();
      setDraggingUid(null);
    },
    [phase, draggingUid, playerUnits, enemyUnits]
  );

  const removeSelected = useCallback(() => {
    if (!selectedEntity || phase !== 'PREP') return;
    if (selectedEntity.team === 'player') {
      setPlayerUnits((prev) => prev.filter((u) => u.uid !== selectedEntity.uid));
    } else {
      setEnemyUnits((prev) => prev.filter((u) => u.uid !== selectedEntity.uid));
    }
    setSelectedUid(null);
    soundEngine.playSell();
  }, [selectedEntity, phase]);

  const updateSelectedStar = useCallback(
    (star: 1 | 2 | 3) => {
      if (!selectedEntity || phase !== 'PREP') return;
      if (selectedEntity.team === 'player') {
        setPlayerUnits((prev) =>
          prev.map((u) => (u.uid === selectedEntity.uid ? { ...u, star } : u))
        );
      } else {
        setEnemyUnits((prev) =>
          prev.map((u) => (u.uid === selectedEntity.uid ? { ...u, star } : u))
        );
      }
      if (star === 2 || star === 3) soundEngine.playMerge(star);
    },
    [selectedEntity, phase]
  );

  const clearSelectedItems = useCallback(() => {
    if (!selectedEntity || phase !== 'PREP') return;
    if (selectedEntity.team === 'player') {
      setPlayerUnits((prev) =>
        prev.map((u) => (u.uid === selectedEntity.uid ? { ...u, items: [] } : u))
      );
    } else {
      setEnemyUnits((prev) =>
        prev.map((u) => (u.uid === selectedEntity.uid ? { ...u, items: [] } : u))
      );
    }
  }, [selectedEntity, phase]);

  // Delete / Backspace shortcut to remove selected unit in sandbox
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PREP') return;
      if (e.key === 'Delete' || e.key === 'Backspace' || e.key.toLowerCase() === 'e') {
        if (selectedEntity) {
          e.preventDefault();
          removeSelected();
        }
      } else if (e.key === 'Escape') {
        setSelectedUid(null);
        setEquippingItem(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, selectedEntity, removeSelected]);

  const handleLayoutChange = useCallback((layout: HexLayout) => {
    layoutRef.current = layout;
    if (engineRef.current) engineRef.current.updateLayout(layout);
  }, []);

  const combatUnits = combatSnapshot?.units ?? [];
  const playerMeters = useMemo(
    () =>
      combatUnits
        .filter((u) => u.team === 'player')
        .sort((a, b) => b.damageDealt - a.damageDealt),
    [combatUnits]
  );
  const enemyMeters = useMemo(
    () =>
      combatUnits
        .filter((u) => u.team === 'enemy')
        .sort((a, b) => b.damageDealt - a.damageDealt),
    [combatUnits]
  );
  const maxMeterDmg = Math.max(1, ...combatUnits.map((u) => u.damageDealt));

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0B0F1A] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="h-12 px-4 bg-[#101728] border-b border-slate-800/90 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              engineRef.current = null;
              onExit();
            }}
            className="flex items-center gap-1.5 text-slate-400 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Home className="w-4 h-4" />
            <span className="text-xs font-semibold">Menu Inicial</span>
          </button>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="font-display text-sm font-bold text-amber-200 whitespace-nowrap shrink-0">
              Arena de Testes
            </span>
          </div>
        </div>

        {/* Center Combat Controls */}
        <div className="flex items-center gap-2.5">
          {phase === 'PREP' ? (
            <button
              type="button"
              onClick={startCombat}
              className="px-4 py-1.5 rounded-md bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Iniciar Combate
            </button>
          ) : (
            <button
              type="button"
              onClick={resetCombat}
              className="px-4 py-1.5 rounded-md bg-amber-500/20 border border-amber-400/60 hover:bg-amber-500/30 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resetar Combate
            </button>
          )}

          {phase === 'PREP' && prepWaterSpots.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPlayerWaterSpotPool(generateWaterSpotPool('player'));
                setEnemyWaterSpotPool(generateWaterSpotPool('enemy'));
                setBanner('Spots de Água sorteados novamente (2 frontline ou 2 backline).');
              }}
              className="px-3 py-1.5 rounded-md bg-sky-500/15 border border-sky-400/50 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sortear Spots Água
            </button>
          )}

          {/* Speed Selector */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#0B0F1A] border border-slate-800">
            {([0.5, 1, 2] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setCombatSpeed(spd)}
                className={`px-2 py-1 rounded text-[11px] font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  combatSpeed === spd
                    ? 'bg-[#1C2740] text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Right Quick Clear Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={phase !== 'PREP'}
            onClick={() => spawnUnitOnSide('tita_ancestral', 'enemy', 1)}
            className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800/70 hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Titã Alvo
          </button>
          <button
            type="button"
            disabled={phase !== 'PREP'}
            onClick={() => {
              setPlayerUnits([]);
              setEnemyUnits([]);
              setSelectedUid(null);
            }}
            className="px-2.5 py-1.5 rounded-md border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 text-xs font-medium text-rose-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar Tudo
          </button>
        </div>
      </header>

      {/* Main 3-Column Sandbox Layout */}
      <div className="flex-1 min-h-0 p-2.5 grid grid-cols-12 gap-2.5 overflow-hidden">
        {/* Left Sidebar: Unlimited Champion & Item Picker */}
        <aside className="col-span-3 xl:col-span-3 bg-[#101728]/95 border border-slate-800/90 rounded-lg p-2.5 flex flex-col gap-2.5 min-h-0 overflow-hidden">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0B0F1A] border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setLeftTab('units');
                setEquippingItem(null);
              }}
              className={`py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                leftTab === 'units'
                  ? 'bg-[#1C2740] text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Peças ({CHAMPIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('items')}
              className={`py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                leftTab === 'items'
                  ? 'bg-[#1C2740] text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Itens ({ALL_ITEMS.length})
            </button>
          </div>

          {leftTab === 'units' ? (
            <>
              {/* Star Brush Selector */}
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] text-slate-400">Estrela ao colocar</span>
                <div className="flex items-center gap-1 p-0.5 rounded bg-[#0B0F1A] border border-slate-800">
                  {([1, 2, 3] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setBrushStar(st)}
                      className={`px-2 py-0.5 rounded text-xs font-bold transition-colors cursor-pointer ${
                        brushStar === st
                          ? 'bg-[#1C2740] text-amber-300'
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {'★'.repeat(st)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Class & Subclass Filter Bar */}
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'Todas'],
                    ['fogo', 'Fogo'],
                    ['agua', 'Água'],
                    ['divino', 'Divino'],
                    ['sombrio', 'Sombrio'],
                    ['tank', 'Tank'],
                    ['lutador', 'Lutador'],
                    ['atirador', 'Atirador'],
                    ['mago', 'Mago'],
                    ['dragao', 'Dragão'],
                    ['arcanjo', 'Arcanjos'],
                    ['fada', 'Fadas'],
                    ['fera', 'Feras'],
                    ['neutral', 'Neutros'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setClassFilter(key)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                      classFilter === key
                        ? 'bg-[#1E2B45] text-amber-200'
                        : 'bg-[#0B0F1A] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Champion Picker List */}
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
                {catalogList.map((champ) => {
                  const isBrush = brushChampId === champ.id && !equippingItem;
                  const tier = TIER_COLORS[champ.cost] ?? TIER_COLORS[1];
                  return (
                    <div
                      key={champ.id}
                      onClick={() => {
                        setBrushChampId(champ.id);
                        setEquippingItem(null);
                      }}
                      style={{
                        borderColor: isBrush ? '#FBBF24' : `${tier.border}99`,
                      }}
                      className={`group relative h-[76px] rounded-lg border-2 overflow-hidden flex items-end justify-between gap-2 px-2.5 py-2 transition-all cursor-pointer ${
                        isBrush ? 'ring-1 ring-amber-400/75 shadow-[0_0_12px_rgba(251,191,36,0.25)]' : 'hover:brightness-110'
                      }`}
                    >
                      {/* Full-bleed artwork background */}
                      <ChampionArtBackdrop
                        champId={champ.id}
                        imageClassName="group-hover:scale-105"
                      />
                      {/* Measured scrim for readability while leaving art vivid in the center */}
                      <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/90 via-[#070B14]/35 to-[#070B14]/75 pointer-events-none" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/88 via-transparent to-transparent pointer-events-none" />

                      <div className="relative z-10 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                            {champ.name}
                          </span>
                          <span
                            className="text-[10px] font-mono-tabular font-bold shrink-0 drop-shadow"
                            style={{ color: tier.text }}
                          >
                            T{champ.cost}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-200 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                          {champ.traits.length > 0
                            ? champ.traits.map((t) => TRAITS[t]?.name).join(' · ')
                            : champ.role}
                        </div>
                      </div>

                      <div className="relative z-10 flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={phase !== 'PREP'}
                          onClick={(e) => {
                            e.stopPropagation();
                            spawnUnitOnSide(champ.id, 'player', brushStar);
                          }}
                          title="Adicionar ao Seu Time"
                          className="px-2 py-1 rounded bg-[#070B14]/80 border border-emerald-400/60 hover:bg-emerald-500/30 disabled:opacity-40 text-[10px] font-semibold text-emerald-300 flex items-center gap-0.5 cursor-pointer backdrop-blur-[2px]"
                        >
                          <Plus className="w-3 h-3" />
                          Aliado
                        </button>
                        <button
                          type="button"
                          disabled={phase !== 'PREP'}
                          onClick={(e) => {
                            e.stopPropagation();
                            spawnUnitOnSide(champ.id, 'enemy', brushStar);
                          }}
                          title="Adicionar ao Time Inimigo"
                          className="px-2 py-1 rounded bg-[#070B14]/80 border border-rose-400/60 hover:bg-rose-500/30 disabled:opacity-40 text-[10px] font-semibold text-rose-300 flex items-center gap-0.5 cursor-pointer backdrop-blur-[2px]"
                        >
                          <Plus className="w-3 h-3" />
                          Inim.
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              {/* Item Type Filter */}
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'Todos'],
                    ['base', 'Básicos'],
                    ['complete', 'Completos'],
                    ['relic', 'Relíquia'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setItemCategoryFilter(key);
                      if (key === 'relic') setItemBaseFilter(null);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                      itemCategoryFilter === key
                        ? 'bg-[#1E2B45] text-amber-200'
                        : 'bg-[#0B0F1A] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Base Component Recipe Filter */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Feitos com:
                  </span>
                  {itemBaseFilter && (
                    <button
                      type="button"
                      onClick={() => setItemBaseFilter(null)}
                      className="text-[10px] text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {BASE_ITEMS.map((baseId) => {
                    const comp = ITEMS[baseId];
                    const active = itemBaseFilter === baseId;
                    return (
                      <button
                        key={baseId}
                        type="button"
                        onClick={() => {
                          setItemBaseFilter(active ? null : baseId);
                          if (itemCategoryFilter === 'relic') setItemCategoryFilter('all');
                        }}
                        className={`px-1.5 py-1 rounded border flex items-center gap-1.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-slate-800 bg-[#0B0F1A] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] border border-black/50 shrink-0"
                          style={{ backgroundColor: comp.color }}
                        />
                        <span className="text-[10px] font-medium truncate">{comp.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between px-0.5">
                <p className="text-[10px] text-slate-400">
                  Passe o mouse para detalhes · Clique para equipar.
                </p>
                <span className="text-[10px] font-mono-tabular text-slate-500 shrink-0">
                  {filteredSandboxItems.length} itens
                </span>
              </div>

              <div className="flex-1 overflow-y-auto pr-0.5">
                {filteredSandboxItems.length === 0 ? (
                  <p className="text-[11px] text-slate-500 text-center py-6">
                    Nenhum item encontrado para esse filtro.
                  </p>
                ) : (
                  <div className="grid grid-cols-5 gap-1.5">
                    {filteredSandboxItems.map((it) => {
                      const active = equippingItem === it.id;
                      return (
                        <ItemSquareTile
                          key={it.id}
                          itemId={it.id}
                          size="tray"
                          showLabel
                          selected={active}
                          hint="Clique para selecionar e depois clique em um campeão no tabuleiro."
                          onClick={() => setEquippingItem(active ? null : it.id)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Center: Live Interactive Hex Board */}
        <main className="col-span-6 xl:col-span-6 flex flex-col gap-2 min-h-0 relative">
          <div className="flex-1 min-h-0 relative">
            <HexArenaCanvas
              phase={phase}
              playerBoard={playerUnits}
              enemyPreview={enemyUnits}
              combatSnapshot={combatSnapshot}
              waterSpots={prepWaterSpots}
              selectedUnitUid={selectedUid}
              draggingUnitUid={draggingUid}
              draggedUnit={draggedUnitAsInstance}
              equippingItem={equippingItem}
              gold={50}
              maxBoardUnits={28}
              scoutingName={null}
              mergeFlashCoords={[]}
              sandboxMode={true}
              onLayoutChange={handleLayoutChange}
              onHexClick={handleHexClick}
              onUnitSelect={setSelectedUid}
              onStartBoardDrag={(uid) => {
                if (phase === 'PREP') setDraggingUid(uid);
              }}
              onDropOnHex={handleDropOnHex}
              onHoverUnit={setHoveredUnit}
            />

            {/* Top Banner */}
            {banner && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#101728]/95 border border-amber-500/45 px-4 py-1.5 rounded-md shadow-xl text-xs font-semibold text-amber-100 max-w-[90%] text-center">
                {banner}
              </div>
            )}

            {/* Hover Summary Card */}
            {hoveredUnit && !draggingUid && hoveredUnit.uid !== selectedUid && (
              <UnitHoverSummaryCard
                unit={hoveredUnit}
                activeTraits={hoveredUnit.team === 'player' ? playerTraits : enemyTraits}
                className="absolute top-3 left-3 z-20"
              />
            )}
          </div>

          {/* Bottom Quick Presets Bar */}
          <div className="bg-[#101728] border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-400 mr-1">Preencher Seu Time:</span>
              {(['fogo', 'agua', 'divino', 'sombrio'] as TraitId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  disabled={phase !== 'PREP'}
                  onClick={() => loadClassTeam(tid, 'player')}
                  className="px-2.5 py-1 rounded border border-slate-700 bg-[#162035] hover:border-amber-400/60 disabled:opacity-40 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer"
                >
                  Full {TRAITS[tid].name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-400 mr-1">Inimigo:</span>
              {(['fogo', 'agua', 'divino', 'sombrio'] as TraitId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  disabled={phase !== 'PREP'}
                  onClick={() => loadClassTeam(tid, 'enemy')}
                  className="px-2 py-1 rounded border border-slate-800 bg-[#191526] hover:border-rose-400/60 disabled:opacity-40 text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
                >
                  {TRAITS[tid].name}
                </button>
              ))}
            </div>
          </div>
        </main>

        {/* Right Sidebar: Unit Inspector, Team Synergies & Live Damage/Heal Meters */}
        <aside className="col-span-3 xl:col-span-3 bg-[#101728]/95 border border-slate-800/90 rounded-lg p-2.5 flex flex-col gap-2.5 min-h-0 overflow-hidden">
          <div className={`grid gap-1 p-1 rounded-md bg-[#0B0F1A] border border-slate-800 ${selectedEntity ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <button
              type="button"
              onClick={() => setRightTab('synergies')}
              className={`py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                rightTab === 'synergies'
                  ? 'bg-[#1C2740] text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sinergias
            </button>
            <button
              type="button"
              onClick={() => setRightTab('meters')}
              className={`py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                rightTab === 'meters'
                  ? 'bg-[#1C2740] text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Dano e Cura
            </button>
            {selectedEntity && (
              <button
                type="button"
                onClick={() => setRightTab('unit')}
                className={`py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  rightTab === 'unit'
                    ? 'bg-[#1C2740] text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Peça
              </button>
            )}
          </div>

          {rightTab === 'unit' && selectedEntity ? (() => {
            const def = CHAMPION_MAP[selectedEntity.champId];
            if (!def) return null;
            const teamTraits = selectedEntity.team === 'player' ? playerTraits : enemyTraits;
            const teamSpots =
              selectedEntity.team === 'player'
                ? activePlayerWaterSpots
                : activeEnemyWaterSpots;
            const onWaterSpot = isCoordOnWaterSpot(
              selectedEntity.col,
              selectedEntity.row,
              teamSpots
            );
            const stats = computeEffectiveUnitStats(
              def.id,
              selectedEntity.star,
              selectedEntity.items,
              traitSummariesToMap(teamTraits),
              { onWaterSpot }
            );
            if (!stats) return null;

            const liveUnit =
              phase !== 'PREP' && combatSnapshot
                ? combatSnapshot.units.find((u) => u.uid === selectedEntity.uid) ?? null
                : null;

            const displayHp = liveUnit ? `${Math.round(liveUnit.hp)}/${liveUnit.maxHp}` : `${stats.maxHp}`;
            const displayAd = liveUnit ? liveUnit.ad : stats.ad;
            const displayAp = liveUnit ? liveUnit.ap : stats.ap;
            const displayAs = liveUnit ? liveUnit.attackSpeed : stats.attackSpeed;
            const displayArmor = liveUnit ? liveUnit.armor : stats.armor;
            const displayMr = liveUnit ? liveUnit.mr : stats.mr;
            const displayMana = liveUnit
              ? `${Math.round(liveUnit.mana)}/${liveUnit.maxMana}`
              : `${stats.startMana}/${stats.maxMana}`;

            const hpDelta = stats.maxHp - stats.baseMaxHp;
            const adDelta = displayAd - stats.baseAd;
            const apBuffed = displayAp > stats.baseAp;
            const asBuffed = displayAs > stats.baseAttackSpeed + 0.001;
            const defBuffed = displayArmor > stats.baseArmor || displayMr > stats.baseMr;
            const manaReduced = (liveUnit ? liveUnit.maxMana : stats.maxMana) < stats.baseMaxMana;

            const tier = TIER_COLORS[def.cost] ?? TIER_COLORS[1];

            return (
              <div
                style={{ borderTopColor: tier.border }}
                className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-slate-700 border-t-2 bg-[#0D1424] flex flex-col"
              >
                {/* Full-bleed Portrait Banner */}
                <div className="relative h-32 w-full shrink-0 overflow-hidden">
                  <ChampionArtBackdrop champId={def.id} />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D1424] via-[#0D1424]/35 to-transparent pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => setSelectedUid(null)}
                    className="absolute top-2 right-2 z-10 p-1 rounded-full bg-[#070B14]/75 text-slate-200 hover:text-white hover:bg-[#070B14] transition-colors cursor-pointer"
                    aria-label="Fechar detalhes"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-2 left-3 right-3 z-10">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base font-bold text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                        {def.name}
                      </span>
                      <span className="text-xs font-bold text-amber-300 drop-shadow">
                        {'★'.repeat(selectedEntity.star)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-200 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {selectedEntity.team === 'player' ? 'Seu Time' : 'Time Inimigo'} ·{' '}
                      {def.traits.length > 0
                        ? def.traits.map((t) => TRAITS[t]?.name).join(' · ')
                        : def.role}
                    </div>
                  </div>
                </div>

                <div className="p-3 pt-2 space-y-2.5">
                  {/* Star Toggle (PREP only) */}
                  {phase === 'PREP' && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">Nível de Estrela</span>
                      <div className="flex items-center gap-1 p-0.5 rounded bg-[#0B0F1A] border border-slate-800">
                        {([1, 2, 3] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateSelectedStar(st)}
                            className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                              selectedEntity.star === st
                                ? 'bg-amber-500/25 text-amber-300'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {'★'.repeat(st)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Effective Stats Grid */}
                  <div className="grid grid-cols-3 gap-y-2 gap-x-2 text-[11px] font-mono-tabular py-2 border-y border-slate-800">
                    <div>
                      <span className="text-slate-500 block">Vida</span>
                      <span className="text-emerald-400 font-semibold">{displayHp}</span>
                      {!liveUnit && hpDelta > 0 && (
                        <span className="text-[10px] text-emerald-300/80 block">
                          +{hpDelta} bônus
                        </span>
                      )}
                      {liveUnit && liveUnit.shield > 0 && (
                        <span className="text-[10px] text-slate-200 block">
                          Escudo: {Math.round(liveUnit.shield)}
                        </span>
                      )}
                      {liveUnit && liveUnit.magicShield > 0 && (
                        <span className="text-[10px] text-purple-300 block">
                          Escudo Mágico: {Math.round(liveUnit.magicShield)}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500 block">AD</span>
                      <span className={`font-semibold ${adDelta > 0 ? 'text-amber-300' : 'text-amber-200'}`}>
                        {displayAd}
                      </span>
                      {adDelta > 0 && (
                        <span className="text-[10px] text-amber-300/80 block">
                          +{adDelta} bônus
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500 block">PdH (AP)</span>
                      <span className={`font-semibold ${apBuffed ? 'text-indigo-300' : 'text-slate-200'}`}>
                        {displayAp}%
                      </span>
                      {apBuffed && (
                        <span className="text-[10px] text-indigo-300/80 block">
                          +{displayAp - stats.baseAp}% bônus
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500 block">Vel. Atk</span>
                      <span className={`font-semibold ${asBuffed ? 'text-amber-300' : 'text-slate-200'}`}>
                        {displayAs.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Arm / RM</span>
                      <span className={`font-semibold ${defBuffed ? 'text-amber-300' : 'text-slate-200'}`}>
                        {displayArmor} / {displayMr}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Mana</span>
                      <span className={`font-semibold ${manaReduced ? 'text-cyan-300' : 'text-sky-400'}`}>
                        {displayMana}
                      </span>
                    </div>
                  </div>

                  {/* Active Buffs Breakdown */}
                  {stats.activeBuffs.length > 0 && (
                    <div className="space-y-0.5 pb-1 border-b border-slate-800">
                      <div className="text-[10px] text-slate-400">Buffs Aplicados nesta Peça</div>
                      {stats.activeBuffs.map((buff, idx) => (
                        <div key={idx} className="text-[11px] font-mono-tabular text-amber-300">
                          • {buff}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    <span className="font-semibold text-amber-200">{def.abilityName}: </span>
                    {def.abilityDesc}
                  </div>

                  {selectedEntity.items.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-slate-800">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="text-slate-400">
                          Itens Equipados ({selectedEntity.items.length}/3)
                        </span>
                        {phase === 'PREP' && (
                          <button
                            type="button"
                            onClick={clearSelectedItems}
                            className="text-amber-300 hover:text-amber-200 shrink-0 cursor-pointer"
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {selectedEntity.items.map((itemId, idx) => (
                          <ItemSquareTile
                            key={`${itemId}_${idx}`}
                            itemId={itemId}
                            size="md"
                            showLabel
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {phase === 'PREP' && (
                    <button
                      type="button"
                      onClick={removeSelected}
                      className="w-full py-1.5 rounded-md border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remover Peça (Del)
                    </button>
                  )}
                </div>
              </div>
            );
          })() : rightTab === 'synergies' ? (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-0.5">
              <div>
                <div className="text-[11px] font-semibold text-emerald-400 mb-1.5 px-1">
                  Seu Time ({playerUnits.length} peças)
                </div>
                <SynergyPanel traits={playerTraits} />
              </div>

              <div className="pt-3 border-t border-slate-800/80">
                <div className="text-[11px] font-semibold text-rose-400 mb-1.5 px-1">
                  Time Inimigo ({enemyUnits.length} peças)
                </div>
                <SynergyPanel traits={enemyTraits} />
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-0.5">
              {combatUnits.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6 px-2 leading-relaxed">
                  Inicie um combate para medir dano causado, dano sofrido e cura de todas as
                  unidades em tempo real.
                </p>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-emerald-400 px-1">
                      Seu Time
                    </div>
                    {playerMeters.map((u) => (
                      <div
                        key={u.uid}
                        className="rounded-md border border-slate-800 bg-[#141D32]/90 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-100 truncate">
                            {u.name}{' '}
                            <span className="text-[10px] text-amber-300">
                              {'★'.repeat(u.star)}
                            </span>
                          </span>
                          <span className="font-mono-tabular font-bold text-amber-200">
                            {u.damageDealt}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.round((u.damageDealt / maxMeterDmg) * 100)}%`,
                              backgroundColor: u.primaryColor,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400 mt-1">
                          <span>Recebido: {u.damageTaken}</span>
                          {u.healingDone > 0 && (
                            <span className="text-emerald-400">Cura: {u.healingDone}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-slate-800/80">
                    <div className="text-[11px] font-semibold text-rose-400 px-1">
                      Time Inimigo
                    </div>
                    {enemyMeters.map((u) => (
                      <div
                        key={u.uid}
                        className="rounded-md border border-slate-800 bg-[#181426]/90 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-100 truncate">
                            {u.name}{' '}
                            <span className="text-[10px] text-amber-300">
                              {'★'.repeat(u.star)}
                            </span>
                          </span>
                          <span className="font-mono-tabular font-bold text-rose-200">
                            {u.damageDealt}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.round((u.damageDealt / maxMeterDmg) * 100)}%`,
                              backgroundColor: u.primaryColor,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400 mt-1">
                          <span>Recebido: {u.damageTaken}</span>
                          {u.healingDone > 0 && (
                            <span className="text-emerald-400">Cura: {u.healingDone}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
