import React from 'react';
import { Trash2, X } from 'lucide-react';
import { CHAMPION_MAP, getSellValue, TIER_COLORS, TRAITS } from '../game/data';
import { ActiveTraitSummary, ItemId } from '../game/types';
import { computeEffectiveUnitStats, traitSummariesToMap } from '../game/unitStats';
import { ChampionArtBackdrop } from './ChampionArtBackdrop';
import { ItemSquareTile } from './ItemSquareTile';

interface UnitInspectorProps {
  unit: {
    uid: string;
    champId: string;
    star: 1 | 2 | 3;
    items: ItemId[];
    team: 'player' | 'enemy';
    location?: 'board' | 'bench';
  };
  activeTraits?: ActiveTraitSummary[];
  onWaterSpot?: boolean;
  canSell: boolean;
  onSell?: () => void;
  onClose: () => void;
}

export const UnitInspector: React.FC<UnitInspectorProps> = ({
  unit,
  activeTraits = [],
  onWaterSpot = false,
  canSell,
  onSell,
  onClose,
}) => {
  const def = CHAMPION_MAP[unit.champId];
  if (!def) return null;

  const teamTraitsMap =
    unit.location === 'bench' ? new Map() : traitSummariesToMap(activeTraits);
  const stats = computeEffectiveUnitStats(def.id, unit.star, unit.items, teamTraitsMap, {
    onWaterSpot: unit.location !== 'bench' && onWaterSpot,
  });
  if (!stats) return null;

  const sellVal = getSellValue(def.cost, unit.star);
  const tier = TIER_COLORS[def.cost] ?? TIER_COLORS[1];

  const hpBuffed = stats.maxHp > stats.baseMaxHp;
  const adBuffed = stats.ad > stats.baseAd;
  const apBuffed = stats.ap > stats.baseAp;
  const asBuffed = stats.attackSpeed > stats.baseAttackSpeed + 0.001;
  const defBuffed = stats.armor > stats.baseArmor || stats.mr > stats.baseMr;
  const manaReduced = stats.maxMana < stats.baseMaxMana;

  return (
    <div
      style={{ borderTopColor: tier.border }}
      className="w-full rounded-xl border border-slate-700/90 border-t-2 bg-[#101728]/98 overflow-hidden shadow-xl"
    >
      {/* Full-bleed Portrait Banner */}
      <div className="relative h-36 w-full overflow-hidden">
        <ChampionArtBackdrop champId={def.id} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101728] via-[#101728]/35 to-transparent pointer-events-none" />
        <button
          type="button"
          onClick={onClose}
          className="absolute top-2.5 right-2.5 z-10 p-1 rounded-full bg-[#070B14]/75 text-slate-200 hover:text-white hover:bg-[#070B14] transition-colors cursor-pointer"
          aria-label="Fechar detalhes"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="absolute bottom-2.5 left-3.5 right-3.5 z-10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="text-base font-bold text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                {def.name}
              </h3>
              <span className="text-xs font-bold text-amber-300 shrink-0 drop-shadow">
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
          <div className="text-[11px] text-slate-200 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {def.traits.length > 0
              ? def.traits.map((t) => TRAITS[t]?.name).join(' · ')
              : def.title}
          </div>
        </div>
      </div>

      <div className="px-3.5 pb-3.5">

      {/* Effective Stats Grid (with active class/subclass/item buffs) */}
      <div className="grid grid-cols-3 gap-2 py-2.5 border-b border-slate-800 text-xs">
        <div>
          <div className="text-[10px] text-slate-400">Vida</div>
          <div className="font-mono-tabular font-semibold text-emerald-400">
            {stats.maxHp}
            {hpBuffed && (
              <span className="text-[10px] text-emerald-300/80 ml-1">
                (+{stats.maxHp - stats.baseMaxHp})
              </span>
            )}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">AD</div>
          <div className={`font-mono-tabular font-semibold ${adBuffed ? 'text-amber-300' : 'text-amber-200'}`}>
            {stats.ad}
            {adBuffed && (
              <span className="text-[10px] text-amber-300/80 ml-1">
                (+{stats.ad - stats.baseAd})
              </span>
            )}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">PdH (AP)</div>
          <div className={`font-mono-tabular font-semibold ${apBuffed ? 'text-indigo-300' : 'text-slate-200'}`}>
            {stats.ap}%
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Vel. Atk</div>
          <div className={`font-mono-tabular font-semibold ${asBuffed ? 'text-amber-300' : 'text-slate-200'}`}>
            {stats.attackSpeed.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Arm / RM</div>
          <div className={`font-mono-tabular font-semibold ${defBuffed ? 'text-amber-300' : 'text-slate-200'}`}>
            {stats.armor} / {stats.mr}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Mana</div>
          <div className={`font-mono-tabular font-semibold ${manaReduced ? 'text-cyan-300' : 'text-sky-400'}`}>
            {stats.startMana}/{stats.maxMana}
          </div>
        </div>
      </div>

      {/* Active Class / Subclass Buffs on this unit */}
      {stats.activeBuffs.length > 0 && (
        <div className="py-2 border-b border-slate-800 space-y-1">
          <div className="text-[10px] text-slate-400">Bônus de Sinergia Ativos</div>
          {stats.activeBuffs.map((b, i) => (
            <div key={i} className="text-[11px] font-mono-tabular text-amber-300">
              • {b}
            </div>
          ))}
        </div>
      )}

      {/* Ability */}
      <div className="py-2.5 border-b border-slate-800">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className="text-xs font-semibold text-amber-200">{def.abilityName}</span>
          <span className="text-[10px] font-mono-tabular text-slate-400">
            {def.spellPower.join(' / ')}
          </span>
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed">{def.abilityDesc}</p>
      </div>

      {/* Equipped items as side-by-side squares with full hover tooltips */}
      <div className="py-2.5 border-b border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-slate-400">
            Itens Equipados ({unit.items.length}/3)
          </span>
          {unit.items.length > 0 && (
            <span className="text-[10px] text-slate-500">Passe o mouse</span>
          )}
        </div>
        {unit.items.length > 0 ? (
          <div className="flex items-center gap-2">
            {unit.items.map((itemId, idx) => (
              <ItemSquareTile
                key={`${itemId}_${idx}`}
                itemId={itemId}
                size="md"
                showLabel
              />
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-slate-500">Nenhum item equipado</div>
        )}
      </div>

      {canSell && onSell && (
        <button
          type="button"
          onClick={onSell}
          className="mt-2.5 w-full py-2 px-3 rounded-md border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Vender (E) · +{sellVal}g
        </button>
      )}
      </div>
    </div>
  );
};
