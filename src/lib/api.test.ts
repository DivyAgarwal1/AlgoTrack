import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  CACHE_TTL,
  CACHE_VERSION,
  deduplicateCodeforcesSubmissions,
  fetchWithCache
} from './api';

// Minimal in-memory localStorage stub for Node test environment
const store = new Map<string, string>();
const localStorageStub = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, v);
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => {
    store.clear();
  }
};

vi.stubGlobal('localStorage', localStorageStub);

describe('deduplicateCodeforcesSubmissions', () => {
  it('ignores non-OK verdicts and deduplicates repeated OK submissions for the same problem', () => {
    const subs = [
      { id: 1, verdict: 'WRONG_ANSWER', creationTimeSeconds: 100, programmingLanguage: 'C++', problem: { contestId: 1000, index: 'A', name: 'A' } },
      { id: 2, verdict: 'OK', creationTimeSeconds: 101, programmingLanguage: 'C++', problem: { contestId: 1000, index: 'A', name: 'A' } },
      { id: 3, verdict: 'OK', creationTimeSeconds: 102, programmingLanguage: 'C++', problem: { contestId: 1000, index: 'A', name: 'A' } },
      { id: 4, verdict: 'OK', creationTimeSeconds: 103, programmingLanguage: 'Python', problem: { contestId: 1000, index: 'B', name: 'B' } }
    ];

    const { solvedCount, uniqueSolvedSubs } = deduplicateCodeforcesSubmissions(subs);
    expect(solvedCount).toBe(2);
    expect(uniqueSolvedSubs.map((s) => s.id)).toEqual([2, 4]);
  });
});

describe('fetchWithCache (Stale-While-Revalidate)', () => {
  beforeEach(() => {
    store.clear();
  });

  it('serves fresh cache immediately and skips network fetch', async () => {
    store.set(
      CACHE_VERSION + 'cf_tourist',
      JSON.stringify({ timestamp: Date.now(), data: { solved: 500 } })
    );

    const fetchFn = vi.fn().mockResolvedValue({ solved: 501 });
    const onData = vi.fn();

    await fetchWithCache('cf_tourist', fetchFn, onData, false);

    expect(onData).toHaveBeenCalledTimes(1);
    expect(onData).toHaveBeenCalledWith({ solved: 500 }, false);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('returns stale cache immediately and revalidates in background', async () => {
    store.set(
      CACHE_VERSION + 'cf_tourist',
      JSON.stringify({ timestamp: Date.now() - CACHE_TTL - 1000, data: { solved: 500 } })
    );

    const fetchFn = vi.fn().mockResolvedValue({ solved: 505 });
    const onData = vi.fn();

    await fetchWithCache('cf_tourist', fetchFn, onData, false);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(onData).toHaveBeenNthCalledWith(1, { solved: 500 }, false);
    expect(onData).toHaveBeenNthCalledWith(2, { solved: 505 }, false);
    const updated = JSON.parse(store.get(CACHE_VERSION + 'cf_tourist')!);
    expect(updated.data).toEqual({ solved: 505 });
  });

  it('bypasses fresh cache when force = true', async () => {
    store.set(
      CACHE_VERSION + 'cf_tourist',
      JSON.stringify({ timestamp: Date.now(), data: { solved: 500 } })
    );

    const fetchFn = vi.fn().mockResolvedValue({ solved: 510 });
    const onData = vi.fn();

    await fetchWithCache('cf_tourist', fetchFn, onData, true);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(onData).toHaveBeenLastCalledWith({ solved: 510 }, false);
  });

  it('propagates error on cache miss when fetchFn fails', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error('Network down'));
    const onData = vi.fn();

    await expect(fetchWithCache('cf_missing', fetchFn, onData)).rejects.toThrow('Network down');
    expect(onData).not.toHaveBeenCalled();
  });
});
