import React, { useEffect, useState } from 'react';
import { Clock, Crown, LogIn, LogOut, Shield, Sparkles, Swords, Trophy } from 'lucide-react';
import { ASSET_PATHS, TRAITS } from '../game/data';
import { TraitId } from '../game/types';
import { useAuth } from '../firebase/AuthContext';
import {
  ALLOWED_PROFILE_TRAITS,
  NICK_COOLDOWN_DAYS,
  NICK_MAX_LENGTH,
  NICK_MIN_LENGTH,
  validateNick,
} from '../firebase/profileService';

export const AuthGateScreen: React.FC = () => {
  const {
    authReady,
    user,
    profile,
    needsNickSetup,
    authLoading,
    authError,
    signIn,
    signOut,
    completeNickOnboarding,
  } = useAuth();

  const [onboardingNick, setOnboardingNick] = useState('');
  const [onboardingTrait, setOnboardingTrait] = useState<TraitId>('fogo');
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  useEffect(() => {
    if (needsNickSetup && profile?.nickname && !onboardingNick) {
      setOnboardingNick(profile.nickname.slice(0, NICK_MAX_LENGTH));
    }
  }, [needsNickSetup, profile, onboardingNick]);

  const handleSubmitNick = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateNick(onboardingNick);
    if (!check.valid) {
      setOnboardingError(check.error ?? 'Nick inválido.');
      return;
    }
    setOnboardingError(null);
    setOnboardingBusy(true);
    try {
      await completeNickOnboarding({
        nick: check.cleaned,
        favoriteTrait: onboardingTrait,
        title: 'Marmota',
      });
    } catch (err) {
      setOnboardingError(
        err instanceof Error ? err.message : 'Não foi possível salvar seu Nick agora.'
      );
    } finally {
      setOnboardingBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0F1A] text-slate-100 flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-14 h-14 rounded-xl overflow-hidden border border-amber-400/40 bg-slate-900">
          <img
            src={ASSET_PATHS.emblemCrest}
            alt="Runa Tática"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="text-sm text-slate-400">Verificando sua conta...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F1A] text-slate-100 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Subtle key-art atmosphere */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-15 pointer-events-none"
        style={{ backgroundImage: `url(${ASSET_PATHS.titleKeyArt})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B0F1A]/80 via-[#0B0F1A]/90 to-[#0B0F1A] pointer-events-none" />

      <div className="relative z-10 w-full max-w-xl space-y-6">
        <div className="flex items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-xl overflow-hidden border border-amber-400/50 bg-slate-900 shadow-lg">
            <img
              src={ASSET_PATHS.emblemCrest}
              alt="Emblema Runa Tática"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-wide text-amber-200">
              Runa Tática
            </h1>
            <p className="text-xs text-slate-400">
              Temporada Ranqueada · Bronze 5 até Ouro 1
            </p>
          </div>
        </div>

        {!user ? (
          <section className="rounded-2xl border border-slate-800 bg-[#111829]/95 p-7 sm:p-8 space-y-6 shadow-2xl">
            <div className="space-y-2 text-center">
              <h2 className="font-display text-2xl font-bold text-slate-50">
                Entre com sua conta para jogar
              </h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                O login com conta Google é obrigatório para acessar Runa Tática. Seu Nick,
                progresso ranqueado e histórico ficam salvos no seu perfil.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#0D1424] p-3.5 space-y-1">
                <div className="font-semibold text-orange-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Bronze 5 → Ouro 1
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Todos começam em Bronze 5 (0 pts) e precisam de 100 pts por divisão até Ouro 1.
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0D1424] p-3.5 space-y-1">
                <div className="font-semibold text-sky-300 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  Online até 8 Players
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Jogue contra até 7 jogadores reais (bots completam vagas) ou torneio solo ranqueado.
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0D1424] p-3.5 space-y-1">
                <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  Ranking Global
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Cada partida vale pontos ranqueados e aparece no placar geral da temporada.
                </p>
              </div>
            </div>

            {authError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void signIn()}
              disabled={authLoading}
              className="w-full py-3.5 px-5 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {authLoading ? 'Conectando com Google...' : 'Entrar com Conta Google'}
            </button>
          </section>
        ) : (
          <section className="rounded-2xl border border-amber-400/35 bg-[#111829]/95 p-7 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-50">
                    Defina seu Nick
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Você iniciará no rank <strong className="text-orange-300">Bronze 5 (0 pts)</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#0D1424] hover:border-rose-400/50 text-[11px] text-slate-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <LogOut className="w-3 h-3" />
                Trocar Conta
              </button>
            </div>

            <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                Este <strong>Nick</strong> identifica você em toda a arena (Online, Solo e Ranking)
                e só pode ser alterado uma vez a cada <strong>{NICK_COOLDOWN_DAYS} dias</strong>.
              </span>
            </div>

            <form onSubmit={handleSubmitNick} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="gate-nick" className="text-xs font-semibold text-slate-200">
                  Nick ({NICK_MIN_LENGTH}–{NICK_MAX_LENGTH} caracteres)
                </label>
                <input
                  id="gate-nick"
                  type="text"
                  autoFocus
                  maxLength={NICK_MAX_LENGTH}
                  value={onboardingNick}
                  onChange={(e) => setOnboardingNick(e.target.value)}
                  placeholder="Ex: MestreRunico"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm font-semibold text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="gate-trait" className="text-xs font-semibold text-slate-200">
                  Sinergia Favorita
                </label>
                <select
                  id="gate-trait"
                  value={onboardingTrait}
                  onChange={(e) => setOnboardingTrait(e.target.value as TraitId)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-slate-100"
                >
                  {ALLOWED_PROFILE_TRAITS.map((tid) => (
                    <option key={tid} value={tid}>
                      {TRAITS[tid].name} ({TRAITS[tid].category === 'classe' ? 'Classe' : 'Subclasse'})
                    </option>
                  ))}
                </select>
              </div>

              {onboardingError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                  {onboardingError}
                </div>
              )}

              <button
                type="submit"
                disabled={onboardingBusy || onboardingNick.trim().length < NICK_MIN_LENGTH}
                className="w-full py-3.5 px-5 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg cursor-pointer disabled:opacity-50"
              >
                <Crown className="w-4 h-4" />
                {onboardingBusy ? 'Criando Perfil...' : 'Confirmar Nick e Entrar no Jogo'}
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
};
