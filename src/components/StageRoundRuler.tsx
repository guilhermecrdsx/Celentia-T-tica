import React from 'react';
import { Check, Clock, Crown, Flame, Skull, Swords } from 'lucide-react';
import { getStageLabel } from '../game/data';

interface StageRoundRulerProps {
  roundNumber: number;
  phase: 'PREP' | 'COMBAT' | 'ROUND_END';
  prepTimeLeft?: number;
  prepTotalSeconds?: number;
  /** Shows the strict 30s online countdown bar along the ruler */
  showCountdownBar?: boolean;
  /** Optional matchup label shown on the right (e.g. "vs Helena" or "Chefe: Colosso Rúnico") */
  matchupText?: string;
}

export const StageRoundRuler: React.FC<StageRoundRulerProps> = ({
  roundNumber,
  phase,
  prepTimeLeft,
  prepTotalSeconds = 30,
  showCountdownBar = false,
  matchupText,
}) => {
  const current = getStageLabel(roundNumber);
  const currentStage = current.stage;

  // Show stages 1..max(5, currentStage + 1) cleanly on the left stage rail
  const maxVisibleStage = Math.max(5, currentStage + 1);
  const visibleStages = Array.from({ length: maxVisibleStage }, (_, i) => i + 1);

  const stageRounds = [1, 2, 3, 4, 5, 6].map((sr) => {
    const absRound = (currentStage - 1) * 6 + sr;
    const info = getStageLabel(absRound);
    return {
      subRound: sr,
      absRound,
      info,
      isPast: sr < current.subRound,
      isCurrent: sr === current.subRound,
    };
  });

  const progressPct =
    phase === 'PREP' && prepTimeLeft !== undefined && prepTotalSeconds > 0
      ? Math.max(0, Math.min(100, (prepTimeLeft / prepTotalSeconds) * 100))
      : 0;

  return (
    <div className="relative shrink-0 border-b border-slate-800/90 bg-[#0B1120] px-3 py-1.5 select-none">
      <div className="flex items-center justify-between gap-3 max-w-[1600px] mx-auto">
        {/* Left: Stage Progression Rail */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mr-1 hidden sm:inline">
            Estágios
          </span>
          <div className="flex items-center gap-1">
            {visibleStages.map((st) => {
              const isPastStage = st < currentStage;
              const isCurrentStage = st === currentStage;
              return (
                <span
                  key={st}
                  title={`Estágio ${st}`}
                  className={`px-1.5 py-0.5 rounded font-mono-tabular text-[10px] font-bold border transition-colors ${
                    isCurrentStage
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : isPastStage
                        ? 'bg-slate-900 border-slate-800 text-slate-500'
                        : 'bg-[#0F172A] border-slate-800/80 text-slate-600'
                  }`}
                >
                  E{st}
                </span>
              );
            })}
          </div>
        </div>

        {/* Center: Connected 6-Round Stage Ruler */}
        <div className="flex items-center justify-center flex-1 min-w-0">
          <div className="flex items-center">
            {stageRounds.map((slot, idx) => {
              const { info, isPast, isCurrent } = slot;
              const typeLabel = info.isBoss
                ? 'Chefe'
                : info.isPvE
                  ? 'Monstros'
                  : 'PvP';

              const tooltip = `${info.label} · ${
                info.isBoss
                  ? `${info.pveTitle ?? 'Chefe do Estágio'} (Drops raros + chance de Cristal Solar)`
                  : info.isPvE
                    ? info.pveTitle ?? 'Rodada de Monstros'
                    : 'Duelo vs Jogador'
              }`;

              return (
                <React.Fragment key={slot.subRound}>
                  {idx > 0 && (
                    <div
                      className={`w-3 sm:w-5 md:w-7 h-[2px] transition-colors ${
                        isPast || isCurrent ? 'bg-amber-400/50' : 'bg-slate-800'
                      }`}
                    />
                  )}
                  <div
                    title={tooltip}
                    className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md border text-[10px] sm:text-[11px] font-mono-tabular transition-all ${
                      isCurrent
                        ? info.isBoss
                          ? 'bg-amber-500/25 border-amber-300 text-amber-100 font-bold shadow-[0_0_10px_rgba(251,191,36,0.3)] scale-[1.03]'
                          : info.isPvE
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100 font-bold'
                            : 'bg-sky-500/20 border-sky-400 text-sky-100 font-bold'
                        : isPast
                          ? 'bg-slate-900/80 border-slate-800 text-slate-500'
                          : info.isBoss
                            ? 'bg-amber-500/5 border-amber-500/30 text-amber-400/80'
                            : info.isPvE
                              ? 'bg-emerald-500/5 border-emerald-500/25 text-emerald-400/75'
                              : 'bg-[#10182B] border-slate-800 text-slate-400'
                    }`}
                  >
                    {isPast ? (
                      <Check className="w-3 h-3 text-slate-500 shrink-0" />
                    ) : info.isBoss ? (
                      <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                    ) : info.isPvE ? (
                      <Skull className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <Swords className="w-3 h-3 text-sky-400 shrink-0" />
                    )}
                    <span>{info.label}</span>
                    <span className="hidden lg:inline font-sans text-[10px] opacity-85">
                      {typeLabel}
                    </span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Right: Current Phase / Matchup Summary */}
        <div className="hidden md:flex items-center gap-2 shrink-0 text-[11px]">
          {phase === 'PREP' && prepTimeLeft !== undefined ? (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono-tabular font-bold ${
                prepTimeLeft <= 5
                  ? 'border-rose-500/60 bg-rose-500/15 text-rose-300'
                  : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <Clock className="w-3 h-3" />
              {prepTimeLeft}s
            </span>
          ) : phase === 'COMBAT' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-rose-500/40 bg-rose-500/15 text-rose-200 font-semibold">
              <Flame className="w-3 h-3" />
              Em Combate
            </span>
          ) : null}
          {matchupText && (
            <span
              className={`max-w-[180px] truncate ${
                current.isBoss ? 'text-amber-300 font-bold' : 'text-slate-300'
              }`}
            >
              {matchupText}
            </span>
          )}
        </div>
      </div>

      {/* Slim bottom progress line during 30s organization countdown */}
      {showCountdownBar && phase === 'PREP' && prepTimeLeft !== undefined && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-900 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              prepTimeLeft <= 5 ? 'bg-rose-500' : 'bg-amber-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </div>
  );
};
