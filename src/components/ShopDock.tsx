import React from 'react';
import { Coins, Lock, RefreshCw, Sparkles, Trash2, Unlock, ArrowUpCircle } from 'lucide-react';
import {
  CHAMPION_MAP,
  getBenchFullUpgradeSlots,
  getSellValue,
  MAX_PLAYER_LEVEL,
  SHOP_ODDS,
  TIER_COLORS,
  TRAITS,
  XP_TO_LEVEL,
} from '../game/data';
import { ItemId, RoundPhase, ShopSlot, UnitInstance } from '../game/types';
import { ChampionArtBackdrop } from './ChampionArtBackdrop';
import { ItemSquareTile } from './ItemSquareTile';

interface ShopDockProps {
  gold: number;
  level: number;
  xp: number;
  shop: ShopSlot[];
  shopLocked: boolean;
  benchUnits: UnitInstance[];
  allOwnedUnits: UnitInstance[];
  selectedUnitUid: string | null;
  draggingUnitUid: string | null;
  equippingItem: ItemId | null;
  isRemovingItems?: boolean;
  isDraggingItem?: boolean;
  phase: RoundPhase;
  divineActive: boolean;
  divineRollCounter: number;
  isDivineShop: boolean;
  onBuyChampion: (slotIndex: number) => void;
  onReroll: () => void;
  onBuyXp: () => void;
  onToggleLock: () => void;
  onBenchSlotClick: (benchIndex: number) => void;
  onStartBenchDrag: (uid: string) => void;
  onDropOnBench: (benchIndex: number) => void;
  onDropItemOnBench?: (benchIndex: number) => void;
  onSellUnit: (uid: string) => void;
  onHoverUnit?: (
    unit: {
      uid: string;
      champId: string;
      star: 1 | 2 | 3;
      items: ItemId[];
      team: 'player' | 'enemy';
      location?: 'board' | 'bench';
    } | null
  ) => void;
}

export const ShopDock: React.FC<ShopDockProps> = ({
  gold,
  level,
  xp,
  shop,
  shopLocked,
  benchUnits,
  allOwnedUnits,
  selectedUnitUid,
  draggingUnitUid,
  equippingItem,
  isRemovingItems = false,
  isDraggingItem = false,
  phase,
  divineActive,
  divineRollCounter,
  isDivineShop,
  onBuyChampion,
  onReroll,
  onBuyXp,
  onToggleLock,
  onBenchSlotClick,
  onStartBenchDrag,
  onDropOnBench,
  onDropItemOnBench,
  onSellUnit,
  onHoverUnit,
}) => {
  const xpNeeded = XP_TO_LEVEL[level] ?? 999;
  const isMaxLevel = level >= MAX_PLAYER_LEVEL;
  const xpPercent = isMaxLevel ? 100 : Math.min(100, Math.round((xp / xpNeeded) * 100));
  const odds = SHOP_ODDS[Math.min(MAX_PLAYER_LEVEL, Math.max(1, level))] ?? SHOP_ODDS[1];

  const draggedUnit = draggingUnitUid
    ? allOwnedUnits.find((u) => u.uid === draggingUnitUid) ?? null
    : null;
  const draggedSellValue = draggedUnit
    ? getSellValue(CHAMPION_MAP[draggedUnit.champId]?.cost ?? 1, draggedUnit.star)
    : 0;

  const countOwnedCopies = (champId: string): number => {
    let total = 0;
    for (const u of allOwnedUnits) {
      if (u.champId !== champId) continue;
      total += u.star === 3 ? 9 : u.star === 2 ? 3 : 1;
    }
    return total;
  };

  return (
    <div className="flex flex-col gap-2 shrink-0">
      {/* 9-Slot Bench Row */}
      <div className="bg-[#111829]/95 border border-slate-800/90 rounded-lg px-2.5 py-2 flex items-center gap-2">
        <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap shrink-0 pr-1">
          Banco
        </span>
        <div className="grid grid-cols-9 gap-1.5 flex-1">
          {Array.from({ length: 9 }).map((_, idx) => {
            const unit = benchUnits.find((u) => u.benchIndex === idx) ?? null;
            const def = unit ? CHAMPION_MAP[unit.champId] : null;
            const tier = def ? TIER_COLORS[def.cost] : null;
            const isSelected = unit && selectedUnitUid === unit.uid;
            const canEquip = Boolean(equippingItem && unit && unit.items.length < 3);
            const canRemove = Boolean(isRemovingItems && unit && unit.items.length > 0);

            return (
              <div
                key={idx}
                draggable={false}
                onPointerUp={() => {
                  if (isDraggingItem && onDropItemOnBench) {
                    onDropItemOnBench(idx);
                    return;
                  }
                  if (draggingUnitUid) {
                    onDropOnBench(idx);
                  }
                }}
                onClick={() => onBenchSlotClick(idx)}
                onMouseEnter={() => {
                  if (unit && onHoverUnit) {
                    onHoverUnit({
                      uid: unit.uid,
                      champId: unit.champId,
                      star: unit.star,
                      items: unit.items,
                      team: 'player',
                      location: 'bench',
                    });
                  }
                }}
                onMouseLeave={() => {
                  if (onHoverUnit) onHoverUnit(null);
                }}
                onPointerDown={(e) => {
                  if (e.button === 0 && unit && !equippingItem && !isRemovingItems) {
                    e.preventDefault();
                    onStartBenchDrag(unit.uid);
                  }
                }}
                className={`group relative h-16 rounded-md border overflow-hidden flex items-end transition-all select-none cursor-pointer ${
                  unit
                    ? isSelected
                      ? 'border-amber-400 ring-1 ring-amber-400/80'
                      : canRemove
                        ? 'border-cyan-400 border-dashed ring-1 ring-cyan-400/70'
                        : canEquip
                          ? 'border-amber-300 border-dashed ring-1 ring-amber-300/60'
                          : 'border-slate-700/90 hover:border-slate-400'
                    : draggingUnitUid
                      ? 'border-amber-500/40 bg-[#0E1525] hover:bg-amber-500/10 items-center justify-center'
                      : 'border-slate-800/80 bg-[#0B0F1A]/80 hover:border-slate-700 items-center justify-center'
                }`}
                style={unit && tier && !isSelected ? { borderBottomColor: tier.border, borderBottomWidth: 2 } : undefined}
              >
                {unit && def && tier ? (
                  <>
                    <ChampionArtBackdrop
                      champId={unit.champId}
                      imageClassName="group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060912]/92 via-[#060912]/25 to-transparent pointer-events-none" />
                    <div
                      className={`absolute top-1 left-1.5 z-10 text-[10px] font-bold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                        unit.star === 3
                          ? 'text-amber-300'
                          : unit.star === 2
                            ? 'text-slate-100'
                            : 'text-amber-500'
                      }`}
                    >
                      {unit.star === 3 ? '★★★' : unit.star === 2 ? '★★' : '★'}
                    </div>
                    <div className="relative z-10 w-full px-1.5 pb-1 flex items-end justify-between gap-1 min-w-0">
                      <span className="text-[11px] font-bold text-slate-50 truncate leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                        {def.name}
                      </span>
                      {unit.items.length > 0 && (
                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                          onPointerDown={(e) => e.stopPropagation()}
                        >
                          {unit.items.map((it, i) => (
                            <ItemSquareTile
                              key={`${it}_${i}`}
                              itemId={it}
                              size="xs"
                              suppressTooltip={Boolean(draggingUnitUid || isDraggingItem)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <span className="text-[10px] font-mono-tabular text-slate-700">
                    {idx + 1}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Shop & Economy Dock */}
      <div
        className={`bg-[#111829] rounded-lg p-2.5 grid grid-cols-12 gap-2.5 items-stretch border transition-colors ${
          isDivineShop
            ? 'border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.18)]'
            : 'border-slate-800'
        }`}
      >
        {/* Left: Level, XP, Reroll & Odds */}
        <div className="col-span-12 lg:col-span-3 flex flex-col justify-between gap-2 pr-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold text-slate-100 whitespace-nowrap">
                Nível <span className="font-mono-tabular text-amber-300">{level}</span>
              </span>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                {isMaxLevel ? 'MÁX' : `${xp}/${xpNeeded} XP`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{gold}</span>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-200"
              style={{ width: `${xpPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={gold < 4 || isMaxLevel}
              onClick={onBuyXp}
              className="px-2.5 py-2 rounded-md border border-slate-700 bg-[#18233A] hover:bg-[#1E2C47] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-100 flex items-center justify-between gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <ArrowUpCircle className="w-3.5 h-3.5 text-sky-400" />
                XP (F)
              </span>
              <span className="font-mono-tabular text-amber-300">4g</span>
            </button>

            <button
              type="button"
              disabled={gold < 2}
              onClick={onReroll}
              className="px-2.5 py-2 rounded-md border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-amber-100 flex items-center justify-between gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
                Atualizar (D)
              </span>
              <span className="font-mono-tabular text-amber-300">2g</span>
            </button>
          </div>

          {/* Shop Tier Odds + Lock */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-400">
            <div className="flex items-center gap-1.5 truncate">
              <span className="text-slate-300">1g:{odds[0]}%</span>
              <span className="text-emerald-400">2g:{odds[1]}%</span>
              <span className="text-sky-400">3g:{odds[2]}%</span>
              <span className="text-purple-400">4g:{odds[3]}%</span>
              <span className="text-amber-400">5g:{odds[4]}%</span>
              {isDivineShop ? (
                <span
                  className="text-amber-300 font-bold"
                  title="Loja Divina ativa: todos os 5 campeões são da classe Divino!"
                >
                  · Loja Divina!
                </span>
              ) : divineActive ? (
                <span
                  className="text-amber-300 font-semibold"
                  title="Classe Divino ativa: a cada 4 rolagens da loja (automáticas ou compradas), abre uma loja somente com peças Divino."
                >
                  · Divino {divineRollCounter}/4
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onToggleLock}
              title={shopLocked ? 'Destravar loja' : 'Travar loja para a próxima rodada'}
              className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                shopLocked
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {shopLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              {shopLocked ? 'Travada' : 'Travar'}
            </button>
          </div>
        </div>

        {/* Right: 5 Champion Shop Cards OR Contextual Sell Drop Zone when dragging */}
        <div className="col-span-12 lg:col-span-9">
          {draggedUnit && (phase === 'PREP' || draggedUnit.location === 'bench') ? (
            <div
              onPointerUp={() => onSellUnit(draggedUnit.uid)}
              className="h-full min-h-[136px] rounded-lg border-2 border-dashed border-amber-400/80 bg-amber-500/10 hover:bg-amber-500/20 flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <Trash2 className="w-5 h-5 text-amber-300" />
              <div className="text-sm font-semibold text-amber-100">
                Solte aqui para vender {CHAMPION_MAP[draggedUnit.champId]?.name} por{' '}
                <span className="font-mono-tabular text-amber-300">+{draggedSellValue}g</span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2 h-full">
              {shop.map((slot) => {
                if (slot.purchased || !slot.champId) {
                  return (
                    <div
                      key={slot.slotIndex}
                      className="rounded-lg border border-slate-800/60 bg-[#0B0F1A]/60 h-[136px] flex items-center justify-center text-[11px] text-slate-600"
                    >
                      {slot.purchased ? 'Comprado' : 'Indisponível'}
                    </div>
                  );
                }

                const def = CHAMPION_MAP[slot.champId];
                if (!def) return null;
                const tier = TIER_COLORS[def.cost] ?? TIER_COLORS[1];
                const isBenchFull = benchUnits.length >= 9;
                const benchFullUpgrade = isBenchFull
                  ? getBenchFullUpgradeSlots(def.id, slot.slotIndex, shop, allOwnedUnits)
                  : null;
                const multiCopies = benchFullUpgrade?.copiesNeeded ?? 1;
                const multiCost = def.cost * multiCopies;
                const canAfford = gold >= def.cost;
                const owned = countOwnedCopies(def.id);
                const willUpgrade = owned % 3 === 2 || Boolean(benchFullUpgrade);
                const hasPair = owned > 0;

                return (
                  <button
                    key={slot.slotIndex}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyChampion(slot.slotIndex)}
                    onMouseEnter={() => {
                      if (onHoverUnit) {
                        onHoverUnit({
                          uid: `shop_${slot.slotIndex}_${def.id}`,
                          champId: def.id,
                          star: 1,
                          items: [],
                          team: 'player',
                          location: 'bench',
                        });
                      }
                    }}
                    onMouseLeave={() => {
                      if (onHoverUnit) onHoverUnit(null);
                    }}
                    title={
                      benchFullUpgrade && multiCopies > 1
                        ? `Banco cheio: clique para comprar ${multiCopies}x ${def.name} (${multiCost}g) e subir de nível automaticamente.`
                        : undefined
                    }
                    style={{ borderColor: willUpgrade ? '#FBBF24' : tier.border }}
                    className={`group relative rounded-lg border-2 overflow-hidden bg-[#0E1629] disabled:opacity-50 disabled:cursor-not-allowed text-left flex flex-col justify-between transition-all h-[136px] cursor-pointer hover:brightness-110 ${
                      willUpgrade ? 'ring-2 ring-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.3)]' : ''
                    }`}
                  >
                    {/* Full-bleed Champion Splash Art Background */}
                    <ChampionArtBackdrop
                      champId={def.id}
                      imageClassName="group-hover:scale-105"
                    />

                    {/* Measured TFT scrims: keeps artwork crystal clear in the center while guaranteeing 4.5:1 text legibility */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060A14]/95 via-[#060A14]/20 to-transparent pointer-events-none" />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#060A14]/75 via-[#060A14]/15 to-transparent pointer-events-none" />

                    {/* Top Row: Left Stacked Traits (TFT style) & Right Upgrade Status */}
                    <div className="relative z-10 flex items-start justify-between gap-1 px-2 pt-2">
                      <div className="flex flex-col gap-0.5">
                        {def.traits.map((tid) => {
                          const tr = TRAITS[tid];
                          if (!tr) return null;
                          return (
                            <span
                              key={tid}
                              className="text-[11px] font-semibold leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                              style={{ color: tr.color }}
                            >
                              {tr.name}
                            </span>
                          );
                        })}
                      </div>

                      {willUpgrade ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/90 text-slate-950 text-[10px] font-bold flex items-center gap-0.5 whitespace-nowrap shrink-0 shadow">
                          <Sparkles className="w-2.5 h-2.5" />
                          {benchFullUpgrade && multiCopies > 1
                            ? `Fusão ×${multiCopies}!`
                            : 'Fusão!'}
                        </span>
                      ) : hasPair ? (
                        <span className="px-1.5 py-0.5 rounded bg-[#070B14]/80 text-sky-300 text-[10px] font-mono-tabular font-semibold whitespace-nowrap shrink-0">
                          {owned % 3}/3
                        </span>
                      ) : null}
                    </div>

                    {/* Bottom TFT Footer Strip: Champion Name + Ability + Gold Cost */}
                    <div
                      className="relative z-10 px-2.5 py-1.5 bg-[#070B14]/82 backdrop-blur-[2px] border-t"
                      style={{ borderTopColor: `${tier.border}88` }}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[13px] font-bold text-white truncate leading-tight drop-shadow">
                          {def.name}
                        </span>
                        <span className="flex items-center gap-0.5 text-xs font-mono-tabular font-bold text-amber-300 shrink-0">
                          <Coins className="w-3 h-3 text-amber-400" />
                          {benchFullUpgrade && multiCopies > 1 ? `${multiCost}` : def.cost}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-300/90 truncate leading-tight mt-0.5">
                        {def.abilityName}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
