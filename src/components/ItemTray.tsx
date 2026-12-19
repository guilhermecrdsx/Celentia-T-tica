import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Filter, RotateCcw, Sparkles, X } from 'lucide-react';
import { BASE_ITEMS, findCraftResult, ITEMS } from '../game/data';
import { ItemId } from '../game/types';
import { ItemSquareTile } from './ItemSquareTile';

export type ActiveItemAction =
  | { kind: 'item'; index: number; itemId: ItemId }
  | { kind: 'remover' };

type ItemCategoryFilter = 'all' | 'base' | 'complete' | 'relic';

interface ItemTrayProps {
  inventory: ItemId[];
  selectedItemIndex: number | null;
  removerSelected?: boolean;
  draggingAction?: ActiveItemAction | null;
  onSelectItem: (index: number | null) => void;
  onToggleRemover?: () => void;
  onStartItemDrag?: (action: ActiveItemAction, clientX: number, clientY: number) => void;
}

interface ItemDragGhostProps {
  action: ActiveItemAction | null;
  pos: { x: number; y: number } | null;
}

export const ItemDragGhost: React.FC<ItemDragGhostProps> = ({ action, pos }) => {
  if (!action || !pos) return null;

  if (action.kind === 'remover') {
    return (
      <div
        className="fixed z-[100] pointer-events-none flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border-2 border-cyan-300 bg-[#0B172A]/95 shadow-[0_0_20px_rgba(34,211,238,0.45)]"
        style={{
          left: pos.x,
          top: pos.y,
          transform: 'translate(-50%, -50%)',
        }}
      >
        <RotateCcw className="w-4 h-4 text-cyan-300 shrink-0" />
        <span className="text-xs font-bold text-cyan-100 whitespace-nowrap">Removedor</span>
      </div>
    );
  }

  const def = ITEMS[action.itemId];
  if (!def) return null;
  const isSpecial = Boolean(def.isSpecial);

  return (
    <div
      className={`fixed z-[100] pointer-events-none flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border-2 bg-[#0F172A]/95 shadow-2xl ${
        isSpecial
          ? 'border-yellow-300 shadow-[0_0_20px_rgba(253,224,71,0.45)]'
          : 'border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
      }`}
      style={{
        left: pos.x,
        top: pos.y,
        transform: 'translate(-50%, -50%)',
      }}
    >
      {isSpecial ? (
        <Sparkles className="w-4 h-4 text-yellow-300 shrink-0" />
      ) : (
        <span
          className="w-3.5 h-3.5 rounded-sm border border-black/60 shrink-0"
          style={{ backgroundColor: def.color }}
        />
      )}
      <span className="text-xs font-bold text-slate-50 whitespace-nowrap">{def.name}</span>
    </div>
  );
};

function matchesItemFilter(
  itemId: ItemId,
  category: ItemCategoryFilter,
  baseFilter: ItemId | null
): boolean {
  const def = ITEMS[itemId];
  if (!def) return false;

  if (category === 'base' && !def.isComponent) return false;
  if (category === 'complete' && (def.isComponent || def.isSpecial)) return false;
  if (category === 'relic' && !def.isSpecial) return false;

  if (baseFilter) {
    if (def.id === baseFilter) return true;
    if (def.recipe && (def.recipe[0] === baseFilter || def.recipe[1] === baseFilter)) {
      return true;
    }
    return false;
  }

  return true;
}

const ALL_RECIPES: Array<{ a: ItemId; b: ItemId; craftedId: ItemId }> = BASE_ITEMS.flatMap(
  (a, i) =>
    BASE_ITEMS.slice(i).flatMap((b) => {
      const craftedId = findCraftResult(a, b);
      return craftedId ? [{ a, b, craftedId }] : [];
    })
);

export const ItemTray: React.FC<ItemTrayProps> = ({
  inventory,
  selectedItemIndex,
  removerSelected = false,
  draggingAction = null,
  onSelectItem,
  onToggleRemover,
  onStartItemDrag,
}) => {
  const [removerRect, setRemoverRect] = useState<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  } | null>(null);
  const removerBtnRef = useRef<HTMLButtonElement | null>(null);
  const [showRecipes, setShowRecipes] = useState(false);

  // Inventory filter state
  const [trayCategory, setTrayCategory] = useState<ItemCategoryFilter>('all');
  const [trayBaseFilter, setTrayBaseFilter] = useState<ItemId | null>(null);

  // Recipe Guide modal filter state
  const [guideCategory, setGuideCategory] = useState<ItemCategoryFilter>('all');
  const [guideBaseFilter, setGuideBaseFilter] = useState<ItemId | null>(null);

  // Track pointer start coords to distinguish hold-and-drag from simple click
  const pointerDownPtRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDownAction = (
    e: React.PointerEvent,
    action: ActiveItemAction
  ) => {
    if (e.button !== 0 || !onStartItemDrag) return;
    e.preventDefault();
    pointerDownPtRef.current = { x: e.clientX, y: e.clientY };
    onStartItemDrag(action, e.clientX, e.clientY);
  };

  const wasDragGesture = (e: React.MouseEvent): boolean => {
    const start = pointerDownPtRef.current;
    pointerDownPtRef.current = null;
    if (!start) return false;
    return Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6;
  };

  const filteredInventory = useMemo(
    () =>
      inventory
        .map((itemId, idx) => ({ itemId, idx }))
        .filter(({ itemId }) => matchesItemFilter(itemId, trayCategory, trayBaseFilter)),
    [inventory, trayCategory, trayBaseFilter]
  );

  const filteredRecipes = useMemo(() => {
    if (guideCategory === 'base' || guideCategory === 'relic') return [];
    return ALL_RECIPES.filter((r) => {
      if (!guideBaseFilter) return true;
      return r.a === guideBaseFilter || r.b === guideBaseFilter;
    });
  }, [guideCategory, guideBaseFilter]);

  const showBaseSection =
    guideCategory === 'all' || guideCategory === 'base';
  const showRelicSection =
    (guideCategory === 'all' || guideCategory === 'relic') && !guideBaseFilter;
  const showCompleteSection =
    guideCategory === 'all' || guideCategory === 'complete';

  const isDraggingRemover = draggingAction?.kind === 'remover';
  const hasActiveTrayFilter = trayCategory !== 'all' || trayBaseFilter !== null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-800/80">
        <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
          Itens ({inventory.length})
        </h2>
        <button
          type="button"
          onClick={() => setShowRecipes(true)}
          className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          Receitas
        </button>
      </div>

      {/* Fixed Item Remover (always available, unlimited use, drag or click) */}
      {onToggleRemover && (
        <div className="relative">
          <button
            ref={removerBtnRef}
            type="button"
            draggable={false}
            onPointerDown={(e) => handlePointerDownAction(e, { kind: 'remover' })}
            onClick={(e) => {
              if (wasDragGesture(e)) return;
              onToggleRemover();
            }}
            onMouseEnter={() => {
              if (removerBtnRef.current) {
                const r = removerBtnRef.current.getBoundingClientRect();
                setRemoverRect({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
              }
            }}
            onMouseLeave={() => setRemoverRect(null)}
            className={`w-full rounded-md border px-2 py-1.5 flex items-center justify-between gap-2 transition-all select-none ${
              isDraggingRemover
                ? 'border-cyan-300 bg-cyan-500/25 opacity-60 cursor-grabbing'
                : removerSelected
                  ? 'border-cyan-300 bg-cyan-500/20 ring-1 ring-cyan-300 text-cyan-100 cursor-pointer'
                  : 'border-cyan-500/40 bg-[#0D1C2E] hover:border-cyan-400/80 hover:bg-cyan-500/10 text-cyan-200 cursor-grab'
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <RotateCcw className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="text-[11px] font-bold truncate">Removedor</span>
            </span>
            <span className="text-[9px] font-mono-tabular uppercase tracking-wider text-cyan-300 shrink-0">
              Fixo
            </span>
          </button>

          {removerRect && !draggingAction && typeof document !== 'undefined' &&
            createPortal(
              <div
                className="fixed z-[120] w-60 rounded-xl border border-cyan-500/55 bg-[#0B1222]/98 p-3 shadow-[0_14px_38px_rgba(0,0,0,0.75)] pointer-events-none"
                style={{
                  left: Math.min(window.innerWidth - 250, removerRect.right + 10),
                  top: Math.max(10, Math.min(window.innerHeight - 150, removerRect.top)),
                }}
              >
                <div className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" />
                  Removedor de Itens
                </div>
                <div className="text-[10px] text-cyan-400 font-mono-tabular mt-0.5">
                  Item Fixo · Uso Ilimitado
                </div>
                <p className="text-[11px] text-slate-200 mt-1.5 leading-relaxed">
                  Remove todos os itens equipados na unidade escolhida e os devolve ao seu inventário.
                </p>
                <p className="text-[10px] text-slate-400 mt-1.5">
                  Segure e arraste até uma unidade ou clique para selecionar.
                </p>
              </div>,
              document.body
            )}
        </div>
      )}

      {/* Compact Inventory Filter (shown when player holds 2+ items) */}
      {inventory.length >= 2 && (
        <div className="flex flex-col gap-1.5 bg-[#0B0F1A]/80 border border-slate-800/80 rounded-md p-1.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5">
              {(
                [
                  ['all', 'Todos'],
                  ['base', 'Básicos'],
                  ['complete', 'Completos'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTrayCategory(key)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold transition-colors cursor-pointer ${
                    trayCategory === key
                      ? 'bg-[#1E2B45] text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {hasActiveTrayFilter && (
              <button
                type="button"
                onClick={() => {
                  setTrayCategory('all');
                  setTrayBaseFilter(null);
                }}
                className="text-[9px] text-amber-400 hover:text-amber-300 cursor-pointer"
                title="Limpar filtro"
              >
                Limpar
              </button>
            )}
          </div>
          <div className="flex items-center gap-1">
            {BASE_ITEMS.map((baseId) => {
              const comp = ITEMS[baseId];
              const active = trayBaseFilter === baseId;
              return (
                <button
                  key={baseId}
                  type="button"
                  title={`Filtrar por ${comp.name}`}
                  onClick={() => setTrayBaseFilter(active ? null : baseId)}
                  className={`flex-1 h-5 rounded border flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400/70'
                      : 'border-slate-800 bg-[#121A2D] hover:border-slate-600'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] border border-black/50"
                    style={{ backgroundColor: comp.color }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {inventory.length === 0 ? (
        <p className="text-[11px] text-slate-500 px-1 py-1 leading-relaxed">
          Derrote guardiões e chefes de estágio (1-6, 2-6, 3-6...) para receber itens e a relíquia Cristal Solar.
        </p>
      ) : filteredInventory.length === 0 ? (
        <p className="text-[11px] text-slate-500 px-1 py-2 text-center">
          Nenhum item corresponde ao filtro atual.
        </p>
      ) : (
        <div className="grid grid-cols-4 gap-1.5">
          {filteredInventory.map(({ itemId, idx }) => {
            const isSelected = selectedItemIndex === idx;
            const isBeingDragged =
              draggingAction?.kind === 'item' && draggingAction.index === idx;
            return (
              <ItemSquareTile
                key={`${itemId}_${idx}`}
                itemId={itemId}
                size="tray"
                showLabel
                selected={isSelected}
                dragging={isBeingDragged}
                suppressTooltip={Boolean(draggingAction)}
                hint="Segure e arraste até um campeão (ou clique para equipar)."
                onPointerDown={(e) =>
                  handlePointerDownAction(e, { kind: 'item', index: idx, itemId })
                }
                onClick={(e) => {
                  if (wasDragGesture(e)) return;
                  onSelectItem(isSelected ? null : idx);
                }}
              />
            );
          })}
        </div>
      )}

      {removerSelected && (
        <div className="text-[11px] text-cyan-200 bg-cyan-500/10 border border-cyan-400/40 rounded-md px-2 py-1.5 flex items-center justify-between gap-2">
          <span className="truncate">Clique em um campeão para remover itens</span>
          {onToggleRemover && (
            <button
              type="button"
              onClick={onToggleRemover}
              className="text-cyan-300 hover:text-white shrink-0 cursor-pointer"
              aria-label="Cancelar removedor"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {!removerSelected && selectedItemIndex !== null && inventory[selectedItemIndex] && (
        <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/35 rounded-md px-2 py-1.5 flex items-center justify-between gap-2">
          <span className="truncate">
            Equipar: {ITEMS[inventory[selectedItemIndex]].name}
          </span>
          <button
            type="button"
            onClick={() => onSelectItem(null)}
            className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
            aria-label="Cancelar equipamento"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Guia de Forja de Itens Modal with Type + Base Component Filters */}
      {showRecipes && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowRecipes(false)}
        >
          <div
            className="w-full max-w-4xl rounded-xl border border-slate-700 bg-[#111829] p-5 shadow-2xl max-h-[86vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3 shrink-0">
              <div>
                <h3 className="font-display text-lg font-bold text-amber-200">
                  Guia de Forja de Itens
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Filtre por tipo ou clique em um componente básico para ver todos os itens forjados a partir dele.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRecipes(false)}
                className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar receitas"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col gap-2.5 pb-3 mb-3 border-b border-slate-800/80 shrink-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#0B0F1A] border border-slate-800">
                  {(
                    [
                      ['all', 'Todos (28)'],
                      ['base', 'Básicos (6)'],
                      ['complete', 'Completos (21)'],
                      ['relic', 'Relíquia (1)'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setGuideCategory(key);
                        if (key === 'relic') setGuideBaseFilter(null);
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                        guideCategory === key
                          ? 'bg-[#1E2B45] text-amber-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {guideBaseFilter && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-slate-400 flex items-center gap-1">
                      <Filter className="w-3 h-3 text-amber-400" />
                      Feitos com{' '}
                      <strong className="text-amber-200">
                        {ITEMS[guideBaseFilter]?.name}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setGuideBaseFilter(null)}
                      className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                    >
                      Limpar filtro
                    </button>
                  </div>
                )}
              </div>

              {/* Base Component Selector Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {BASE_ITEMS.map((baseId) => {
                  const comp = ITEMS[baseId];
                  const active = guideBaseFilter === baseId;
                  return (
                    <button
                      key={baseId}
                      type="button"
                      onClick={() => {
                        setGuideBaseFilter(active ? null : baseId);
                        if (guideCategory === 'relic') setGuideCategory('all');
                      }}
                      className={`rounded-lg border px-2.5 py-2 flex flex-col gap-0.5 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/60'
                          : 'border-slate-800 bg-[#0B0F1A] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3 h-3 rounded-sm border border-black/50 shrink-0"
                          style={{ backgroundColor: comp.color }}
                        />
                        <span
                          className={`text-[11px] font-semibold truncate ${
                            active ? 'text-amber-200' : 'text-slate-100'
                          }`}
                        >
                          {comp.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-tabular text-amber-300/90">
                        {comp.shortStat}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Filtered Content */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
              {/* Base Components detail view when filtering strictly 'base' */}
              {showBaseSection && guideCategory === 'base' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {BASE_ITEMS.filter((id) => !guideBaseFilter || id === guideBaseFilter).map(
                    (baseId) => {
                      const comp = ITEMS[baseId];
                      return (
                        <div
                          key={baseId}
                          className="rounded-lg border border-slate-800 bg-[#0B0F1A] p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-center gap-2">
                            <ItemSquareTile itemId={baseId} size="sm" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-100 truncate">
                                {comp.name}
                              </div>
                              <div className="text-[10px] text-slate-400">Componente Básico</div>
                            </div>
                          </div>
                          <div className="pt-2 border-t border-slate-800/80">
                            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">
                              Atributos
                            </div>
                            {comp.attributes.map((attr, i) => (
                              <div
                                key={i}
                                className="text-[11px] font-mono-tabular text-amber-200"
                              >
                                {attr}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}

              {/* Boss Relic Showcase: Cristal Solar */}
              {showRelicSection && (
                <div className="rounded-lg border border-yellow-300/45 bg-yellow-500/10 p-3 flex items-start gap-3">
                  <ItemSquareTile itemId="cristal_solar" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-yellow-200">
                        {ITEMS.cristal_solar.name}
                      </span>
                      <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider">
                        Relíquia de Chefe (Rodada X-6)
                      </span>
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-yellow-300/20">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        Atributos:{' '}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-amber-200">
                        {ITEMS.cristal_solar.attributes.join(' · ')}
                      </span>
                    </div>
                    {ITEMS.cristal_solar.bonusText && (
                      <div className="mt-1">
                        <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                          Bônus:{' '}
                        </span>
                        <span className="text-[11px] text-slate-200">
                          {ITEMS.cristal_solar.bonusText}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Completed Crafted Items */}
              {showCompleteSection && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {filteredRecipes.map(({ a, b, craftedId }) => {
                    const crafted = ITEMS[craftedId];
                    const compA = ITEMS[a];
                    const compB = ITEMS[b];
                    return (
                      <div
                        key={`${a}_${b}`}
                        className="rounded-lg border border-slate-800 bg-[#0B0F1A] p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemSquareTile itemId={craftedId} size="sm" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-100 truncate">
                                {crafted.name}
                              </div>
                              <div className="text-[10px] text-amber-300/80">Item Completo</div>
                            </div>
                          </div>
                        </div>

                        <div className="pt-1.5 border-t border-slate-800/80">
                          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">
                            Atributos
                          </div>
                          <div className="space-y-0.5">
                            {crafted.attributes.map((attr, idx) => (
                              <div
                                key={idx}
                                className="text-[11px] text-amber-200 font-mono-tabular leading-snug"
                              >
                                {attr}
                              </div>
                            ))}
                          </div>
                        </div>

                        {crafted.bonusText && (
                          <div className="pt-1.5 border-t border-slate-800/80">
                            <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold mb-0.5">
                              Bônus
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {crafted.bonusText}
                            </p>
                          </div>
                        )}

                        <div className="pt-1.5 border-t border-slate-800/80 flex items-center gap-1.5 text-[10px] text-slate-400 mt-auto">
                          <span className="uppercase tracking-wider font-semibold text-slate-500">
                            Receita:
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-200">
                            <span
                              className="w-2 h-2 rounded-[2px]"
                              style={{ backgroundColor: compA.color }}
                            />
                            {compA.name}
                          </span>
                          <span className="text-slate-500">+</span>
                          <span className="inline-flex items-center gap-1 text-slate-200">
                            <span
                              className="w-2 h-2 rounded-[2px]"
                              style={{ backgroundColor: compB.color }}
                            />
                            {compB.name}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
