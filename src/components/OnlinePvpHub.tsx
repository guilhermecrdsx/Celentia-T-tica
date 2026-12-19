import React, { useEffect, useState } from 'react';
import { Globe, KeyRound, Plus, Swords, Users } from 'lucide-react';
import { formatRankShort } from '../game/ranking';
import { useAuth } from '../firebase/AuthContext';
import {
  createPvpRoom,
  isValidRoomCodeFormat,
  joinPvpRoom,
  MAX_PVP_PLAYERS,
  normalizeRoomCode,
  PvpRoomDoc,
  subscribeToOpenPvpRooms,
} from '../firebase/pvpService';

interface OnlinePvpHubProps {
  onEnterRoom: (roomCode: string) => void;
}

export const OnlinePvpHub: React.FC<OnlinePvpHubProps> = ({ onEnterRoom }) => {
  const { authReady, user, profile, needsNickSetup } = useAuth();

  const [openRooms, setOpenRooms] = useState<PvpRoomDoc[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [roomActionBusy, setRoomActionBusy] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);

  const uid = user?.uid;
  const readyForOnline = Boolean(authReady && uid && profile && !needsNickSetup);

  useEffect(() => {
    if (!readyForOnline) {
      setOpenRooms([]);
      return;
    }
    const unsub = subscribeToOpenPvpRooms((rooms) => {
      setOpenRooms(rooms);
    });
    return unsub;
  }, [readyForOnline]);

  const handleCreateRoom = async (isOpen: boolean) => {
    if (!profile || needsNickSetup || roomActionBusy) return;
    setRoomError(null);
    setRoomActionBusy(true);
    try {
      const code = await createPvpRoom(profile, isOpen);
      onEnterRoom(code);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Erro ao criar sala.');
    } finally {
      setRoomActionBusy(false);
    }
  };

  const handleJoinRoom = async (codeRaw: string) => {
    if (!profile || needsNickSetup || roomActionBusy) return;
    const normalized = normalizeRoomCode(codeRaw);
    if (!isValidRoomCodeFormat(normalized)) {
      setRoomError('Digite um código válido de 6 letras/números.');
      return;
    }
    setRoomError(null);
    setRoomActionBusy(true);
    try {
      const code = await joinPvpRoom(normalized, profile);
      onEnterRoom(code);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Não foi possível entrar na sala.');
    } finally {
      setRoomActionBusy(false);
    }
  };

  if (!profile) {
    return (
      <div className="max-w-6xl w-full mx-auto px-6 py-12 text-center text-sm text-slate-400">
        Carregando organizador de partidas...
      </div>
    );
  }

  return (
    <div className="max-w-6xl w-full mx-auto px-6 py-8 space-y-6">
      {/* Screen Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 flex items-center gap-2.5">
            <Globe className="w-6 h-6 text-sky-400 shrink-0" />
            Organizador de Partidas Online
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Crie uma sala pública ou privada para até {MAX_PVP_PLAYERS} jogadores. Quando o anfitrião iniciar, as vagas restantes são completadas com bots.
          </p>
        </div>
        <div className="text-xs font-mono-tabular text-slate-400 shrink-0">
          {openRooms.length} {openRooms.length === 1 ? 'sala aberta' : 'salas abertas'}
        </div>
      </div>

      {/* Main 2-Column Matchmaking Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create & Join Controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111829] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
              <Swords className="w-5 h-5 text-amber-300 shrink-0" />
              Criar ou Entrar em Sala
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Todas as partidas online são ranqueadas (Bronze 5 → Ouro 1) com 30 segundos fixos de preparação por rodada.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={roomActionBusy}
              onClick={() => void handleCreateRoom(true)}
              className="w-full py-3.5 px-4 rounded-lg bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              Criar Sala Pública (8 Vagas)
            </button>

            <button
              type="button"
              disabled={roomActionBusy}
              onClick={() => void handleCreateRoom(false)}
              className="w-full py-3 px-4 rounded-lg border border-slate-700 bg-[#141D32] hover:border-amber-400/60 hover:bg-[#1B2742] text-amber-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              Criar Sala Privada (Código)
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleJoinRoom(joinCode);
            }}
            className="space-y-2.5 pt-4 border-t border-slate-800/80"
          >
            <label htmlFor="pvp-room-code" className="text-xs font-medium text-slate-300 block">
              Entrar com código de sala
            </label>
            <div className="flex items-center gap-2">
              <input
                id="pvp-room-code"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                placeholder="Ex: RUNA42"
                maxLength={6}
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 focus:border-amber-400 focus:outline-none text-xs font-mono-tabular tracking-widest uppercase text-slate-100 placeholder:text-slate-500 placeholder:tracking-normal placeholder:normal-case"
              />
              <button
                type="submit"
                disabled={roomActionBusy || joinCode.length < 6}
                className="px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                Entrar
              </button>
            </div>
          </form>

          {roomError && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {roomError}
            </div>
          )}
        </section>

        {/* Right: Live Open Rooms Directory */}
        <section className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#111829] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400 shrink-0" />
              Salas Públicas Abertas ({openRooms.length})
            </h2>
            <span className="text-[11px] text-slate-400">Atualização em tempo real</span>
          </div>

          {openRooms.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 bg-[#0C1222] px-6 py-12 text-center space-y-2">
              <div className="text-sm font-semibold text-slate-300">
                Nenhuma sala pública aberta no momento
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Crie uma sala pública ao lado para que outros jogadores possam entrar ou inicie imediatamente com bots completando as vagas.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {openRooms.map((room) => {
                const isMine = room.hostUid === profile.uid;
                const isFull = room.humanCount >= (room.maxPlayers || MAX_PVP_PLAYERS);
                return (
                  <div
                    key={room.roomCode}
                    className="rounded-lg border border-slate-800 bg-[#0D1424] px-4 py-3 flex items-center justify-between gap-3 hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {room.hostPhoto ? (
                        <img
                          src={room.hostPhoto}
                          alt={room.hostName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-amber-400/50 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-amber-200 shrink-0">
                          {room.hostName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-100 truncate">
                          {room.hostName}
                          {isMine && (
                            <span className="ml-2 text-[11px] text-amber-300 font-medium">
                              (Sua Sala)
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono-tabular text-slate-400 mt-0.5">
                          Código {room.roomCode} · {room.humanCount}/
                          {room.maxPlayers || MAX_PVP_PLAYERS} jogadores ·{' '}
                          {formatRankShort(room.hostElo)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={roomActionBusy || (!isMine && isFull)}
                      onClick={() => void handleJoinRoom(room.roomCode)}
                      className={`px-4 py-2 rounded-md text-xs font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                        isMine
                          ? 'bg-[#1E2B45] hover:bg-[#293B5E] text-amber-200'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      }`}
                    >
                      {isMine ? 'Voltar à Sala' : isFull ? 'Lotada' : 'Entrar'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
