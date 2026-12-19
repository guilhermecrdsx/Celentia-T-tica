import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { clampRankPoints, computePlacementPointsDelta, getRankTitle } from '../game/ranking';
import { TraitId } from '../game/types';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './client';

export const ALLOWED_PROFILE_TRAITS: readonly TraitId[] = [
  'fogo',
  'agua',
  'divino',
  'sombrio',
  'tank',
  'lutador',
  'atirador',
  'mago',
  'dragao',
  'arcanjo',
  'fada',
  'fera',
] as const;

export const NICK_MIN_LENGTH = 2;
export const NICK_MAX_LENGTH = 20;
export const NICK_COOLDOWN_DAYS = 10;
export const NICK_COOLDOWN_MS = NICK_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export interface PlayerProfile {
  uid: string;
  nickname: string;
  nickChangedAt?: Timestamp | null;
  photoUrl: string;
  favoriteTrait: TraitId;
  title: string;
  elo: number; // Ranked points: 0 = Bronze 5 (0 pts) .. 1500 = Ouro 1 (100 pts)
  wins: number;
  losses: number;
  matchesPlayed: number;
  isPublic: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OnlineMatchRecord {
  matchId: string;
  userId: string;
  roomCode: string;
  placement: number;
  humanPlayers: number;
  winnerName: string;
  won: boolean;
  roundsPlayed: number;
  finalHp: number;
  eloDelta: number;
  topSynergy: string;
  createdAt?: Timestamp | null;
}

export function cleanNickInput(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, NICK_MAX_LENGTH);
}

export function validateNick(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = cleanNickInput(raw);
  if (cleaned.length < NICK_MIN_LENGTH || cleaned.length > NICK_MAX_LENGTH) {
    return {
      valid: false,
      cleaned,
      error: `O Nick deve ter entre ${NICK_MIN_LENGTH} e ${NICK_MAX_LENGTH} caracteres.`,
    };
  }
  return { valid: true, cleaned };
}

export function sanitizeTitle(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
  if (cleaned.length >= 2) return cleaned;
  return getRankTitle(0);
}

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().slice(0, 500);
}

export function sanitizeTrait(raw: string): TraitId {
  return (ALLOWED_PROFILE_TRAITS as readonly string[]).includes(raw)
    ? (raw as TraitId)
    : 'fogo';
}

export function getNickCooldownRemainingMs(profile: PlayerProfile | null): number {
  if (!profile || !profile.nickChangedAt) return 0;
  const changedAtMs =
    typeof profile.nickChangedAt.toMillis === 'function' ? profile.nickChangedAt.toMillis() : 0;
  if (changedAtMs <= 0) return 0;
  const elapsed = Date.now() - changedAtMs;
  return Math.max(0, NICK_COOLDOWN_MS - elapsed);
}

export function canChangeNickNow(profile: PlayerProfile | null): boolean {
  return getNickCooldownRemainingMs(profile) <= 0;
}

export function formatNickCooldown(remainingMs: number): string {
  if (remainingMs <= 0) return 'Disponível agora';
  const totalMinutes = Math.ceil(remainingMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}min`;
  return `${Math.max(1, mins)}min`;
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
}

// Per-UID in-flight promise guard prevents duplicate concurrent writes on login
const inFlightUserLoads = new Map<string, Promise<PlayerProfile | null>>();

/**
 * Ensures the owner-only private /users/{uid} record exists and loads /profiles/{uid}.
 * Automatically resets untouched legacy 1000-elo profiles (0 matches played) to Bronze 5 (0 pts).
 */
export async function ensurePrivateUserAndLoadProfile(user: User): Promise<PlayerProfile | null> {
  const existing = inFlightUserLoads.get(user.uid);
  if (existing) return existing;

  const task = (async (): Promise<PlayerProfile | null> => {
    const uid = user.uid;
    const userPath = `users/${uid}`;
    const profilePath = `profiles/${uid}`;

    const userRef = doc(db, 'users', uid);
    const safeEmail = (user.email ?? `${uid}@google.local`).slice(0, 254);
    try {
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid,
          email: safeEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (userSnap.data()?.email !== safeEmail) {
        await updateDoc(userRef, {
          email: safeEmail,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    const profileRef = doc(db, 'profiles', uid);
    try {
      const profSnap = await getDoc(profileRef);
      if (!profSnap.exists()) {
        return null;
      }
      const data = profSnap.data() as PlayerProfile;

      // Migrate untouched legacy 1000-elo profile to Bronze 5 (0 pts)
      if (data.matchesPlayed === 0 && data.elo === 1000 && data.nickChangedAt) {
        await updateDoc(profileRef, {
          elo: 0,
          updatedAt: serverTimestamp(),
        });
        return { ...data, elo: 0 };
      }

      return data;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, profilePath);
    }
  })();

  inFlightUserLoads.set(user.uid, task);
  try {
    return await task;
  } finally {
    inFlightUserLoads.delete(user.uid);
  }
}

/**
 * Completes mandatory Nick setup for brand-new accounts (starts at Bronze 5 with 0 pts)
 * or legacy profiles missing nickChangedAt (Action 1B migration).
 */
export async function completeNickSetup(
  user: User,
  input: {
    nick: string;
    favoriteTrait?: TraitId;
    title?: string;
  }
): Promise<PlayerProfile> {
  const validation = validateNick(input.nick);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const uid = user.uid;
  const profilePath = `profiles/${uid}`;
  const profileRef = doc(db, 'profiles', uid);
  const safePhoto = sanitizePhotoUrl(user.photoURL);
  const safeTrait = sanitizeTrait(input.favoriteTrait ?? 'fogo');

  try {
    const existingSnap = await getDoc(profileRef);
    if (!existingSnap.exists()) {
      await setDoc(profileRef, {
        uid,
        nickname: validation.cleaned,
        nickChangedAt: serverTimestamp(),
        photoUrl: safePhoto,
        favoriteTrait: safeTrait,
        title: getRankTitle(0),
        elo: 0, // Every new player starts at Bronze 5 with 0 points
        wins: 0,
        losses: 0,
        matchesPlayed: 0,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data() as PlayerProfile;
      if (!existingData.nickChangedAt) {
        const nextElo =
          existingData.matchesPlayed === 0 && existingData.elo === 1000 ? 0 : existingData.elo;
        await updateDoc(profileRef, {
          nickname: validation.cleaned,
          nickChangedAt: serverTimestamp(),
          photoUrl: safePhoto || existingData.photoUrl || '',
          favoriteTrait: safeTrait,
          title: getRankTitle(nextElo),
          elo: nextElo,
          updatedAt: serverTimestamp(),
        });
      } else {
        return existingData;
      }
    }

    const refreshed = await getDoc(profileRef);
    return refreshed.data() as PlayerProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function fetchPlayerProfile(uid: string): Promise<PlayerProfile | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    return snap.exists() ? (snap.data() as PlayerProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updatePlayerProfile(
  uid: string,
  currentProfile: PlayerProfile,
  updates: {
    nickname: string;
    favoriteTrait: TraitId;
    title: string;
    photoUrl: string;
  }
): Promise<PlayerProfile> {
  const path = `profiles/${uid}`;
  const profileRef = doc(db, 'profiles', uid);

  const nickCheck = validateNick(updates.nickname);
  if (!nickCheck.valid) {
    throw new Error(nickCheck.error);
  }

  const nickChanged = nickCheck.cleaned !== currentProfile.nickname;
  const safeTrait = sanitizeTrait(updates.favoriteTrait);
  const safeTitle = getRankTitle(currentProfile.elo);
  const safePhoto = sanitizePhotoUrl(updates.photoUrl);

  if (nickChanged) {
    const remainingMs = getNickCooldownRemainingMs(currentProfile);
    if (remainingMs > 0) {
      throw new Error(
        `Você só pode alterar seu Nick uma vez a cada ${NICK_COOLDOWN_DAYS} dias. Próxima troca em ${formatNickCooldown(remainingMs)}.`
      );
    }

    try {
      await updateDoc(profileRef, {
        nickname: nickCheck.cleaned,
        nickChangedAt: serverTimestamp(),
        favoriteTrait: safeTrait,
        title: safeTitle,
        photoUrl: safePhoto,
        updatedAt: serverTimestamp(),
      });
      const refreshed = await getDoc(profileRef);
      return refreshed.data() as PlayerProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await updateDoc(profileRef, {
        favoriteTrait: safeTrait,
        title: safeTitle,
        photoUrl: safePhoto,
        updatedAt: serverTimestamp(),
      });
      const refreshed = await getDoc(profileRef);
      return refreshed.data() as PlayerProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function fetchOnlineLeaderboard(maxEntries = 15): Promise<PlayerProfile[]> {
  const path = 'profiles';
  try {
    const q = query(collection(db, 'profiles'), where('isPublic', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as PlayerProfile);
    list.sort((a, b) => b.elo - a.elo || b.wins - a.wins || a.nickname.localeCompare(b.nickname));
    return list.slice(0, maxEntries);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOnlineMatchHistory(
  uid: string,
  maxEntries = 15
): Promise<OnlineMatchRecord[]> {
  const path = `profiles/${uid}/matches`;
  try {
    const q = query(
      collection(db, 'profiles', uid, 'matches'),
      where('userId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as OnlineMatchRecord);
    list.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
    return list.slice(0, maxEntries);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Records a completed ranked match (Online or Solo) and applies points toward
 * Bronze 5 (0 pts) -> Ouro 1 (1500 pts max).
 */
export async function recordOnlineMatchResult(
  profile: PlayerProfile,
  outcome: {
    roomCode: string;
    placement: number;
    humanPlayers: number;
    winnerName: string;
    roundsPlayed: number;
    finalHp: number;
    topSynergy: string;
  }
): Promise<{ updatedProfile: PlayerProfile; eloDelta: number }> {
  const uid = profile.uid;
  const clampedPlacement = Math.max(1, Math.min(8, Math.round(outcome.placement)));
  const won = clampedPlacement <= 4;
  const rawDelta = computePlacementPointsDelta(clampedPlacement);
  const currentPts = clampRankPoints(profile.elo);
  const nextElo = clampRankPoints(currentPts + rawDelta);
  const actualDelta = nextElo - currentPts;
  const nextWins = profile.wins + (won ? 1 : 0);
  const nextLosses = profile.losses + (won ? 0 : 1);
  const nextMatches = profile.matchesPlayed + 1;
  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const profileRef = doc(db, 'profiles', uid);
  const matchRef = doc(db, 'profiles', uid, 'matches', matchId);

  const nextTitle = getRankTitle(nextElo);
  const batch = writeBatch(db);
  batch.update(profileRef, {
    elo: nextElo,
    title: nextTitle,
    wins: nextWins,
    losses: nextLosses,
    matchesPlayed: nextMatches,
    updatedAt: serverTimestamp(),
  });
  batch.set(matchRef, {
    matchId,
    userId: uid,
    roomCode: outcome.roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(6, '0'),
    placement: clampedPlacement,
    humanPlayers: Math.max(1, Math.min(8, Math.round(outcome.humanPlayers))),
    winnerName: outcome.winnerName.trim().slice(0, 32) || 'Campeão',
    won,
    roundsPlayed: Math.max(1, Math.min(100, Math.round(outcome.roundsPlayed))),
    finalHp: Math.max(0, Math.min(100, Math.round(outcome.finalHp))),
    eloDelta: actualDelta,
    topSynergy: outcome.topSynergy.trim().slice(0, 40) || 'Formação Livre',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      updatedProfile: {
        ...profile,
        elo: nextElo,
        title: nextTitle,
        wins: nextWins,
        losses: nextLosses,
        matchesPlayed: nextMatches,
      },
      eloDelta: actualDelta,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
  }
}
