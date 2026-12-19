import React from 'react';
import { CHAMPION_MAP, ITEMS, TIER_COLORS, TRAITS } from '../game/data';
import { ActiveTraitSummary, ItemId } from '../game/types';
import { computeEffectiveUnitStats, traitSummariesToMap } from '../game/unitStats';
import { ChampionArtBackdrop } from './ChampionArtBackdrop';
import { ItemSquareTile } from './ItemSquareTile';

export interface HoveredUnitSummaryTarget {
  uid: string;
  champId: string;
  star: 1 | 2 | 3;
  items: ItemId[];
  team: 'player' | 'enemy';
  location?: 'board' | 'bench';
}

interface UnitHoverSummaryCardProps {
  unit: HoveredUnitSummaryTarget | null;
  activeTraits?: ActiveTraitSummary[];
  onWaterSpot?: boolean;
  className?: string;
}

export const UnitHoverSummaryCard: React.FC<UnitHoverSummaryCardProps> = ({
  unit,
  activeTraits = [],
  onWaterSpot = false,
  className = '',
}) => {
  if (!unit) return null;
  const def = CHAMPION_MAP[unit.champId];
  if (!def) return null;

  const teamTraitsMap =
    unit.team === 'player' && unit.location !== 'bench'
      ? traitSummariesToMap(activeTraits)
      : new Map();
  const stats = computeEffectiveUnitStats(def.id, unit.star, unit.items, teamTraitsMap, {
    onWaterSpot: unit.location !== 'bench' && onWaterSpot,
  });
  if (!stats) return null;

  const tier = TIER_COLORS[def.cost] ?? TIER_COLORS[1];

  return (
    <div
      style={{ borderTopColor: tier.border }}
      className={`pointer-events-none w-[310px] rounded-xl border border-slate-700/95 border-t-2 bg-[#0C1323]/96 shadow-[0_16px_42px_rgba(0,0,0,0.75)] backdrop-blur-sm overflow-hidden ${className}`}
    >
      {/* Compact Header with Portrait */}
      <div className="relative h-20 w-full overflow-hidden">
        <ChampionArtBackdrop champId={def.id} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C1323] via-[#0C1323]/45 to-transparent" />
        <div className="absolute bottom-2 left-3 right-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-bold text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                {def.name}
              </span>
              <span className="text-xs font-bold text-amber-300 shrink-0">
                {unit.star === 3 ? '★★★' : unit.star === 2 ? '★★' : '★'}
              </span>
            </div>
            <span
              className="text-[11px] font-mono-tabular font-semibold shrink-0"
              style={{ color: def.isBoss ? '#FDE047' : tier.text }}
            >
              {def.isBoss ? 'Chefe' : def.isNeutral ? 'Neutro' : `${def.cost}g`}
            </span>
          </div>
          <div className="text-[11px] text-slate-200 truncate">
            {def.traits.length > 0
              ? def.traits.map((t) => TRAITS[t]?.name).join(' · ')
              : def.title}
          </div>
        </div>
      </div>

      <div className="px-3 pb-2.5 pt-2 space-y-2">
        {/* Summarized Compact Stats Line */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular border-b border-slate-800/90 pb-2">
          <span className="text-emerald-400 font-semibold">HP {stats.maxHp}</span>
          <span className="text-amber-200">AD {stats.ad}</span>
          <span className="text-indigo-300">PdH {stats.ap}%</span>
          <span className="text-slate-300">VA {stats.attackSpeed.toFixed(2)}</span>
          <span className="text-sky-400">
            {stats.startMana}/{stats.maxMana}
          </span>
        </div>

        {/* Full Ability Description */}
        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="text-xs font-bold text-amber-200">{def.abilityName}</span>
            <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
              {def.spellPower.join(' / ')}
            </span>
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed">{def.abilityDesc}</p>
        </div>

        {/* Equipped Items Side-by-Side Squares */}
        {unit.items.length > 0 && (
          <div className="pt-1.5 border-t border-slate-800/90 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {unit.items.map((itemId, idx) => (
                <ItemSquareTile
                  key={`${itemId}_${idx}`}
                  itemId={itemId}
                  size="sm"
                  suppressTooltip
                />
              ))}
            </div>
            <span className="text-[10px] text-slate-400 truncate">
              {unit.items.map((id) => ITEMS[id]?.name).filter(Boolean).join(' · ')}
            </span>
          </div>
        )}

        {/* Click for Details Cue */}
        <div className="pt-1 text-[10px] text-slate-400">
          Clique na unidade para ver atributos e itens detalhados
        </div>
      </div>
    </div>
  );
};
