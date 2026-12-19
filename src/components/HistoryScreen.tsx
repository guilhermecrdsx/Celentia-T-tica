import React, { useCallback, useEffect, useState } from 'react';
import { Crown, History, RefreshCw, Shield, Trophy } from 'lucide-react';
import { TRAITS } from '../game/data';
import { getRankTitle } from '../game/ranking';
import { MatchRecord } from '../game/types';
import { useAuth } from '../firebase/AuthContext';
import {
  fetchOnlineLeaderboard,
  fetchOnlineMatchHistory,
  OnlineMatchRecord,
  PlayerProfile,
} from '../firebase/profileService';
import { RankBadge } from './RankBadge';

interface HistoryScreenProps {
  localHistory: MatchRecord[];
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ localHistory }) => {
  const { authReady, user, profile, needsNickSetup } = useAuth();
  const [activeTab, setActiveTab] = useState<'ranking' | 'online' | 'local'>('ranking');
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [onlineHistory, setOnlineHistory] = useState<OnlineMatchRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const uid = user?.uid;
  const ready = Boolean(authReady && uid && profile && !needsNickSetup);

  const loadData = useCallback(async () => {
    if (!uid || needsNickSetup) return;
    setLoading(true);
    try {
      const [leaders, matches] = await Promise.all([
        fetchOnlineLeaderboard(24),
        fetchOnlineMatchHistory(uid, 24),
      ]);
      setLeaderboard(leaders);
      setOnlineHistory(matches);
    } catch (err) {
      console.error('Failed to load ranking/history:', err);
    } finally {
      setLoading(false);
    }
  }, [uid, needsNickSetup]);

  useEffect(() => {
    if (!ready) return;
    void loadData();
  }, [ready, loadData]);

  const totalLocal = localHistory.length;
  const localWins = localHistory.filter((h) => h.placement === 1).length;
  const localTop4 = localHistory.filter((h) => h.placement <= 4).length;
  const bestLocal = totalLocal > 0 ? Math.min(...localHistory.map((h) => h.placement)) : null;

  return (
    <div className="max-w-6xl w-full mx-auto px-6 py-8 space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            Ranking Global e Histórico
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Acompanhe os melhores colocados da temporada ranqueada e o registro completo das suas partidas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="px-3 py-2 rounded-md border border-slate-700 bg-[#131C30] hover:border-slate-500 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Atualizar Dados
        </button>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111829] border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('ranking')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'ranking'
                ? 'bg-[#1E2B45] text-amber-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            Ranking Global ({leaderboard.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('online')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'online'
                ? 'bg-[#1E2B45] text-amber-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Histórico Ranqueado ({onlineHistory.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'local'
                ? 'bg-[#1E2B45] text-amber-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Histórico Local ({totalLocal})
          </button>
        </div>

        {activeTab === 'local' && (
          <div className="flex items-center gap-5 text-xs text-slate-400 font-mono-tabular">
            <span>Partidas: {totalLocal}</span>
            <span>Vitórias (1º): {localWins}</span>
            <span>Top 4: {localTop4}</span>
            <span>Melhor: {bestLocal ? `${bestLocal}º` : '—'}</span>
          </div>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'ranking' ? (
        leaderboard.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#111829] p-10 text-center text-sm text-slate-400">
            {loading ? 'Carregando placar global...' : 'Nenhum jogador ranqueado encontrado ainda.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {leaderboard.map((p, idx) => {
              const isMe = p.uid === profile?.uid;
              const eloTitle = getRankTitle(p.elo);
              return (
                <div
                  key={p.uid}
                  className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
                    isMe
                      ? 'border-amber-400/55 bg-amber-500/10'
                      : 'border-slate-800 bg-[#111829]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-xs font-mono-tabular font-bold text-amber-300 shrink-0">
                      #{idx + 1}
                    </span>
                    {p.photoUrl ? (
                      <img
                        src={p.photoUrl}
                        alt={p.nickname}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                        {p.nickname.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-100 truncate">{p.nickname}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {eloTitle} ·{' '}
                        <span style={{ color: TRAITS[p.favoriteTrait]?.color }}>
                          {TRAITS[p.favoriteTrait]?.name}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular shrink-0 flex flex-col items-end gap-1">
                    <RankBadge points={p.elo} compact />
                    <div className="text-[10px] text-slate-400">
                      {p.wins}T4 / {p.losses}D
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : activeTab === 'online' ? (
        onlineHistory.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#111829] p-10 text-center text-sm text-slate-400">
            {loading
              ? 'Carregando histórico ranqueado...'
              : 'Você ainda não concluiu nenhuma partida ranqueada registrada na nuvem.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {onlineHistory.map((rec) => (
              <div
                key={rec.matchId}
                className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
                  rec.placement === 1
                    ? 'border-amber-400/50 bg-amber-500/10'
                    : rec.won
                      ? 'border-emerald-500/35 bg-emerald-500/5'
                      : 'border-rose-500/35 bg-rose-500/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-sm font-bold font-mono-tabular ${
                        rec.placement === 1
                          ? 'text-amber-300'
                          : rec.won
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                      }`}
                    >
                      {rec.placement}º Lugar
                    </span>
                    <span className="text-[11px] text-slate-400 truncate">
                      · {rec.humanPlayers} {rec.humanPlayers === 1 ? 'humano' : 'humanos'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    <Shield className="w-3 h-3 inline mr-1 text-slate-500" />
                    {rec.topSynergy} · {rec.roundsPlayed} rodadas
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    Campeão: {rec.winnerName}
                  </div>
                </div>
                <div className="text-right font-mono-tabular shrink-0">
                  <div
                    className={`text-sm font-bold ${
                      rec.eloDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {rec.eloDelta >= 0 ? `+${rec.eloDelta}` : rec.eloDelta} pts
                  </div>
                  <div className="text-[11px] text-slate-500">{rec.finalHp} HP</div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : localHistory.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#111829] p-10 text-center text-sm text-slate-400">
          Nenhuma partida solo concluída neste dispositivo ainda.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {localHistory.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-slate-800 bg-[#111829] px-4 py-3 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-bold text-slate-100 font-mono-tabular">
                  {rec.placement}º Lugar
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {rec.topSynergy} · Estágio {rec.stageLabel}
                </div>
              </div>
              <div className="text-right text-[11px] font-mono-tabular text-slate-500">
                <div>Nv {rec.level}</div>
                <div>{rec.date}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
