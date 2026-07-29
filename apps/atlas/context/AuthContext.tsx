import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Models } from 'react-native-appwrite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { account } from '@/services/appwrite';

export type AuthUser = Models.User<Models.Preferences>;

// A minimal local-mode user that satisfies the AuthUser shape
function makeLocalUser(name: string, email: string): AuthUser {
  const id = `local_${email.replace(/[^a-z0-9]/gi, '_')}`;
  return {
    $id: id,
    $createdAt: new Date().toISOString(),
    $updatedAt: new Date().toISOString(),
    name,
    email,
    phone: '',
    labels: [],
    password: '',
    hash: '',
    hashOptions: {},
    registration: new Date().toISOString(),
    status: true,
    passwordUpdate: new Date().toISOString(),
    emailVerification: false,
    phoneVerification: false,
    mfa: false,
    prefs: {},
    targets: [],
    accessedAt: new Date().toISOString(),
  } as unknown as AuthUser;
}

const LOCAL_SESSION_KEY = '@atlas:local_session';

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isLocalMode: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginLocally: (name: string, email: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocalMode, setIsLocalMode] = useState(false);

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      // First check for a persisted local session
      const local = await AsyncStorage.getItem(LOCAL_SESSION_KEY);
      if (local) {
        const parsed = JSON.parse(local) as AuthUser;
        setUser(parsed);
        setIsLocalMode(true);
        setIsLoading(false);
        return;
      }
      // Otherwise try Appwrite
      const currentUser = await account.get();
      setUser(currentUser);
      setIsLocalMode(false);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    await account.createEmailPasswordSession(email, password);
    const currentUser = await account.get();
    setUser(currentUser);
    setIsLocalMode(false);
  };

  const loginLocally = async (name: string, email: string) => {
    const localUser = makeLocalUser(name || 'You', email || 'local@atlas.app');
    await AsyncStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(localUser));
    setUser(localUser);
    setIsLocalMode(true);
  };

  const register = async (email: string, password: string, name: string) => {
    const userId = Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
    await account.create(userId, email, password, name);
    await login(email, password);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(LOCAL_SESSION_KEY);
    if (!isLocalMode) {
      try {
        await account.deleteSession('current');
      } catch {
        // ignore — session may already be expired
      }
    }
    setUser(null);
    setIsLocalMode(false);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, isLocalMode, login, loginLocally, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
