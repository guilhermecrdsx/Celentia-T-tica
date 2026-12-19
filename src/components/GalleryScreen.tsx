import React, { useMemo, useState } from 'react';
import { CHAMPIONS, TIER_COLORS, TRAITS } from '../game/data';
import { TraitId } from '../game/types';
import { ChampionArtBackdrop } from './ChampionArtBackdrop';

const CLASS_ORDER: TraitId[] = ['fogo', 'agua', 'divino', 'sombrio'];
const SUBCLASS_ORDER: TraitId[] = [
  'tank',
  'lutador',
  'atirador',
  'mago',
  'dragao',
  'arcanjo',
  'fada',
  'fera',
];

export const GalleryScreen: React.FC = () => {
  const [selectedTrait, setSelectedTrait] = useState<'all' | TraitId>('all');
  const [selectedTier, setSelectedTier] = useState<number>(0);

  const filteredChampions = useMemo(() => {
    return CHAMPIONS.filter((c) => {
      if (selectedTrait !== 'all' && !c.traits.includes(selectedTrait)) return false;
      if (selectedTier !== 0 && c.cost !== selectedTier) return false;
      return true;
    }).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  }, [selectedTrait, selectedTier]);

  const activeTraitInfo = selectedTrait !== 'all' ? TRAITS[selectedTrait] : null;

  return (
    <div className="max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
      {/* Header & Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            Galeria de Campeões e Classes
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Consulte atributos base (1★), escalamento de habilidades (1★ / 2★ / 3★) e bônus de cada classe antes de entrar na arena.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111829] border border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedTrait('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTrait === 'all'
                  ? 'bg-[#1E2B45] text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todas ({CHAMPIONS.length})
            </button>
            {CLASS_ORDER.map((tid) => {
              const count = CHAMPIONS.filter((c) => c.traits.includes(tid)).length;
              const active = selectedTrait === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setSelectedTrait(tid)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1E2B45] text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {TRAITS[tid].name} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111829] border border-slate-800 overflow-x-auto">
            {SUBCLASS_ORDER.map((tid) => {
              const count = CHAMPIONS.filter((c) => c.traits.includes(tid)).length;
              const active = selectedTrait === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setSelectedTrait(tid)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1E2B45] text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {TRAITS[tid].name} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111829] border border-slate-800">
            <button
              type="button"
              onClick={() => setSelectedTier(0)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTier === 0
                  ? 'bg-[#1E2B45] text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos Tiers
            </button>
            {[1, 2, 3, 4, 5].map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setSelectedTier(tier)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTier === tier
                    ? 'bg-[#1E2B45] text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                T{tier}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Trait Reference */}
      {activeTraitInfo ? (
        <div className="rounded-lg border border-slate-800 bg-[#111829] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold" style={{ color: activeTraitInfo.color }}>
                {activeTraitInfo.name}
              </span>
              <span className="text-[11px] text-slate-500">
                {activeTraitInfo.category === 'subclasse' ? 'Subclasse' : 'Classe Principal'}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {activeTraitInfo.description}
            </p>
          </div>
          <div className="flex flex-col gap-1 text-xs">
            {activeTraitInfo.breakpoints
              .filter((bp) => !bp.hidden)
              .map((bp, i) => (
                <div key={bp.count} className="flex items-baseline gap-2 text-slate-200">
                  <span className="font-mono-tabular font-bold text-amber-300 shrink-0">
                    Nvl {i + 1} ({bp.count}):
                  </span>
                  <span>{bp.summary}</span>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-400 tracking-wide">
              Classes Principais ({CLASS_ORDER.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {CLASS_ORDER.map((tid) => {
                const tr = TRAITS[tid];
                const visibleBreakpoints = tr.breakpoints.filter((bp) => !bp.hidden);
                return (
                  <div
                    key={tid}
                    className="rounded-lg border border-slate-800/90 bg-[#111829] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <span className="text-sm font-bold" style={{ color: tr.color }}>
                          {tr.name}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-slate-400">
                          {visibleBreakpoints.map((b) => b.count).join(' / ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{tr.description}</p>
                    </div>
                    <div className="border-t border-slate-800/80 pt-2 space-y-1">
                      {visibleBreakpoints.map((bp) => (
                        <div key={bp.count} className="text-[11px] text-slate-300 flex gap-1.5">
                          <span className="font-mono-tabular text-amber-300 shrink-0">
                            ({bp.count})
                          </span>
                          <span>{bp.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-400 tracking-wide">
              Subclasses ({SUBCLASS_ORDER.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {SUBCLASS_ORDER.map((tid) => {
                const tr = TRAITS[tid];
                const visibleBreakpoints = tr.breakpoints.filter((bp) => !bp.hidden);
                return (
                  <div
                    key={tid}
                    className="rounded-lg border border-slate-800/90 bg-[#111829] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <span className="text-sm font-bold" style={{ color: tr.color }}>
                          {tr.name}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-slate-400">
                          {visibleBreakpoints.map((b) => b.count).join(' / ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{tr.description}</p>
                    </div>
                    <div className="border-t border-slate-800/80 pt-2 space-y-1">
                      {visibleBreakpoints.map((bp) => (
                        <div key={bp.count} className="text-[11px] text-slate-300 flex gap-1.5">
                          <span className="font-mono-tabular text-amber-300 shrink-0">
                            ({bp.count})
                          </span>
                          <span>{bp.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Champions Grid */}
      {filteredChampions.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#111829] p-8 text-center text-sm text-slate-400">
          Nenhuma unidade encontrada para esta combinação de classe e tier.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
          {filteredChampions.map((champ) => {
            const tier = TIER_COLORS[champ.cost] ?? TIER_COLORS[1];

            return (
              <article
                key={champ.id}
                style={{ borderColor: `${tier.border}88`, borderTopColor: tier.border }}
                className="group rounded-xl border border-t-2 bg-[#111829] overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-600"
              >
                <div className="relative h-52 w-full overflow-hidden">
                  <ChampionArtBackdrop
                    champId={champ.id}
                    imageClassName="group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111829] via-[#111829]/30 to-transparent pointer-events-none" />

                  <div className="absolute top-3 right-3 z-10 px-2 py-0.5 rounded bg-[#070B14]/80 backdrop-blur-[2px] border border-amber-400/35 text-xs font-mono-tabular font-bold text-amber-300">
                    {champ.cost}g
                  </div>

                  <div className="absolute bottom-3 left-4 right-4 z-10">
                    <h2 className="text-xl font-bold text-white truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                      {champ.name}
                    </h2>
                    <div className="text-xs text-slate-200 flex items-center gap-1.5 flex-wrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                      {champ.traits.map((tid, idx) => {
                        const tr = TRAITS[tid];
                        if (!tr) return null;
                        return (
                          <React.Fragment key={tid}>
                            {idx > 0 && (
                              <span aria-hidden="true" className="text-slate-400">
                                ·
                              </span>
                            )}
                            <span style={{ color: tr.color }} className="font-semibold">
                              {tr.name}
                            </span>
                          </React.Fragment>
                        );
                      })}
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <span className="font-mono-tabular font-medium" style={{ color: tier.text }}>
                        Tier {champ.cost}
                      </span>
                      {champ.requiresUnlock === 'sombrio_2' && (
                        <>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="text-purple-300 font-semibold">
                            Desbloqueável (Sombrio 2 · Extra)
                          </span>
                        </>
                      )}
                      {champ.requiresUnlock === 'sombrio_4' && (
                        <>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="text-purple-300 font-semibold">
                            Desbloqueável (Sombrio 4 · Extra)
                          </span>
                        </>
                      )}
                      {champ.requiresUnlock === 'divino_all_3' && (
                        <>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="text-amber-300 font-semibold">
                            Secreto (Divino ★★★ · Extra)
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 pt-3 flex-1 flex flex-col justify-between gap-3">
                  <div className="grid grid-cols-3 gap-y-2 gap-x-3 pb-3 border-b border-slate-800/80 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-500">Vida</div>
                      <div className="font-mono-tabular font-semibold text-emerald-400">
                        {champ.maxHp}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">AD</div>
                      <div className="font-mono-tabular font-semibold text-amber-200">
                        {champ.ad}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Vel. Atk</div>
                      <div className="font-mono-tabular font-semibold text-slate-200">
                        {champ.attackSpeed.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Arm / RM</div>
                      <div className="font-mono-tabular font-semibold text-slate-200">
                        {champ.armor} / {champ.mr}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Alcance</div>
                      <div className="font-mono-tabular font-semibold text-slate-200">
                        {champ.range} hex
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Mana</div>
                      <div className="font-mono-tabular font-semibold text-sky-400">
                        {champ.startMana}/{champ.maxMana}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-200">
                        {champ.abilityName}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                        {champ.spellPower.join(' / ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {champ.abilityDesc}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
