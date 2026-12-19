import React from 'react';
import { FlaskConical, Globe, Play } from 'lucide-react';
import { ASSET_PATHS, CHAMPIONS, ITEMS } from '../game/data';
import { getRankInfo } from '../game/ranking';
import { Difficulty } from '../game/types';
import { useAuth } from '../firebase/AuthContext';

interface TitleScreenProps {
  difficulty: Difficulty;
  onChangeDifficulty: (d: Difficulty) => void;
  onStartGame: () => void;
  onOpenOnlinePvp: () => void;
  onOpenSandbox: () => void;
  onOpenProfile: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  difficulty,
  onChangeDifficulty,
  onStartGame,
  onOpenOnlinePvp,
  onOpenSandbox,
  onOpenProfile,
}) => {
  const { profile } = useAuth();
  const rankInfo = profile ? getRankInfo(profile.elo) : null;

  return (
    <div className="max-w-7xl w-full mx-auto px-6 py-8 min-h-full flex items-center">
      <section className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Launch Column */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg overflow-hidden border border-amber-500/40 bg-slate-900 shrink-0">
                <img
                  src={ASSET_PATHS.emblemCrest}
                  alt="Emblema Runa Tática"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-xs text-slate-400">
                Temporada Ranqueada · Arena Hexagonal 7×8
              </div>
            </div>

            <h1
              className="font-display text-3xl sm:text-4xl xl:text-5xl font-bold text-slate-50 leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Monte sinergias, funda campeões e domine a arena
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Recrute campeões das 4 classes principais — Fogo, Água, Divino e Sombrio — e das 8
              subclasses táticas, forje itens completos e suba de Bronze 5 até Ouro 1.
            </p>

            {profile && rankInfo && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="w-full text-left rounded-lg border border-slate-800/90 bg-[#111829] hover:border-amber-400/45 px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">Seu Perfil Ranqueado</div>
                  <div className="text-sm font-bold text-slate-100 truncate mt-0.5">
                    {profile.nickname}{' '}
                    <span className="font-semibold" style={{ color: rankInfo.color }}>
                      «{rankInfo.title}»
                    </span>
                  </div>
                </div>
                <div className="text-right font-mono-tabular shrink-0">
                  <div className="text-xs font-bold" style={{ color: rankInfo.color }}>
                    {rankInfo.label}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {rankInfo.pointsInDivision}/100 pts
                  </div>
                </div>
              </button>
            )}
          </div>

          <div className="space-y-4 pt-3 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-slate-400">
                Dificuldade dos Bots (Solo)
              </span>
              <div className="flex items-center gap-1 p-1 rounded-md bg-[#111829] border border-slate-800">
                <button
                  type="button"
                  onClick={() => onChangeDifficulty('padrao')}
                  className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    difficulty === 'padrao'
                      ? 'bg-[#1E2B45] text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Padrão
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDifficulty('estrategico')}
                  className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    difficulty === 'estrategico'
                      ? 'bg-[#1E2B45] text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Estratégico
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onOpenOnlinePvp}
                className="w-full py-3.5 px-5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                Ranqueada Online (até 8 Jogadores)
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onStartGame}
                  className="w-full py-3 px-4 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Ranqueada Solo (7 Bots)
                </button>

                <button
                  type="button"
                  onClick={onOpenSandbox}
                  className="w-full py-3 px-4 rounded-lg border border-slate-700 bg-[#141D32] hover:border-amber-400/60 hover:bg-[#1B2742] text-amber-200 font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FlaskConical className="w-4 h-4" />
                  Arena de Testes
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Key Art Showcase */}
        <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-800 bg-[#111829] min-h-[340px] lg:min-h-[500px]">
          <img
            src={ASSET_PATHS.titleKeyArt}
            alt="Campeões posicionados na arena hexagonal de Runa Tática"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F1A]/90 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
            <span>
              4 Classes · 8 Subclasses · {CHAMPIONS.length} Campeões ·{' '}
              {Object.keys(ITEMS).length} Itens
            </span>
            <span className="font-mono-tabular text-amber-300">
              Atalhos: D Atualizar · F Comprar XP · E Vender
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
