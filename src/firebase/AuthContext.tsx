import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { TraitId } from '../game/types';
import { auth } from './client';
import {
  completeNickSetup,
  ensurePrivateUserAndLoadProfile,
  fetchPlayerProfile,
  PlayerProfile,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  updatePlayerProfile,
} from './profileService';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: PlayerProfile | null;
  needsNickSetup: boolean;
  authLoading: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  completeNickOnboarding: (input: {
    nick: string;
    favoriteTrait?: TraitId;
    title?: string;
  }) => Promise<PlayerProfile | null>;
  saveProfile: (updates: {
    nickname: string;
    favoriteTrait: TraitId;
    title: string;
    photoUrl: string;
  }) => Promise<PlayerProfile | null>;
  setLocalProfile: React.Dispatch<React.SetStateAction<PlayerProfile | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthError(null);

      if (nextUser) {
        setAuthLoading(true);
        try {
          const loaded = await ensurePrivateUserAndLoadProfile(nextUser);
          if (active) setProfile(loaded);
        } catch (err) {
          console.error('Failed to load player profile:', err);
          if (active) setAuthError('Não foi possível carregar seu perfil online.');
        } finally {
          if (active) {
            setAuthLoading(false);
            setAuthReady(true);
          }
        }
      } else {
        setProfile(null);
        setAuthLoading(false);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Only triggers popup auth; onAuthStateChanged is the single writer/loader (prevents race condition!)
  const signIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else {
        setAuthError('Falha ao entrar com Google. Permita pop-ups e tente novamente.');
      }
      setAuthLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOutGoogleAccount();
      setUser(null);
      setProfile(null);
    } catch (err) {
      console.error('Sign out failed:', err);
      setAuthError('Erro ao sair da conta.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    try {
      const latest = await fetchPlayerProfile(user.uid);
      setProfile(latest);
    } catch (err) {
      console.error('Refresh profile failed:', err);
    }
  }, [user]);

  const completeNickOnboarding = useCallback(
    async (input: {
      nick: string;
      favoriteTrait?: TraitId;
      title?: string;
    }): Promise<PlayerProfile | null> => {
      if (!user) return null;
      const created = await completeNickSetup(user, input);
      setProfile(created);
      return created;
    },
    [user]
  );

  const saveProfile = useCallback(
    async (updates: {
      nickname: string;
      favoriteTrait: TraitId;
      title: string;
      photoUrl: string;
    }): Promise<PlayerProfile | null> => {
      if (!user || !profile) return null;
      const updated = await updatePlayerProfile(user.uid, profile, updates);
      setProfile(updated);
      return updated;
    },
    [user, profile]
  );

  const needsNickSetup = Boolean(user && (!profile || !profile.nickChangedAt));

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        needsNickSetup,
        authLoading,
        authError,
        signIn,
        signOut,
        refreshProfile,
        completeNickOnboarding,
        saveProfile,
        setLocalProfile: setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
