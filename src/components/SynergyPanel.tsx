import React, { useState } from 'react';
import { CHAMPIONS } from '../game/data';
import { ActiveTraitSummary } from '../game/types';

interface SynergyPanelProps {
  traits: ActiveTraitSummary[];
}

interface TooltipState {
  summary: ActiveTraitSummary;
  top: number;
  left: number;
}

export const SynergyPanel: React.FC<SynergyPanelProps> = ({ traits }) => {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const tierStyles: Record<
    ActiveTraitSummary['activeTier'],
    { border: string; numBg: string; numText: string }
  > = {
    prismatic: {
      border: 'border-sky-300/75 bg-sky-400/15',
      numBg: 'bg-sky-300 text-slate-950',
      numText: 'text-sky-200',
    },
    gold: {
      border: 'border-amber-400/60 bg-amber-500/10',
      numBg: 'bg-amber-400 text-slate-950',
      numText: 'text-amber-300',
    },
    silver: {
      border: 'border-slate-300/50 bg-slate-400/10',
      numBg: 'bg-slate-200 text-slate-950',
      numText: 'text-slate-100',
    },
    bronze: {
      border: 'border-orange-500/45 bg-orange-500/10',
      numBg: 'bg-amber-700 text-amber-50',
      numText: 'text-amber-200',
    },
    none: {
      border: 'border-slate-800/80 bg-[#111829]/75',
      numBg: 'bg-slate-800 text-slate-400',
      numText: 'text-slate-400',
    },
  };

  const handleMouseEnter = (
    item: ActiveTraitSummary,
    e: React.MouseEvent<HTMLDivElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const tooltipWidth = 280;
    const tooltipEstHeight = 250;
    const spaceRight = window.innerWidth - rect.right;
    const left =
      spaceRight >= tooltipWidth + 16
        ? rect.right + 10
        : Math.max(12, rect.left - tooltipWidth - 10);
    const top = Math.max(
      12,
      Math.min(rect.top, window.innerHeight - tooltipEstHeight - 12)
    );
    setTooltip({ summary: item, top, left });
  };

  const getVisibleBreakpoints = (item: ActiveTraitSummary) =>
    item.trait.breakpoints.filter((bp) => !bp.hidden || item.count >= bp.count);

  const getActiveLevelNumber = (item: ActiveTraitSummary): number => {
    let lvl = 0;
    for (let i = 0; i < item.trait.breakpoints.length; i++) {
      if (item.count >= item.trait.breakpoints[i].count) {
        lvl = i + 1;
      }
    }
    return lvl;
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-800/80">
        <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
          Sinergias
        </h2>
        <span className="text-[11px] font-mono-tabular text-slate-500">
          {traits.filter((t) => t.activeTier !== 'none').length} ativas
        </span>
      </div>

      {traits.length === 0 ? (
        <p className="text-xs text-slate-500 px-1 py-2 leading-relaxed">
          Posicione campeões no campo para ativar classes (Fogo, Água, Divino, Sombrio) e
          subclasses (Tank, Lutador, Atirador, Mago, Dragão, Arcanjos, Fadas, Feras).
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {traits.map((item) => {
            const style = tierStyles[item.activeTier];
            const activeLevel = getActiveLevelNumber(item);
            const visibleBreakpoints = getVisibleBreakpoints(item);
            const maxLevel = visibleBreakpoints.length;

            return (
              <div
                key={item.trait.id}
                onMouseEnter={(e) => handleMouseEnter(item, e)}
                onMouseLeave={() => setTooltip(null)}
                className={`relative rounded-md border px-2.5 py-2 transition-colors cursor-help ${style.border}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold font-mono-tabular shrink-0 ${style.numBg}`}
                    >
                      {item.count}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className={`text-xs font-semibold truncate ${style.numText}`}>
                          {item.trait.name}
                        </span>
                        {activeLevel > 0 && (
                          <span className="text-[10px] font-mono-tabular text-amber-300/90 shrink-0">
                            Nvl {activeLevel}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-400 flex items-center gap-1">
                        {visibleBreakpoints.map((bp, i) => (
                          <React.Fragment key={bp.count}>
                            {i > 0 && <span className="text-slate-600">/</span>}
                            <span
                              className={
                                item.count >= bp.count
                                  ? 'text-amber-300 font-semibold'
                                  : 'text-slate-500'
                              }
                            >
                              {bp.count}
                            </span>
                          </React.Fragment>
                        ))}
                        {activeLevel === 0 && (
                          <span className="text-[10px] text-slate-500 ml-1">
                            · 0/{maxLevel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Viewport-aware Fixed Tooltip (never clipped by scrollable sidebars) */}
      {tooltip && (() => {
        const item = tooltip.summary;
        const activeLevel = getActiveLevelNumber(item);
        const visibleBreakpoints = getVisibleBreakpoints(item);
        const maxLevel = visibleBreakpoints.length;
        const members = CHAMPIONS.filter((c) => c.traits.includes(item.trait.id));

        return (
          <div
            style={{ top: tooltip.top, left: tooltip.left }}
            className="fixed z-50 w-[280px] rounded-lg border border-slate-700 bg-[#0F172A]/98 p-3.5 shadow-2xl pointer-events-none"
          >
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span
                  className="text-sm font-bold truncate"
                  style={{ color: item.trait.color }}
                >
                  {item.trait.name}
                </span>
                <span className="text-[10px] text-slate-500 shrink-0">
                  {item.trait.category === 'subclasse' ? 'Subclasse' : 'Classe'}
                </span>
              </div>
              <span className="text-xs font-mono-tabular font-semibold text-amber-300 shrink-0">
                {activeLevel > 0
                  ? `Nível ${activeLevel} de ${maxLevel}`
                  : `Inativa (${item.count}/${visibleBreakpoints[0]?.count ?? 1})`}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed mb-2.5">
              {item.trait.description}
            </p>

            <div className="space-y-1.5 border-t border-slate-800 pt-2 mb-2.5">
              {visibleBreakpoints.map((bp, idx) => {
                const lvlNum = idx + 1;
                const isCurrent = lvlNum === activeLevel;
                const reached = item.count >= bp.count;
                return (
                  <div
                    key={bp.count}
                    className={`text-xs flex items-start gap-2 rounded px-1.5 py-1 ${
                      isCurrent
                        ? 'bg-amber-500/15 text-amber-200 font-semibold'
                        : reached
                          ? 'text-slate-200'
                          : 'text-slate-500'
                    }`}
                  >
                    <span className="font-mono-tabular shrink-0">
                      Nvl {lvlNum} ({bp.count}):
                    </span>
                    <span>{bp.summary}</span>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-800 pt-2 text-[11px] text-slate-400">
              Peças: {members.map((m) => m.name).join(' · ')}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
