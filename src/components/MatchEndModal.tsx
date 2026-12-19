import React from 'react';
import { Eye, Flag, RotateCcw, Trophy } from 'lucide-react';
import { CHAMPION_MAP } from '../game/data';
import { ActiveTraitSummary, UnitInstance } from '../game/types';
import { ChampionEmblem } from './ChampionEmblem';
import { RankBadge } from './RankBadge';

interface MatchEndModalProps {
  placement: number;
  stageLabel: string;
  level: number;
  boardUnits: UnitInstance[];
  activeTraits: ActiveTraitSummary[];
  pointsDelta?: number | null;
  currentRankPoints?: number;
  surrendered?: boolean;
  canSpectate?: boolean;
  onSpectate?: () => void;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export const MatchEndModal: React.FC<MatchEndModalProps> = ({
  placement,
  stageLabel,
  level,
  boardUnits,
  activeTraits,
  pointsDelta = null,
  currentRankPoints,
  surrendered = false,
  canSpectate = false,
  onSpectate,
  onPlayAgain,
  onReturnTitle,
}) => {
  const isVictory = placement === 1;
  const isTop4 = placement <= 4;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-xl border border-slate-700 bg-[#111829] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs text-slate-400 mb-1 flex items-center gap-2">
              <span>
                Estágio {stageLabel} · Nível {level}
              </span>
              {surrendered && (
                <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                  <Flag className="w-3 h-3" />
                  Rendição
                </span>
              )}
            </div>
            <h2
              className={`font-display text-3xl font-bold ${
                isVictory
                  ? 'text-amber-300'
                  : isTop4
                    ? 'text-emerald-300'
                    : 'text-slate-100'
              }`}
            >
              {isVictory ? '1º Lugar — Vitória!' : `${placement}º Lugar`}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              {isVictory
                ? 'Você superou todos os sete rivais e conquistou a arena ranqueada.'
                : surrendered
                  ? 'Você se rendeu nesta partida. Seus pontos ranqueados foram contabilizados.'
                  : isTop4
                    ? 'Excelente campanha entre os quatro melhores estrategistas da partida.'
                    : 'Sua equipe caiu em combate. Você pode assistir ao restante da partida ou iniciar outra.'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
            <Trophy
              className={`w-6 h-6 ${isTop4 ? 'text-amber-300' : 'text-slate-500'}`}
            />
          </div>
        </div>

        {/* Ranked Progress & Points Delta */}
        {currentRankPoints !== undefined && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-3">
            <div className="flex-1 min-w-0">
              <RankBadge points={currentRankPoints} showProgress />
            </div>
            {pointsDelta !== null && (
              <div
                className={`px-3 py-2 rounded-lg font-mono-tabular text-sm font-bold border shrink-0 ${
                  pointsDelta >= 0
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                }`}
              >
                {pointsDelta >= 0 ? `+${pointsDelta}` : pointsDelta} pts
              </div>
            )}
          </div>
        )}

        {/* Final Composition */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-400">Formação Final</div>
          {boardUnits.length === 0 ? (
            <div className="text-xs text-slate-500">Nenhuma unidade em campo.</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {boardUnits.map((u) => {
                const def = CHAMPION_MAP[u.champId];
                if (!def) return null;
                return (
                  <div
                    key={u.uid}
                    className="rounded-md border border-slate-800 bg-[#0B0F1A] px-2.5 py-1.5 flex items-center gap-2"
                  >
                    <ChampionEmblem champId={u.champId} size={30} />
                    <div>
                      <div className="text-xs font-semibold text-slate-100">{def.name}</div>
                      <div className="text-[10px] text-amber-300 font-bold">
                        {u.star === 3 ? '★★★' : u.star === 2 ? '★★' : '★'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTraits.filter((t) => t.activeTier !== 'none').length > 0 && (
            <div className="text-xs text-slate-400 pt-1">
              Sinergias ativas:{' '}
              <span className="text-amber-200 font-medium">
                {activeTraits
                  .filter((t) => t.activeTier !== 'none')
                  .map((t) => `${t.trait.name} (${t.count})`)
                  .join(' · ')}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
          {canSpectate && onSpectate && (
            <button
              type="button"
              onClick={onSpectate}
              className="px-4 py-2.5 rounded-md border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 text-xs font-bold text-sky-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer mr-auto"
            >
              <Eye className="w-3.5 h-3.5" />
              Assistir Partida
            </button>
          )}
          <button
            type="button"
            onClick={onReturnTitle}
            className="px-4 py-2.5 rounded-md border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Menu Inicial
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="px-5 py-2.5 rounded-md bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Jogar Novamente
          </button>
        </div>
      </div>
    </div>
  );
};
