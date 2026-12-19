import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';
import { ITEMS } from '../game/data';
import { ItemDef, ItemId } from '../game/types';

export function formatItemAttributes(item: ItemDef): string[] {
  return item.attributes;
}

interface ItemTooltipPortalProps {
  itemId: ItemId;
  anchorRect: { left: number; right: number; top: number; bottom: number };
  hint?: string;
}

export const ItemTooltipPortal: React.FC<ItemTooltipPortalProps> = ({
  itemId,
  anchorRect,
  hint,
}) => {
  const def = ITEMS[itemId];
  if (!def || typeof document === 'undefined') return null;

  const hasBonus = Boolean(def.bonusText && def.bonusText.trim().length > 0);
  const hasRecipe = Boolean(def.recipe);

  const tooltipW = 264;
  const estH = 128 + def.attributes.length * 18 + (hasBonus ? 68 : 0) + (hasRecipe ? 52 : 0) + (hint ? 26 : 0);
  const margin = 10;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = anchorRect.right + margin;
  if (left + tooltipW > vw - margin) {
    left = anchorRect.left - tooltipW - margin;
  }
  if (left < margin) {
    left = Math.max(margin, Math.min(vw - tooltipW - margin, anchorRect.left));
  }

  let top = anchorRect.top;
  if (top + estH > vh - margin) {
    top = Math.max(margin, vh - estH - margin);
  }
  if (top < margin) top = margin;

  const categoryLabel = def.isSpecial
    ? 'Relíquia Especial'
    : def.isComponent
      ? 'Componente Básico'
      : 'Item Completo';

  const compA = def.recipe ? ITEMS[def.recipe[0]] : null;
  const compB = def.recipe ? ITEMS[def.recipe[1]] : null;

  return createPortal(
    <div
      className="fixed z-[120] pointer-events-none w-[264px] rounded-xl border border-slate-700/95 bg-[#0B1222]/98 p-3 shadow-[0_14px_38px_rgba(0,0,0,0.78)] backdrop-blur-sm"
      style={{ left, top }}
    >
      {/* Nome & Tipo do item */}
      <div className="flex items-center gap-2.5">
        {def.isSpecial ? (
          <span className="w-7 h-7 rounded-md border border-yellow-300/70 bg-yellow-400/20 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-yellow-300" />
          </span>
        ) : (
          <span
            className="w-7 h-7 rounded-md border border-black/50 shrink-0 shadow-inner"
            style={{ backgroundColor: def.color }}
          />
        )}
        <div className="min-w-0">
          <div className="text-[13px] font-bold text-slate-50 leading-tight truncate">
            {def.name}
          </div>
          <div
            className={`text-[10px] font-medium mt-0.5 ${
              def.isSpecial
                ? 'text-yellow-300'
                : def.isComponent
                  ? 'text-slate-400'
                  : 'text-amber-300/90'
            }`}
          >
            {categoryLabel}
          </div>
        </div>
      </div>

      {/* ---------- Atributos (shown strictly once) ---------- */}
      <div className="mt-2.5 pt-2 border-t border-slate-700/80">
        <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
          Atributos
        </div>
        <div className="space-y-0.5">
          {def.attributes.map((attr, i) => (
            <div
              key={i}
              className="text-[11px] font-mono-tabular font-semibold text-amber-200 leading-snug"
            >
              {attr}
            </div>
          ))}
        </div>
      </div>

      {/* ---------- Bônus (only shown when item has an extra bonus effect) ---------- */}
      {hasBonus && (
        <div className="mt-2.5 pt-2 border-t border-slate-700/80">
          <div className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider mb-1">
            Bônus
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed">{def.bonusText}</p>
        </div>
      )}

      {/* ---------- Receita (only shown for crafted items) ---------- */}
      {hasRecipe && compA && compB && (
        <div className="mt-2.5 pt-2 border-t border-slate-700/80">
          <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
            Receita
          </div>
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-200">
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-[2px] border border-black/50 shrink-0"
                style={{ backgroundColor: compA.color }}
              />
              <span className="font-medium">{compA.name}</span>
            </span>
            <span className="text-slate-500 font-bold">+</span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-[2px] border border-black/50 shrink-0"
                style={{ backgroundColor: compB.color }}
              />
              <span className="font-medium">{compB.name}</span>
            </span>
          </div>
        </div>
      )}

      {hint && (
        <p className="text-[10px] text-slate-400 mt-2.5 pt-1.5 border-t border-slate-800/80">
          {hint}
        </p>
      )}
    </div>,
    document.body
  );
};

interface ItemSquareTileProps {
  itemId: ItemId;
  size?: 'xs' | 'sm' | 'md' | 'tray';
  selected?: boolean;
  dragging?: boolean;
  showLabel?: boolean;
  hint?: string;
  suppressTooltip?: boolean;
  onPointerDown?: (e: React.PointerEvent) => void;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
}

export const ItemSquareTile: React.FC<ItemSquareTileProps> = ({
  itemId,
  size = 'md',
  selected = false,
  dragging = false,
  showLabel = false,
  hint,
  suppressTooltip = false,
  onPointerDown,
  onClick,
  className = '',
}) => {
  const def = ITEMS[itemId];
  const tileRef = useRef<HTMLButtonElement | null>(null);
  const [anchorRect, setAnchorRect] = useState<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  } | null>(null);

  useEffect(() => {
    if (suppressTooltip && anchorRect) {
      setAnchorRect(null);
    }
  }, [suppressTooltip, anchorRect]);

  if (!def) return null;
  const isSpecial = Boolean(def.isSpecial);
  const isInteractive = Boolean(onClick || onPointerDown);

  const sizeClass =
    size === 'xs'
      ? 'w-4 h-4 rounded-[3px]'
      : size === 'sm'
        ? 'w-7 h-7 rounded-md'
        : size === 'md'
          ? 'w-10 h-10 rounded-md'
          : 'w-full aspect-square rounded-md p-1';

  const swatchClass =
    size === 'xs'
      ? 'w-2.5 h-2.5 rounded-[2px]'
      : size === 'sm'
        ? 'w-3.5 h-3.5 rounded-[3px]'
        : size === 'md'
          ? 'w-5 h-5 rounded-sm'
          : 'w-4 h-4 rounded-sm';

  const openTooltip = () => {
    if (suppressTooltip || !tileRef.current) return;
    const r = tileRef.current.getBoundingClientRect();
    setAnchorRect({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  };

  return (
    <>
      <button
        ref={tileRef}
        type="button"
        draggable={false}
        onPointerDown={onPointerDown}
        onClick={(e) => {
          if (onClick) {
            onClick(e);
          }
        }}
        onMouseEnter={openTooltip}
        onMouseLeave={() => setAnchorRect(null)}
        onFocus={openTooltip}
        onBlur={() => setAnchorRect(null)}
        aria-label={`${def.name}: ${def.shortStat}`}
        className={`${sizeClass} border flex flex-col items-center justify-center transition-all select-none shrink-0 ${
          dragging
            ? 'border-amber-300 bg-amber-500/25 opacity-55 scale-95 cursor-grabbing'
            : selected
              ? 'border-amber-400 bg-amber-500/20 scale-105 ring-1 ring-amber-400 cursor-pointer'
              : isSpecial
                ? 'border-yellow-300/80 bg-yellow-500/15 hover:border-yellow-200 shadow-[0_0_10px_rgba(253,224,71,0.22)]'
                : 'border-slate-700/85 bg-[#131B2E] hover:border-amber-400/75'
        } ${isInteractive ? (onPointerDown ? 'cursor-grab' : 'cursor-pointer') : 'cursor-help'} ${className}`}
      >
        {isSpecial ? (
          <Sparkles
            className={`${size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-yellow-300 shrink-0`}
          />
        ) : (
          <span
            className={`${swatchClass} border border-black/45 shrink-0`}
            style={{ backgroundColor: def.color }}
          />
        )}
        {showLabel && (
          <span
            className={`text-[9px] truncate max-w-full mt-0.5 leading-none font-medium ${
              isSpecial ? 'text-yellow-200 font-semibold' : 'text-slate-300'
            }`}
          >
            {def.name.split(' ')[0]}
          </span>
        )}
      </button>

      {anchorRect && !suppressTooltip && (
        <ItemTooltipPortal itemId={itemId} anchorRect={anchorRect} hint={hint} />
      )}
    </>
  );
};
