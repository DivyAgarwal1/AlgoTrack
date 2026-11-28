import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

const DEMO_USER = {
  uid: 'demo-user',
  displayName: 'Demo User',
  email: 'demo@algotrack.app',
  isDemo: true
};

const DEMO_HANDLES = {
  codeforces: 'tourist',
  leetcode: 'neal_wu',
  atcoder: 'tourist'
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [handles, setHandles] = useState(null);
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

    let unsubDoc = null;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (unsubDoc) {
        unsubDoc();
        unsubDoc = null;
      }

      if (sessionStorage.getItem('algotrack_demo_mode') === 'true') {
        return;
      }

      setUser(currentUser);
      
      if (currentUser) {
        // Fetch user handles from Firestore
        const userDocRef = doc(db, 'users', currentUser.uid);
        
        // Use snapshot to auto-update handles if they change in the future
        unsubDoc = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists()) {
            setHandles(docSnap.data().handles || null);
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

  const value = {
    user,
    handles,
    loading,
    setHandles, // For optimistic UI updates & demo mode
    enterDemoMode,
    exitDemoMode
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
