import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { generateRivalBoard } from '../game/aiLobby';
import {
  CHAMPION_MAP,
  computePlayerDefeatDamage,
  getStageLabel,
  ITEMS,
  MAX_PLAYER_LEVEL,
  RIVAL_PROFILES,
} from '../game/data';
import { clampRankPoints } from '../game/ranking';
import { ItemId, RivalUnitBlueprint, TraitId, UnitInstance } from '../game/types';
import { db, handleFirestoreError, OperationType } from './client';
import { PlayerProfile } from './profileService';

export type PvpRoomStatus = 'waiting' | 'prep' | 'combat' | 'finished';

export const MAX_PVP_PLAYERS = 8;

export interface PvpBoardUnit {
  champId: string;
  star: 1 | 2 | 3;
  col: number;
  row: number;
  items: ItemId[];
}

export interface PvpPairing {
  p1Id: string;
  p2Id: string;
  isGhost: boolean;
}

export interface PvpRoomDoc {
  roomCode: string;
  status: PvpRoomStatus;
  isOpen: boolean;
  hostUid: string;
  hostName: string;
  hostPhoto: string;
  hostElo: number;
  maxPlayers: number;
  humanCount: number;
  round: number;
  combatSeed: number;
  pairings: PvpPairing[];
  winnerUid: string;
  winnerName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PvpRoomPlayerDoc {
  playerId: string;
  roomCode: string;
  nick: string;
  photoUrl: string;
  elo: number;
  isBot: boolean;
  hp: number;
  level: number;
  streak: number;
  eliminated: boolean;
  placement: number;
  readyRound: number;
  combatDoneRound: number;
  combatWon: boolean;
  combatSurvivors: number;
  lastRoundResult: 'none' | 'win' | 'loss' | 'draw';
  lastRoundDamage: number;
  accentColor: string;
  preferredTraits: TraitId[];
  board: PvpBoardUnit[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;

const HUMAN_ACCENT_COLORS = [
  '#D4A853',
  '#38BDF8',
  '#34D399',
  '#F472B6',
  '#A78BFA',
  '#FB923C',
  '#2DD4BF',
  '#FACC15',
];

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidRoomCodeFormat(code: string): boolean {
  return ROOM_CODE_REGEX.test(code);
}

function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

export function serializeBoardForPvp(units: UnitInstance[]): PvpBoardUnit[] {
  return units
    .filter((u) => u.location === 'board' && u.col !== undefined && u.row !== undefined)
    .filter((u) => Boolean(CHAMPION_MAP[u.champId]))
    .slice(0, 18)
    .map((u) => ({
      champId: u.champId,
      star: (u.star === 3 ? 3 : u.star === 2 ? 2 : 1) as 1 | 2 | 3,
      col: Math.max(0, Math.min(6, Math.round(u.col!))),
      row: Math.max(4, Math.min(7, Math.round(u.row!))),
      items: u.items.filter((it) => Boolean(ITEMS[it])).slice(0, 3),
    }));
}

/**
 * Converts a bot's enemy-side blueprint (rows 0..3) into player-side storage coordinates (rows 4..7)
 * so mirrorOpponentBoard handles human and bot boards uniformly.
 */
function rivalBlueprintToPlayerSideBoard(units: RivalUnitBlueprint[]): PvpBoardUnit[] {
  return units
    .filter((u) => Boolean(CHAMPION_MAP[u.champId]))
    .slice(0, 18)
    .map((u) => ({
      champId: u.champId,
      star: (u.star === 3 ? 3 : u.star === 2 ? 2 : 1) as 1 | 2 | 3,
      col: Math.max(0, Math.min(6, 6 - Math.round(u.col))),
      row: Math.max(4, Math.min(7, 7 - Math.round(u.row))),
      items: (u.items ?? []).filter((it) => Boolean(ITEMS[it])).slice(0, 3),
    }));
}

/**
 * Mirrors an opponent's board (stored in player rows 4..7) into enemy rows 0..3
 * so both players face each other's actual frontline and backline formations.
 */
export function mirrorOpponentBoard(board: PvpBoardUnit[], prefix = 'opp'): RivalUnitBlueprint[] {
  return board.slice(0, 18).map((u, idx) => ({
    uid: `${prefix}_${idx}_${u.champId}`,
    champId: u.champId,
    star: (u.star === 3 ? 3 : u.star === 2 ? 2 : 1) as 1 | 2 | 3,
    col: Math.max(0, Math.min(6, 6 - u.col)),
    row: Math.max(0, Math.min(3, 7 - u.row)),
    items: (u.items ?? []).filter((it) => Boolean(ITEMS[it])).slice(0, 3),
  }));
}

function estimateBoardPower(board: PvpBoardUnit[]): number {
  let score = 0;
  for (const u of board) {
    const def = CHAMPION_MAP[u.champId];
    if (!def) continue;
    score += def.cost * (u.star === 3 ? 4.2 : u.star === 2 ? 2.1 : 1) + u.items.length * 1.4;
  }
  return score;
}

function buildHumanPlayerDoc(
  roomCode: string,
  profile: PlayerProfile,
  colorIndex: number
): Record<string, unknown> {
  const safeNick = profile.nickname.trim().slice(0, 24);
  return {
    playerId: profile.uid,
    roomCode,
    nick: safeNick.length >= 2 ? safeNick : 'Jogador',
    photoUrl: profile.photoUrl.slice(0, 500),
    elo: clampRankPoints(profile.elo),
    isBot: false,
    hp: 100,
    level: 2,
    streak: 0,
    eliminated: false,
    placement: 0,
    readyRound: 0,
    combatDoneRound: 0,
    combatWon: false,
    combatSurvivors: 0,
    lastRoundResult: 'none',
    lastRoundDamage: 0,
    accentColor: HUMAN_ACCENT_COLORS[colorIndex % HUMAN_ACCENT_COLORS.length],
    preferredTraits: [profile.favoriteTrait],
    board: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function computeRoundPairings(alivePlayers: PvpRoomPlayerDoc[]): PvpPairing[] {
  if (alivePlayers.length <= 1) return [];
  const shuffled = [...alivePlayers].sort(() => Math.random() - 0.5);
  const pairings: PvpPairing[] = [];

  for (let i = 0; i < shuffled.length; i += 2) {
    const a = shuffled[i];
    const b = shuffled[i + 1];
    if (b) {
      // If one is human and one is bot, put human as p1 so human's live combat is authoritative
      if (a.isBot && !b.isBot) {
        pairings.push({ p1Id: b.playerId, p2Id: a.playerId, isGhost: false });
      } else {
        pairings.push({ p1Id: a.playerId, p2Id: b.playerId, isGhost: false });
      }
    } else {
      // Odd player count: pair last player against a ghost copy of another alive player
      const ghostPool = shuffled.filter((p) => p.playerId !== a.playerId);
      const ghostOpp = ghostPool[Math.floor(Math.random() * ghostPool.length)];
      if (ghostOpp) {
        pairings.push({ p1Id: a.playerId, p2Id: ghostOpp.playerId, isGhost: true });
      }
    }
  }
  return pairings;
}

export async function createPvpRoom(
  profile: PlayerProfile,
  isOpen: boolean
): Promise<string> {
  const safeHostNick = profile.nickname.trim().slice(0, 24);
  const hostName = safeHostNick.length >= 2 ? safeHostNick : 'Anfitrião';

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode();
    const roomPath = `pvp_rooms/${code}`;
    const roomRef = doc(db, 'pvp_rooms', code);

    try {
      const existingSnap = await getDoc(roomRef);
      if (existingSnap.exists()) continue;

      // Step 1: Create room doc first so subcollection rule roomExists(code) passes
      await setDoc(roomRef, {
        roomCode: code,
        status: 'waiting',
        isOpen,
        hostUid: profile.uid,
        hostName,
        hostPhoto: profile.photoUrl.slice(0, 500),
        hostElo: clampRankPoints(profile.elo),
        maxPlayers: MAX_PVP_PLAYERS,
        humanCount: 1,
        round: 1,
        combatSeed: 0,
        pairings: [],
        winnerUid: '',
        winnerName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Step 2: Register host in /pvp_rooms/{code}/players/{hostUid}
      const hostPlayerRef = doc(db, 'pvp_rooms', code, 'players', profile.uid);
      await setDoc(hostPlayerRef, buildHumanPlayerDoc(code, profile, 0));

      return code;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, roomPath);
    }
  }
  throw new Error('Não foi possível gerar um código de sala disponível. Tente novamente.');
}

export async function joinPvpRoom(
  rawCode: string,
  profile: PlayerProfile
): Promise<string> {
  const code = normalizeRoomCode(rawCode);
  if (!isValidRoomCodeFormat(code)) {
    throw new Error('Código de sala inválido. Use 6 letras/números.');
  }

  const roomPath = `pvp_rooms/${code}`;
  const roomRef = doc(db, 'pvp_rooms', code);
  const playerRef = doc(db, 'pvp_rooms', code, 'players', profile.uid);

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) {
        throw new Error('Sala não encontrada. Verifique o código informado.');
      }
      const room = roomSnap.data() as PvpRoomDoc;
      const myPlayerSnap = await tx.get(playerRef);

      if (myPlayerSnap.exists()) {
        // Player is already in this room (host or returning human participant)
        if (room.status === 'finished') {
          throw new Error('Esta partida já foi encerrada.');
        }
        return;
      }

      if (room.status !== 'waiting') {
        throw new Error('Esta partida já começou.');
      }
      if (room.humanCount >= MAX_PVP_PLAYERS) {
        throw new Error('Esta sala já está lotada (8/8 jogadores).');
      }

      tx.set(playerRef, buildHumanPlayerDoc(code, profile, room.humanCount));
      tx.update(roomRef, {
        humanCount: room.humanCount + 1,
        updatedAt: serverTimestamp(),
      });
    });

    return code;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Sala não encontrada') ||
        error.message.includes('já começou') ||
        error.message.includes('já está lotada') ||
        error.message.includes('já foi encerrada'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

export async function leaveWaitingPvpRoom(
  roomCode: string,
  uid: string,
  isHost: boolean
): Promise<void> {
  const roomPath = `pvp_rooms/${roomCode}`;
  const roomRef = doc(db, 'pvp_rooms', roomCode);

  try {
    if (isHost) {
      // Delete all waiting player docs first, then delete the room itself
      const playersSnap = await getDocs(
        query(
          collection(db, 'pvp_rooms', roomCode, 'players'),
          where('roomCode', '==', roomCode),
          limit(MAX_PVP_PLAYERS)
        )
      );
      const batch = writeBatch(db);
      for (const d of playersSnap.docs) {
        batch.delete(d.ref);
      }
      await batch.commit();
      await deleteDoc(roomRef);
      return;
    }

    const playerRef = doc(db, 'pvp_rooms', roomCode, 'players', uid);
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as PvpRoomDoc;
      if (room.status !== 'waiting') return;
      const mySnap = await tx.get(playerRef);
      if (!mySnap.exists()) return;

      tx.delete(playerRef);
      tx.update(roomRef, {
        humanCount: Math.max(1, room.humanCount - 1),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, roomPath);
  }
}

export function subscribeToPvpRoom(
  roomCode: string,
  onRoom: (room: PvpRoomDoc | null) => void
): Unsubscribe {
  const roomPath = `pvp_rooms/${roomCode}`;
  return onSnapshot(
    doc(db, 'pvp_rooms', roomCode),
    (snap) => {
      onRoom(snap.exists() ? (snap.data() as PvpRoomDoc) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, roomPath);
    }
  );
}

export function subscribeToPvpRoomPlayers(
  roomCode: string,
  onPlayers: (players: PvpRoomPlayerDoc[]) => void
): Unsubscribe {
  const path = `pvp_rooms/${roomCode}/players`;
  const q = query(
    collection(db, 'pvp_rooms', roomCode, 'players'),
    where('roomCode', '==', roomCode),
    limit(MAX_PVP_PLAYERS)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as PvpRoomPlayerDoc);
      list.sort((a, b) => {
        if (a.isBot !== b.isBot) return a.isBot ? 1 : -1;
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return ta - tb || a.nick.localeCompare(b.nick);
      });
      onPlayers(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Single-field query on isOpen == true (guaranteed automatic single-field index;
 * firestore.rules enforces isOpen == false whenever status != 'waiting').
 */
export function subscribeToOpenPvpRooms(
  onRooms: (rooms: PvpRoomDoc[]) => void
): Unsubscribe {
  const path = 'pvp_rooms';
  const q = query(collection(db, 'pvp_rooms'), where('isOpen', '==', true), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const rooms = snap.docs
        .map((d) => d.data() as PvpRoomDoc)
        .filter((r) => r.status === 'waiting');
      rooms.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      onRooms(rooms);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Host starts the match from waiting lobby:
 * fills remaining slots up to 8 with AI bots and transitions the room to round 1 PREP.
 */
export async function startPvpTournament(
  roomCode: string,
  hostUid: string,
  currentHumans: PvpRoomPlayerDoc[]
): Promise<void> {
  const roomPath = `pvp_rooms/${roomCode}`;
  const roomRef = doc(db, 'pvp_rooms', roomCode);

  const humansOnly = currentHumans.filter((p) => !p.isBot);
  const botsNeeded = Math.max(0, MAX_PVP_PLAYERS - humansOnly.length);
  const usedNames = new Set(humansOnly.map((h) => h.nick.toLowerCase()));

  const batch = writeBatch(db);
  const allParticipants: PvpRoomPlayerDoc[] = [...humansOnly];

  for (let i = 0; i < botsNeeded; i++) {
    const botProfile = RIVAL_PROFILES[i % RIVAL_PROFILES.length];
    const botId = `bot_${i + 1}`;
    let botNick = botProfile.name;
    if (usedNames.has(botNick.toLowerCase())) {
      botNick = `${botProfile.name} Bot`;
    }
    usedNames.add(botNick.toLowerCase());

    const initialBoard = rivalBlueprintToPlayerSideBoard(
      generateRivalBoard(1, 2, botProfile.preferredTraits, 'padrao')
    );

    const botRef = doc(db, 'pvp_rooms', roomCode, 'players', botId);
    const botDoc: Record<string, unknown> = {
      playerId: botId,
      roomCode,
      nick: botNick.slice(0, 24),
      photoUrl: '',
      elo: 0,
      isBot: true,
      hp: 100,
      level: 2,
      streak: 0,
      eliminated: false,
      placement: 0,
      readyRound: 1,
      combatDoneRound: 0,
      combatWon: false,
      combatSurvivors: 0,
      lastRoundResult: 'none',
      lastRoundDamage: 0,
      accentColor: botProfile.accentColor,
      preferredTraits: botProfile.preferredTraits,
      board: initialBoard,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(botRef, botDoc);
    allParticipants.push({
      ...(botDoc as unknown as PvpRoomPlayerDoc),
      createdAt: null,
      updatedAt: null,
    });
  }

  const initialPairings = computeRoundPairings(allParticipants);

  batch.update(roomRef, {
    status: 'prep',
    isOpen: false,
    pairings: initialPairings,
    updatedAt: serverTimestamp(),
  });

  try {
    // Double-check caller is host before committing
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as PvpRoomDoc;
    if (room.hostUid !== hostUid || room.status !== 'waiting') return;

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

export async function submitPlayerReady(
  roomCode: string,
  uid: string,
  boardUnits: UnitInstance[],
  level: number,
  round: number
): Promise<void> {
  const path = `pvp_rooms/${roomCode}/players/${uid}`;
  const playerRef = doc(db, 'pvp_rooms', roomCode, 'players', uid);
  const serialized = serializeBoardForPvp(boardUnits);
  const clampedLevel = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.round(level)));

  try {
    await updateDoc(playerRef, {
      board: serialized,
      level: clampedLevel,
      readyRound: Math.max(1, Math.min(100, Math.round(round))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hostStartCombatRound(
  roomCode: string,
  round: number,
  alivePlayers: PvpRoomPlayerDoc[]
): Promise<void> {
  const roomPath = `pvp_rooms/${roomCode}`;
  const roomRef = doc(db, 'pvp_rooms', roomCode);
  const stageInfo = getStageLabel(round);
  const pairings = stageInfo.isPvE ? [] : computeRoundPairings(alivePlayers);
  const combatSeed = Math.floor(Math.random() * 2147483000) + 1;

  try {
    await updateDoc(roomRef, {
      status: 'combat',
      combatSeed,
      pairings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

export async function submitPlayerCombatReport(
  roomCode: string,
  uid: string,
  round: number,
  won: boolean,
  survivors: number
): Promise<void> {
  const path = `pvp_rooms/${roomCode}/players/${uid}`;
  const playerRef = doc(db, 'pvp_rooms', roomCode, 'players', uid);
  try {
    await updateDoc(playerRef, {
      combatDoneRound: Math.max(1, Math.min(100, Math.round(round))),
      combatWon: won,
      combatSurvivors: Math.max(0, Math.min(20, Math.round(survivors))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function getTargetBotLevel(roundNumber: number): number {
  return Math.min(
    MAX_PLAYER_LEVEL,
    roundNumber <= 2
      ? 2
      : roundNumber === 3
        ? 3
        : roundNumber <= 5
          ? 4
          : roundNumber <= 8
            ? 5
            : roundNumber <= 11
              ? 6
              : roundNumber <= 15
                ? 7
                : roundNumber <= 19
                  ? 8
                  : roundNumber <= 23
                    ? 9
                    : 10
  );
}

/**
 * Host reconciles all 8 players after every alive human finishes the round's combat:
 * applies damage, streaks, eliminations, placements, evolves surviving bots,
 * and advances the room to round + 1 PREP (or 'finished' when <= 1 player remains).
 */
export async function hostResolveTournamentRound(
  roomCode: string,
  round: number,
  allPlayers: PvpRoomPlayerDoc[],
  pairings: PvpPairing[]
): Promise<void> {
  const roomPath = `pvp_rooms/${roomCode}`;
  const roomRef = doc(db, 'pvp_rooms', roomCode);
  const stageInfo = getStageLabel(round);

  // Deep clone mutable state for reconciliation
  const working = new Map<string, PvpRoomPlayerDoc>();
  for (const p of allPlayers) {
    working.set(p.playerId, { ...p, lastRoundResult: 'none', lastRoundDamage: 0 });
  }

  if (stageInfo.isPvE) {
    // PvE Monsters / Stage Boss round: each human uses their own combat report; bots survive PvE
    for (const p of working.values()) {
      if (p.eliminated) continue;
      if (p.isBot) {
        p.lastRoundResult = 'win';
        p.lastRoundDamage = 0;
        continue;
      }
      if (p.combatWon) {
        p.lastRoundResult = 'win';
        p.lastRoundDamage = 0;
      } else {
        const dmg = computePlayerDefeatDamage(
          p.hp,
          stageInfo.stage,
          Math.max(1, p.combatSurvivors),
          true
        );
        p.hp = Math.max(0, p.hp - dmg);
        p.lastRoundResult = 'loss';
        p.lastRoundDamage = dmg;
      }
    }
  } else {
    // PvP Round: resolve each pairing cleanly
    for (const pair of pairings) {
      const p1 = working.get(pair.p1Id);
      const p2 = working.get(pair.p2Id);
      if (!p1 || p1.eliminated) continue;

      if (pair.isGhost) {
        // Only p1 takes/avoids damage against ghost copy of p2
        if (!p1.isBot) {
          if (p1.combatWon) {
            p1.streak = p1.streak > 0 ? p1.streak + 1 : 1;
            p1.lastRoundResult = 'win';
            p1.lastRoundDamage = 0;
          } else {
            const dmg = computePlayerDefeatDamage(
              p1.hp,
              stageInfo.stage,
              Math.max(1, p1.combatSurvivors),
              false
            );
            p1.hp = Math.max(0, p1.hp - dmg);
            p1.streak = p1.streak < 0 ? p1.streak - 1 : -1;
            p1.lastRoundResult = 'loss';
            p1.lastRoundDamage = dmg;
          }
        } else if (p2) {
          const power1 = estimateBoardPower(p1.board) + Math.random() * 6;
          const power2 = estimateBoardPower(p2.board) + Math.random() * 6;
          if (power1 >= power2) {
            p1.streak = p1.streak > 0 ? p1.streak + 1 : 1;
            p1.lastRoundResult = 'win';
          } else {
            const dmg = computePlayerDefeatDamage(p1.hp, stageInfo.stage, 2, false);
            p1.hp = Math.max(0, p1.hp - dmg);
            p1.streak = p1.streak < 0 ? p1.streak - 1 : -1;
            p1.lastRoundResult = 'loss';
            p1.lastRoundDamage = dmg;
          }
        }
        continue;
      }

      if (!p2 || p2.eliminated) continue;

      // Determine winner: if p1 is human, p1's combat report is authoritative for the matchup
      let p1Won: boolean;
      let winnerSurvivors: number;

      if (!p1.isBot) {
        p1Won = p1.combatWon;
        winnerSurvivors = Math.max(1, p1.combatSurvivors || 1);
      } else if (!p2.isBot) {
        p1Won = !p2.combatWon;
        winnerSurvivors = Math.max(1, p2.combatSurvivors || 1);
      } else {
        // Bot vs Bot offscreen simulation
        const power1 = estimateBoardPower(p1.board) + Math.random() * 6;
        const power2 = estimateBoardPower(p2.board) + Math.random() * 6;
        p1Won = power1 >= power2;
        winnerSurvivors = 1 + Math.floor(Math.random() * 3);
      }

      const winner = p1Won ? p1 : p2;
      const loser = p1Won ? p2 : p1;

      const dmg = computePlayerDefeatDamage(loser.hp, stageInfo.stage, winnerSurvivors, false);
      loser.hp = Math.max(0, loser.hp - dmg);
      loser.streak = loser.streak < 0 ? loser.streak - 1 : -1;
      loser.lastRoundResult = 'loss';
      loser.lastRoundDamage = dmg;

      winner.streak = winner.streak > 0 ? winner.streak + 1 : 1;
      winner.lastRoundResult = 'win';
      winner.lastRoundDamage = 0;
    }
  }

  // Assign placements for any newly eliminated players
  const newlyDead = Array.from(working.values())
    .filter((p) => !p.eliminated && p.hp <= 0)
    .sort((a, b) => b.lastRoundDamage - a.lastRoundDamage); // higher overkill dies first

  let remainingAlive = Array.from(working.values()).filter((p) => !p.eliminated && p.hp > 0).length;
  for (let i = newlyDead.length - 1; i >= 0; i--) {
    const dead = newlyDead[i];
    dead.eliminated = true;
    dead.placement = remainingAlive + 1 + i;
  }

  const survivors = Array.from(working.values()).filter((p) => !p.eliminated && p.hp > 0);
  // Tournament runs until a single champion survives (allows eliminated humans to spectate)
  const tournamentOver = survivors.length <= 1;
  const nextRound = Math.min(100, round + 1);
  const targetBotLevel = getTargetBotLevel(nextRound);

  let winnerUid = '';
  let winnerName = '';

  if (tournamentOver) {
    const ranked = Array.from(working.values()).sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return (a.placement || 9) - (b.placement || 9);
    });
    ranked.forEach((p, idx) => {
      if (p.placement === 0) {
        p.placement = idx + 1;
      }
    });
    const champ = ranked[0];
    winnerUid = champ ? champ.playerId : 'bot_1';
    winnerName = champ ? champ.nick : 'Campeão';
  } else {
    // Evolve surviving bots for next round
    for (const p of working.values()) {
      if (p.isBot && !p.eliminated) {
        const jitter = Math.random() < 0.2 ? 1 : 0;
        const nextLvl = Math.min(MAX_PLAYER_LEVEL, Math.max(p.level, targetBotLevel + jitter));
        p.level = nextLvl;
        p.readyRound = nextRound;
        p.board = rivalBlueprintToPlayerSideBoard(
          generateRivalBoard(nextRound, nextLvl, p.preferredTraits, 'padrao')
        );
      }
    }
  }

  const batch = writeBatch(db);
  for (const p of working.values()) {
    const pRef = doc(db, 'pvp_rooms', roomCode, 'players', p.playerId);
    batch.update(pRef, {
      hp: Math.max(0, Math.min(100, Math.round(p.hp))),
      level: Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.round(p.level))),
      streak: Math.max(-50, Math.min(50, Math.round(p.streak))),
      eliminated: p.eliminated,
      placement: Math.max(0, Math.min(8, Math.round(p.placement))),
      readyRound: Math.max(0, Math.min(100, Math.round(p.readyRound))),
      board: p.board,
      lastRoundResult: p.lastRoundResult,
      lastRoundDamage: Math.max(0, Math.min(100, Math.round(p.lastRoundDamage))),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    // Commit participant updates while room status is still 'combat', then transition room status
    await batch.commit();
    if (tournamentOver) {
      await updateDoc(roomRef, {
        status: 'finished',
        round,
        pairings: [],
        winnerUid,
        winnerName: winnerName.slice(0, 32),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(roomRef, {
        status: 'prep',
        round: nextRound,
        pairings: [],
        winnerUid: '',
        winnerName: '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

export async function surrenderTournamentPlayer(
  roomCode: string,
  uid: string,
  allPlayers: PvpRoomPlayerDoc[]
): Promise<number> {
  const playerPath = `pvp_rooms/${roomCode}/players/${uid}`;
  const playerRef = doc(db, 'pvp_rooms', roomCode, 'players', uid);
  const aliveOthers = allPlayers.filter((p) => !p.eliminated && p.playerId !== uid);
  const myPlacement = Math.max(1, Math.min(8, aliveOthers.length + 1));

  try {
    await updateDoc(playerRef, {
      hp: 0,
      eliminated: true,
      placement: myPlacement,
      updatedAt: serverTimestamp(),
    });
    return myPlacement;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, playerPath);
  }
}

export async function closeActiveRoomAsHost(
  roomCode: string,
  uid: string,
  allPlayers: PvpRoomPlayerDoc[]
): Promise<void> {
  const roomPath = `pvp_rooms/${roomCode}`;
  const aliveOthers = allPlayers.filter((p) => !p.eliminated && p.playerId !== uid);
  const topOther = [...aliveOthers].sort((a, b) => b.hp - a.hp)[0];

  try {
    await updateDoc(doc(db, 'pvp_rooms', roomCode), {
      status: 'finished',
      isOpen: false,
      winnerUid: topOther ? topOther.playerId : uid,
      winnerName: topOther ? topOther.nick.slice(0, 32) : 'Encerrado',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomPath);
  }
}

