import React from 'react';
import { Award, Crown, Keyboard, Shield, Sparkles, Swords, Trophy } from 'lucide-react';
import { RANK_TITLE_LADDER } from '../game/ranking';

export const HowToPlayScreen: React.FC = () => {
  return (
    <div className="max-w-6xl w-full mx-auto px-6 py-8 space-y-6">
      <div className="pb-4 border-b border-slate-800/80">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
          Como Jogar
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Domine as mecânicas de fusão, sinergias, economia, forja de itens e o sistema ranqueado de Runa Tática.
        </p>
      </div>

      {/* 4 Core Mechanics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-800/90 bg-[#111829] p-5 space-y-2">
          <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
            <Sparkles className="w-4 h-4 shrink-0" />
            Fusão de 3 Estrelas
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Compre 3 cópias do mesmo campeão para fundi-lo automaticamente em ★★ (1,8× poder). Junte três ★★ para formar um colosso ★★★ — mesmo com o banco cheio quando houver cópias suficientes na loja.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#111829] p-5 space-y-2">
          <div className="flex items-center gap-2 text-sky-300 font-semibold text-sm">
            <Shield className="w-4 h-4 shrink-0" />
            Sinergias Táticas
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Combine Fogo (queima casas inimigas e invoca Tornado), Água (regenera vida/mana, casas bônus e Tsunami), Divino (defesa, vel. ataque e loja especial) e Sombrio (furtividade e execução).
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#111829] p-5 space-y-2">
          <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
            <Swords className="w-4 h-4 shrink-0" />
            Economia e Juros
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Guarde ouro em múltiplos de 10g para ganhar até +5g de juros por rodada, além de bônus por sequências de vitórias ou derrotas. Invista em XP para ampliar o limite de peças no tabuleiro.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#111829] p-5 space-y-2">
          <div className="flex items-center gap-2 text-purple-300 font-semibold text-sm">
            <Trophy className="w-4 h-4 shrink-0" />
            Forja de Itens
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Derrote guardiões neutros e chefes (X-6) para receber componentes e a relíquia Cristal Solar. Arraste dois componentes até o mesmo campeão para forjar automaticamente um item completo.
          </p>
        </div>
      </section>

      {/* Ranked System + Combat & Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Ranked Progression & Elo Titles */}
        <section className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#111829] p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-300 shrink-0" />
              Sistema Ranqueado e Títulos por Elo
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Todos começam em <strong className="text-orange-300">Bronze 5 (0 pts)</strong> e precisam de <strong className="text-slate-200">100 pontos</strong> por divisão até alcançar o elo máximo <strong className="text-amber-300">Ouro 1</strong>. Terminar no Top 4 concede pontos; do 5º ao 8º lugar perde pontos.
            </p>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-center font-mono-tabular">
            {[
              { pos: '1º', pts: '+35', posClass: 'text-amber-300' },
              { pos: '2º', pts: '+25', posClass: 'text-emerald-300' },
              { pos: '3º', pts: '+15', posClass: 'text-emerald-300' },
              { pos: '4º', pts: '+8', posClass: 'text-emerald-300' },
              { pos: '5º', pts: '-8', posClass: 'text-rose-300' },
              { pos: '6º', pts: '-15', posClass: 'text-rose-300' },
              { pos: '7º', pts: '-22', posClass: 'text-rose-300' },
              { pos: '8º', pts: '-30', posClass: 'text-rose-400' },
            ].map((row) => (
              <div
                key={row.pos}
                className="rounded-lg border border-slate-800 bg-[#0C1220] py-2 px-1"
              >
                <div className="text-[11px] text-slate-400">{row.pos}</div>
                <div className={`text-xs font-bold mt-0.5 ${row.posClass}`}>{row.pts}</div>
              </div>
            ))}
          </div>

          <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-lg overflow-hidden bg-[#0C1220]">
            {RANK_TITLE_LADDER.map((tier) => {
              const Icon =
                tier.tierId === 'ouro' ? Crown : tier.tierId === 'prata' ? Award : Shield;
              return (
                <div
                  key={tier.id}
                  className="px-4 py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: tier.color }} />
                    <span className="font-mono-tabular text-slate-300">{tier.rangeLabel}</span>
                  </div>
                  <span className="font-bold" style={{ color: tier.color }}>
                    {tier.title}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Combat Rules & Controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111829] p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-sky-300 shrink-0" />
              Controles e Regras de Combate
            </h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
              <span className="text-slate-300">Atualizar Loja (2g)</span>
              <kbd className="px-2 py-0.5 rounded bg-[#0C1220] border border-slate-700 font-mono-tabular font-bold text-amber-300">
                D
              </kbd>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
              <span className="text-slate-300">Comprar XP (4g)</span>
              <kbd className="px-2 py-0.5 rounded bg-[#0C1220] border border-slate-700 font-mono-tabular font-bold text-amber-300">
                F
              </kbd>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
              <span className="text-slate-300">Vender peça selecionada / sob cursor</span>
              <kbd className="px-2 py-0.5 rounded bg-[#0C1220] border border-slate-700 font-mono-tabular font-bold text-amber-300">
                E
              </kbd>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-800/80">
              <span className="text-slate-300">Equipar / Remover itens</span>
              <span className="text-slate-400">Arrastar e soltar na peça</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-300">Inspecionar campeão</span>
              <span className="text-slate-400">Hover (resumo) · Clique (detalhado)</span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0C1220] p-4 space-y-2 text-xs text-slate-300 leading-relaxed">
            <div className="font-semibold text-amber-200">Crítico, Vampirismo e PvP Online</div>
            <p>
              • <strong>Crítico</strong>: adquirido apenas por itens ou habilidades; causa o dobro de dano (físico ou mágico).
            </p>
            <p>
              • <strong>Vampirismo</strong> cura por golpes básicos e habilidades, enquanto <strong>Roubo de Vida</strong> cura apenas no ataque básico.
            </p>
            <p>
              • No <strong>PvP Online</strong>, cada preparação dura exatamente 30 segundos para todos os jogadores. Se for eliminado, você pode assistir o restante da partida ao vivo.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
