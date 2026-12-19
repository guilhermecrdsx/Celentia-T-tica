import React, { useState } from 'react';
import { Eye, Flame, Skull, Swords, Trophy } from 'lucide-react';
import { CombatUnit, RivalPlayer } from '../game/types';

interface RightPanelProps {
  lobby: RivalPlayer[];
  currentOpponentId: string | null;
  scoutingId: string | null;
  combatUnits: CombatUnit[];
  onToggleScout: (rivalId: string | null) => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  lobby,
  currentOpponentId,
  scoutingId,
  combatUnits,
  onToggleScout,
}) => {
  const [tab, setTab] = useState<'lobby' | 'damage'>('lobby');

  const sortedLobby = [...lobby].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (b.hp !== a.hp) return b.hp - a.hp;
    return (a.placement ?? 8) - (b.placement ?? 8);
  });

  const playerCombatUnits = [...combatUnits]
    .filter((u) => u.team === 'player')
    .sort((a, b) => b.damageDealt - a.damageDealt);

  const maxDamage = Math.max(1, ...playerCombatUnits.map((u) => u.damageDealt));

  return (
    <div className="flex flex-col h-full gap-2.5">
      {/* Segmented Control */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#0B0F1A] border border-slate-800/90">
        <button
          type="button"
          onClick={() => setTab('lobby')}
          className={`py-1.5 px-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'lobby'
              ? 'bg-[#1C2740] text-amber-200'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Torneio (8)
        </button>
        <button
          type="button"
          onClick={() => setTab('damage')}
          className={`py-1.5 px-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'damage'
              ? 'bg-[#1C2740] text-amber-200'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Dano
        </button>
      </div>

      {tab === 'lobby' ? (
        <div className="flex flex-col gap-1.5 flex-1 overflow-y-auto pr-0.5">
          {sortedLobby.map((player, rankIdx) => {
            const isCurrentOpp = currentOpponentId === player.id;
            const isScouting = scoutingId === player.id;
            return (
              <div
                key={player.id}
                className={`rounded-md border px-2.5 py-2 transition-colors ${
                  player.isHuman
                    ? 'border-amber-400/55 bg-amber-500/10'
                    : isScouting
                      ? 'border-sky-400/70 bg-sky-500/15'
                      : isCurrentOpp
                        ? 'border-rose-500/55 bg-rose-500/10'
                        : player.eliminated
                          ? 'border-slate-800/60 bg-[#0B0F1A]/50 opacity-55'
                          : 'border-slate-800/80 bg-[#131B2E]/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-mono-tabular text-slate-400 w-4 shrink-0">
                      {rankIdx + 1}º
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs font-semibold truncate ${
                            player.isHuman ? 'text-amber-200' : 'text-slate-100'
                          }`}
                        >
                          {player.name}
                        </span>
                        {isCurrentOpp && !player.eliminated && (
                          <Swords
                            className="w-3 h-3 text-rose-400 shrink-0"
                            aria-label="Oponente atual"
                          />
                        )}
                        {player.streak >= 3 && !player.eliminated && (
                          <Flame
                            className="w-3 h-3 text-amber-400 shrink-0"
                            aria-label="Sequência de vitórias"
                          />
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        Nv {player.level}
                        {player.streak >= 2 ? ` · +${player.streak}V` : ''}
                        {player.streak <= -2 ? ` · ${player.streak}D` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!player.isHuman && !player.eliminated && (
                      <button
                        type="button"
                        onClick={() => onToggleScout(isScouting ? null : player.id)}
                        title={isScouting ? 'Voltar ao meu campo' : `Espionar ${player.name}`}
                        className={`p-1 rounded border transition-colors cursor-pointer ${
                          isScouting
                            ? 'border-sky-400 text-sky-300 bg-sky-500/20'
                            : 'border-slate-700/80 text-slate-400 hover:text-slate-100 hover:border-slate-500'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {player.eliminated ? (
                      <Skull className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <span
                        className={`text-xs font-mono-tabular font-bold w-8 text-right ${
                          player.hp > 50
                            ? 'text-emerald-400'
                            : player.hp > 25
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {player.hp}
                      </span>
                    )}
                  </div>
                </div>

                {/* Compact HP bar */}
                {!player.eliminated && (
                  <div className="w-full h-1 bg-slate-800/90 rounded-full overflow-hidden mt-1.5">
                    <div
                      className={`h-full transition-all duration-300 ${
                        player.isHuman
                          ? 'bg-amber-400'
                          : player.hp > 50
                            ? 'bg-emerald-500'
                            : player.hp > 25
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, player.hp))}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-2 flex-1 overflow-y-auto pr-0.5">
          {playerCombatUnits.length === 0 ? (
            <div className="text-xs text-slate-500 py-4 px-1 text-center leading-relaxed">
              O medidor de dano é atualizado em tempo real durante cada combate.
            </div>
          ) : (
            playerCombatUnits.map((u) => {
              const pct = Math.round((u.damageDealt / maxDamage) * 100);
              return (
                <div
                  key={u.uid}
                  className="rounded-md border border-slate-800/80 bg-[#131B2E]/90 px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-semibold text-slate-100 truncate">
                      {u.name}{' '}
                      <span className="text-[10px] text-amber-300">
                        {u.star === 3 ? '★★★' : u.star === 2 ? '★★' : '★'}
                      </span>
                    </span>
                    <span className="font-mono-tabular font-semibold text-amber-200 shrink-0">
                      {u.damageDealt}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: u.primaryColor,
                      }}
                    />
                  </div>
                  {u.healingDone > 0 && (
                    <div className="text-[10px] font-mono-tabular text-emerald-400 mt-1">
                      Cura: {u.healingDone}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {scoutingId && (
        <button
          type="button"
          onClick={() => onToggleScout(null)}
          className="w-full py-2 px-3 rounded-md bg-sky-500/20 border border-sky-400/50 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Trophy className="w-3.5 h-3.5" />
          Voltar ao Meu Tabuleiro
        </button>
      )}
    </div>
  );
};
