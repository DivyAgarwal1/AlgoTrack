import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type { AppUser, DemoUser, UserHandles } from '../types';

export interface AuthContextValue {
  user: AppUser | null;
  handles: UserHandles | null;
  loading: boolean;
  setHandles: React.Dispatch<React.SetStateAction<UserHandles | null>>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

const DEMO_USER: DemoUser = {
  uid: 'demo-user',
  displayName: 'Demo User',
  email: 'demo@algotrack.app',
  isDemo: true
};

const DEMO_HANDLES: UserHandles = {
  codeforces: 'tourist',
  leetcode: 'neal_wu',
  atcoder: 'tourist'
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [handles, setHandles] = useState<UserHandles | null>(null);
  const [loading, setLoading] = useState(true);

  const enterDemoMode = () => {
    sessionStorage.setItem('algotrack_demo_mode', 'true');
    setUser(DEMO_USER);
    setHandles(DEMO_HANDLES);
    setLoading(false);
  };

  const exitDemoMode = () => {
    sessionStorage.removeItem('algotrack_demo_mode');
    setUser(null);
    setHandles(null);
  };

  useEffect(() => {
    if (sessionStorage.getItem('algotrack_demo_mode') === 'true') {
      setUser(DEMO_USER);
      setHandles(DEMO_HANDLES);
      setLoading(false);
      return;
    }

    let unsubDoc: Unsubscribe | null = null;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (unsubDoc) {
        unsubDoc();
        unsubDoc = null;
      }

      if (sessionStorage.getItem('algotrack_demo_mode') === 'true') {
        return;
      }

      setUser(currentUser as AppUser | null);

      if (currentUser) {
        const userDocRef = doc(db, 'users', currentUser.uid);

        unsubDoc = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists()) {
            setHandles((docSnap.data().handles as UserHandles) || null);
          } else {
            setHandles(null);
          }
          setLoading(false);
        });
      } else {
        setHandles(null);
        setLoading(false);
      }
    });

    return () => {
      if (unsubDoc) unsubDoc();
      unsubscribe();
    };
  }, []);

  const value: AuthContextValue = {
    user,
    handles,
    loading,
    setHandles,
    enterDemoMode,
    exitDemoMode
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
