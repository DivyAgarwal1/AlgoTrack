import React, { useState, useEffect } from 'react';
import { Code2, ArrowRight, User } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import type { PlatformId, UserHandles } from '../types';

interface PlatformOption {
  id: PlatformId;
  name: string;
  placeholder: string;
  color: string;
  bg: string;
  logo: string;
}

const platforms: PlatformOption[] = [
  {
    id: 'codeforces',
    name: 'Codeforces',
    placeholder: 'e.g. tourist',
    color: '#6C5DD3',
    bg: 'rgba(108, 93, 211, 0.1)',
    logo: '💜'
  },
  {
    id: 'leetcode',
    name: 'LeetCode',
    placeholder: 'e.g. neal_wu',
    color: '#FFC107',
    bg: 'rgba(255, 193, 7, 0.1)',
    logo: '💛'
  },
  {
    id: 'atcoder',
    name: 'AtCoder',
    placeholder: 'e.g. tourist',
    color: '#22C55E',
    bg: 'rgba(34, 197, 94, 0.1)',
    logo: '💚'
  }
];

interface ProfileSetupProps {
  onComplete?: (handles: UserHandles) => void;
  isEditMode?: boolean;
  onCancel?: () => void;
}

export default function ProfileSetup({ onComplete, isEditMode = false, onCancel }: ProfileSetupProps) {
  const { user, handles: existingHandles, setHandles: setContextHandles } = useAuth();
  const [handles, setHandles] = useState<UserHandles>({ codeforces: '', leetcode: '', atcoder: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (existingHandles) {
      setHandles((prev) => ({ ...prev, ...existingHandles }));
    }
  }, [existingHandles]);

  const handleChange = (id: PlatformId, value: string) => {
    setHandles((prev) => ({ ...prev, [id]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned: UserHandles = {
      codeforces: (handles.codeforces || '').trim(),
      leetcode: (handles.leetcode || '').trim(),
      atcoder: (handles.atcoder || '').trim()
    };
    const filled = Object.values(cleaned).some((v) => Boolean(v));
    if (!filled) {
      setError('Please enter at least one platform handle.');
      return;
    }
    setLoading(true);
    try {
      if (user && !user.isDemo) {
        await setDoc(doc(db, 'users', user.uid), { handles: cleaned }, { merge: true });
      }
      setContextHandles(cleaned);
      if (onComplete) onComplete(cleaned);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save handles');
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    setLoading(true);
    try {
      if (user && !user.isDemo) {
        await setDoc(doc(db, 'users', user.uid), { handles }, { merge: true });
      }
      setContextHandles(handles);
      if (onComplete) onComplete(handles);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to skip setup');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={isEditMode ? 'animation-fade-in' : 'auth-container animation-fade-in'}
      style={isEditMode ? { display: 'flex', justifyContent: 'center', padding: '1rem 0 3rem' } : undefined}
    >
      <div className="glass auth-card" style={{ maxWidth: '540px' }}>
        <div className="auth-header">
          <Code2 size={48} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
          <h2 className="gradient-text">{isEditMode ? 'Edit Platform Handles' : 'Link Your Platforms'}</h2>
          <p className="text-muted">
            {isEditMode
              ? 'Update your usernames anytime. Your dashboard will refresh automatically.'
              : "Enter your usernames below. We'll fetch your real stats from each platform."}
          </p>
        </div>

        {error && (
          <div style={{ background: 'rgba(255,117,76,0.1)', border: '1px solid var(--accent-secondary)', borderRadius: '10px', padding: '0.75rem 1rem', color: 'var(--accent-secondary)', marginBottom: '1rem', fontSize: '0.9rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {platforms.map((p) => (
            <div key={p.id}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: 'var(--text-muted)', fontWeight: '600', fontSize: '0.9rem' }}>
                <span>{p.logo}</span> {p.name}
              </label>
              <div className="input-group">
                <User size={20} className="input-icon" />
                <input
                  type="text"
                  placeholder={p.placeholder}
                  value={handles[p.id] || ''}
                  onChange={(e) => handleChange(p.id, e.target.value)}
                  style={{ borderColor: handles[p.id] ? p.color : undefined }}
                />
              </div>
            </div>
          ))}

          <button type="submit" className="auth-submit hover-scale" disabled={loading} style={{ marginTop: '1rem' }}>
            {loading ? 'Saving...' : (isEditMode ? 'Save Changes' : 'Go to Dashboard')}
            <ArrowRight size={18} />
          </button>
          {isEditMode ? (
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', background: 'none', border: 'none', cursor: 'pointer', marginTop: '0.5rem' }}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSkip}
              disabled={loading}
              style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', background: 'none', border: 'none', cursor: 'pointer', marginTop: '0.5rem' }}
            >
              Skip for now
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
