import React, { useEffect, useState } from 'react';
import { Award, Check, Crown, Lock, LogOut, Shield, User as UserIcon } from 'lucide-react';
import { TRAITS } from '../game/data';
import { getRankInfo, RANK_TITLE_LADDER } from '../game/ranking';
import { TraitId } from '../game/types';
import { useAuth } from '../firebase/AuthContext';
import {
  ALLOWED_PROFILE_TRAITS,
  canChangeNickNow,
  formatNickCooldown,
  getNickCooldownRemainingMs,
  NICK_COOLDOWN_DAYS,
  NICK_MAX_LENGTH,
  NICK_MIN_LENGTH,
  validateNick,
} from '../firebase/profileService';
import { RankBadge } from './RankBadge';

export const ProfileScreen: React.FC = () => {
  const { user, profile, saveProfile, signOut } = useAuth();

  const [nickDraft, setNickDraft] = useState('');
  const [favoriteTraitDraft, setFavoriteTraitDraft] = useState<TraitId>('fogo');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedToast, setProfileSavedToast] = useState(false);
  const [profileFormError, setProfileFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setNickDraft(profile.nickname);
    setFavoriteTraitDraft(profile.favoriteTrait);
  }, [profile]);

  if (!profile || !user) {
    return (
      <div className="max-w-5xl w-full mx-auto px-6 py-12 text-center text-sm text-slate-400">
        Carregando perfil...
      </div>
    );
  }

  const rankInfo = getRankInfo(profile.elo);
  const nickCooldownRemainingMs = getNickCooldownRemainingMs(profile);
  const canEditNick = canChangeNickNow(profile);
  const winRate =
    profile.matchesPlayed > 0
      ? Math.round((profile.wins / profile.matchesPlayed) * 100)
      : 0;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const nickCheck = validateNick(canEditNick ? nickDraft : profile.nickname);
    if (!nickCheck.valid) {
      setProfileFormError(nickCheck.error ?? 'Nick inválido.');
      return;
    }

    setProfileFormError(null);
    setSavingProfile(true);
    try {
      await saveProfile({
        nickname: canEditNick ? nickCheck.cleaned : profile.nickname,
        title: rankInfo.title,
        favoriteTrait: favoriteTraitDraft,
        photoUrl: profile.photoUrl,
      });
      setProfileSavedToast(true);
      window.setTimeout(() => setProfileSavedToast(false), 2400);
    } catch (err) {
      console.error(err);
      setProfileFormError(
        err instanceof Error ? err.message : 'Não foi possível salvar o perfil agora.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-6xl w-full mx-auto px-6 py-8 space-y-6">
      {/* Screen Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            Perfil do Jogador
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Gerencie seu Nick, sinergia favorita e acompanhe seu progresso ranqueado e título de divisão.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="px-3.5 py-2 rounded-md border border-slate-700 bg-[#131C30] hover:border-rose-400/50 hover:text-rose-200 text-xs font-semibold text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sair da Conta
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Identity, Rank Progress & Elo Title Progression */}
        <div className="lg:col-span-7 space-y-6">
          {/* Identity & Rank Summary Card */}
          <section className="rounded-xl border border-slate-800 bg-[#111829] p-6 space-y-5">
            <div className="flex items-center gap-4">
              {profile.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={profile.nickname}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover border-2 border-amber-400/60 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-amber-500/15 border-2 border-amber-400/50 flex items-center justify-center text-2xl font-bold text-amber-200 shrink-0">
                  {profile.nickname ? (
                    profile.nickname.slice(0, 1).toUpperCase()
                  ) : (
                    <UserIcon className="w-7 h-7" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h2 className="text-xl font-bold text-white truncate">{profile.nickname}</h2>
                  <span
                    className="text-xs font-bold tracking-wide"
                    style={{ color: rankInfo.color }}
                  >
                    «{rankInfo.title}»
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap text-xs text-slate-400">
                  <span>
                    Sinergia favorita:{' '}
                    <strong style={{ color: TRAITS[profile.favoriteTrait]?.color ?? '#F5C451' }}>
                      {TRAITS[profile.favoriteTrait]?.name ?? profile.favoriteTrait}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{user.email}</span>
                </div>
              </div>
            </div>

            {/* Active Rank Progress */}
            <RankBadge points={profile.elo} showProgress />

            {/* Career KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="rounded-lg bg-[#0C1220] border border-slate-800/80 px-3 py-2.5">
                <div className="text-[11px] text-slate-400">Partidas</div>
                <div className="font-mono-tabular text-lg font-bold text-slate-100 mt-0.5">
                  {profile.matchesPlayed}
                </div>
              </div>
              <div className="rounded-lg bg-[#0C1220] border border-slate-800/80 px-3 py-2.5">
                <div className="text-[11px] text-slate-400">Top 4</div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400 mt-0.5">
                  {profile.wins}
                </div>
              </div>
              <div className="rounded-lg bg-[#0C1220] border border-slate-800/80 px-3 py-2.5">
                <div className="text-[11px] text-slate-400">Bottom 4</div>
                <div className="font-mono-tabular text-lg font-bold text-rose-400 mt-0.5">
                  {profile.losses}
                </div>
              </div>
              <div className="rounded-lg bg-[#0C1220] border border-slate-800/80 px-3 py-2.5">
                <div className="text-[11px] text-slate-400">Taxa Top 4</div>
                <div className="font-mono-tabular text-lg font-bold text-sky-300 mt-0.5">
                  {winRate}%
                </div>
              </div>
            </div>
          </section>

          {/* Elo Title Ladder */}
          <section className="rounded-xl border border-slate-800 bg-[#111829] p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100">Títulos por Divisão de Elo</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Seu título é concedido automaticamente conforme a divisão alcançada na temporada ranqueada.
                </p>
              </div>
              <span className="text-xs font-mono-tabular text-amber-300 shrink-0">
                Atual: {rankInfo.title}
              </span>
            </div>

            <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-lg overflow-hidden bg-[#0C1220]">
              {RANK_TITLE_LADDER.map((tier) => {
                const isCurrent = rankInfo.title === tier.title;
                const isUnlocked = rankInfo.totalPoints >= tier.minPoints;
                const TierIcon =
                  tier.tierId === 'ouro' ? Crown : tier.tierId === 'prata' ? Award : Shield;

                return (
                  <div
                    key={tier.id}
                    className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                      isCurrent ? 'bg-amber-500/12' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TierIcon
                        className="w-4 h-4 shrink-0"
                        style={{ color: isUnlocked ? tier.color : '#475569' }}
                      />
                      <span
                        className={`font-mono-tabular font-semibold ${
                          isCurrent
                            ? 'text-amber-200'
                            : isUnlocked
                              ? 'text-slate-200'
                              : 'text-slate-500'
                        }`}
                      >
                        {tier.rangeLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-bold ${
                          isCurrent
                            ? 'text-amber-300'
                            : isUnlocked
                              ? 'text-slate-100'
                              : 'text-slate-500'
                        }`}
                      >
                        {tier.title}
                      </span>
                      <span className="w-16 text-right text-[11px] font-medium">
                        {isCurrent ? (
                          <span className="text-emerald-400 font-semibold">Ativo</span>
                        ) : isUnlocked ? (
                          <span className="text-slate-400">Alcançado</span>
                        ) : (
                          <span className="text-slate-600">Bloqueado</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Profile Settings Form */}
        <div className="lg:col-span-5">
          <section className="rounded-xl border border-slate-800 bg-[#111829] p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-100">Editar Perfil</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Seu Nick identifica você nas salas PvP, placar global e partidas ranqueadas.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Nick Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="profile-nick" className="text-xs font-medium text-slate-300">
                    Nick ({NICK_MIN_LENGTH}–{NICK_MAX_LENGTH} caracteres)
                  </label>
                  {!canEditNick ? (
                    <span className="text-[11px] text-amber-300 flex items-center gap-1 font-mono-tabular">
                      <Lock className="w-3 h-3" />
                      Troca em {formatNickCooldown(nickCooldownRemainingMs)}
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-400">
                      1 troca a cada {NICK_COOLDOWN_DAYS} dias
                    </span>
                  )}
                </div>
                <input
                  id="profile-nick"
                  type="text"
                  maxLength={NICK_MAX_LENGTH}
                  disabled={!canEditNick}
                  value={canEditNick ? nickDraft : profile.nickname}
                  onChange={(e) => setNickDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              {/* Automatic Elo Title Read-Only Field */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300">Título do Jogador</span>
                  <span className="text-[11px] text-slate-400">Automático por Elo</span>
                </div>
                <div className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120]/80 border border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold" style={{ color: rankInfo.color }}>
                    {rankInfo.title}
                  </span>
                  <span className="text-xs font-mono-tabular text-slate-400">
                    {rankInfo.label}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Suba de divisão na fila ranqueada para desbloquear automaticamente novos títulos.
                </p>
              </div>

              {/* Favorite Synergy */}
              <div className="space-y-1.5">
                <label htmlFor="profile-trait" className="text-xs font-medium text-slate-300">
                  Sinergia Favorita
                </label>
                <select
                  id="profile-trait"
                  value={favoriteTraitDraft}
                  onChange={(e) => setFavoriteTraitDraft(e.target.value as TraitId)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-slate-100"
                >
                  {ALLOWED_PROFILE_TRAITS.map((tid) => (
                    <option key={tid} value={tid}>
                      {TRAITS[tid].name} (
                      {TRAITS[tid].category === 'classe' ? 'Classe' : 'Subclasse'})
                    </option>
                  ))}
                </select>
              </div>

              {profileFormError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                  {profileFormError}
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-3 px-4 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {profileSavedToast ? (
                  <>
                    <Check className="w-4 h-4" />
                    Perfil Atualizado!
                  </>
                ) : savingProfile ? (
                  'Salvando...'
                ) : (
                  'Salvar Alterações do Perfil'
                )}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};
