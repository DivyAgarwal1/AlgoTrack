import type { ContestItem, PlatformStats, RatingPoint, SubmissionItem } from '../types';

/**
 * All real API fetching logic for CP platforms.
 * - localStorage caching with stale-while-revalidate
 * - 5-8 second AbortController timeouts
 * - Vercel Serverless + Redis shared cache for contests & CORS proxy rewrites
 */

export const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
export const CACHE_VERSION = 'v10_';

interface CachedEntry<T> {
  timestamp: number;
  data: T;
}

interface CfSubmissionRaw {
  id: number;
  verdict?: string;
  creationTimeSeconds: number;
  programmingLanguage: string;
  problem: {
    contestId?: number;
    index: string;
    name: string;
  };
}

interface CfRatingRaw {
  ratingUpdateTimeSeconds: number;
  contestName: string;
  newRating: number;
}

interface AtCoderSubmissionRaw {
  id: number;
  result: string;
  problem_id: string;
  epoch_second: number;
  language: string;
}

interface AtCoderHistoryRaw {
  IsRated: boolean;
  EndTime: string;
  ContestScreenName: string;
  NewRating: number;
}

function getCached<T>(key: string): CachedEntry<T> | null {
  try {
    const item = localStorage.getItem(CACHE_VERSION + key);
    return item ? (JSON.parse(item) as CachedEntry<T>) : null;
  } catch {
    return null;
  }
}

function isFresh<T>(cached: CachedEntry<T> | null): boolean {
  if (!cached) return false;
  return Date.now() - cached.timestamp < CACHE_TTL;
}

function setCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(
      CACHE_VERSION + key,
      JSON.stringify({
        timestamp: Date.now(),
        data
      })
    );
  } catch {
    /* storage full */
  }
}

// Fetch with timeout
export function fetchWithTimeout(
  url: string,
  timeoutMs = 5000,
  options: RequestInit = {}
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

/**
 * Generic wrapper: returns cached data instantly, fetches fresh in background.
 * Optionally force refetch ignoring cache TTL.
 */
export async function fetchWithCache<T>(
  cacheKey: string,
  fetchFn: () => Promise<T>,
  onData: (data: T, isLoading: boolean) => void,
  force = false
): Promise<void> {
  const cached = getCached<T>(cacheKey);

  // Return stale data immediately
  if (cached?.data !== undefined) {
    onData(cached.data, false);
  }

  // If cache is fresh and not forcing, don't re-fetch
  if (!force && isFresh(cached)) return;

  // Fetch fresh data
  try {
    const freshData = await fetchFn();
    setCache(cacheKey, freshData);
    onData(freshData, false);
  } catch (err) {
    // If no cached data existed, propagate error
    if (cached?.data === undefined) throw err;
  }
}

/**
 * Pure O(N) Set-based deduplication of Codeforces accepted submissions.
 */
export function deduplicateCodeforcesSubmissions(subs: CfSubmissionRaw[]): {
  solvedCount: number;
  uniqueSolvedSubs: CfSubmissionRaw[];
} {
  const solvedSet = new Set<string>();
  const uniqueSolvedSubs: CfSubmissionRaw[] = [];

  subs.forEach((s) => {
    if (s.verdict === 'OK') {
      const probKey = `${s.problem.contestId}-${s.problem.index}`;
      if (!solvedSet.has(probKey)) {
        solvedSet.add(probKey);
        uniqueSolvedSubs.push(s);
      }
    }
  });

  return { solvedCount: solvedSet.size, uniqueSolvedSubs };
}

// ─── CODEFORCES ───────────────────────────────────────────────────────────────
export async function fetchCodeforcesData(handle: string): Promise<PlatformStats> {
  const [userInfo, ratingHistory, allSubmissions] = await Promise.all([
    fetchWithTimeout(`https://codeforces.com/api/user.info?handles=${handle}`).then((r) => r.json()),
    fetchWithTimeout(`https://codeforces.com/api/user.rating?handle=${handle}`).then((r) => r.json()),
    fetchWithTimeout(`https://codeforces.com/api/user.status?handle=${handle}`).then((r) => r.json())
  ]);

  if (userInfo.status !== 'OK') throw new Error('Invalid Codeforces handle');

  const user = userInfo.result[0];

  const chart: RatingPoint[] = ((ratingHistory.result as CfRatingRaw[]) || []).map((c) => ({
    name: new Date(c.ratingUpdateTimeSeconds * 1000).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric'
    }),
    contest: c.contestName,
    rating: c.newRating
  }));

  const subs: CfSubmissionRaw[] = allSubmissions.result || [];
  const { solvedCount, uniqueSolvedSubs } = deduplicateCodeforcesSubmissions(subs);

  const recentSubmissions: SubmissionItem[] = uniqueSolvedSubs.slice(0, 20).map((s) => ({
    id: s.id,
    problem: `${s.problem.contestId}${s.problem.index}. ${s.problem.name}`,
    verdict: s.verdict || 'OK',
    time: new Date(s.creationTimeSeconds * 1000).toLocaleDateString(),
    lang: s.programmingLanguage
  }));

  const calendar: number[] = uniqueSolvedSubs
    .map((s) => s.creationTimeSeconds)
    .filter((ts): ts is number => Boolean(ts));

  return {
    handle: user.handle,
    rank: user.rank || 'unrated',
    maxRating: user.maxRating || 0,
    currentRating: user.rating || 0,
    avatar: user.avatar || '',
    solved: solvedCount,
    contestsCount: ratingHistory.result?.length || 0,
    chart,
    calendar,
    recentSubmissions
  };
}

// ─── LEETCODE ─────────────────────────────────────────────────────────────────
export async function fetchLeetcodeData(handle: string): Promise<PlatformStats> {
  const query = `
  {
    matchedUser(username: "${handle}") {
      profile { reputation ranking userAvatar }
      submitStats {
        acSubmissionNum { difficulty count }
      }
      userCalendar { submissionCalendar }
    }
    userContestRanking(username: "${handle}") { rating globalRanking attendedContestsCount }
    userContestRankingHistory(username: "${handle}") { rating contest { title startTime } }
    recentAcSubmissionList(username: "${handle}", limit: 20) { id title titleSlug timestamp }
  }`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let res: any;
  try {
    res = await fetchWithTimeout(`/api/leetcode/graphql`, 8000, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    }).then((r) => r.json());
  } catch {
    throw new Error('LeetCode API failed. Click Retry.');
  }

  if (res.errors || !res.data?.matchedUser) throw new Error('Invalid LeetCode handle');

  const user = res.data.matchedUser;
  const stats: { difficulty: string; count: number }[] = user.submitStats.acSubmissionNum;
  const contestInfo = res.data.userContestRanking || {};
  const history: { rating: number; contest: { title: string; startTime: number } }[] =
    res.data.userContestRankingHistory || [];

  const getCount = (diff: string): number =>
    stats.find((s) => s.difficulty === diff)?.count || 0;

  const chart: RatingPoint[] = history
    .filter((h) => h.rating > 0)
    .map((c) => ({
      name: new Date(c.contest.startTime * 1000).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric'
      }),
      contest: c.contest.title,
      rating: Math.round(c.rating)
    }));

  const maxRating = chart.length > 0 ? Math.max(...chart.map((c) => c.rating)) : 0;
  const currentRating = contestInfo.rating ? Math.round(contestInfo.rating) : 0;

  const recentSubmissions: SubmissionItem[] = (
    (res.data.recentAcSubmissionList as { id: string; title: string; timestamp: string }[]) || []
  ).map((s) => ({
    id: s.id,
    problem: s.title,
    verdict: 'Accepted',
    time: new Date(parseInt(s.timestamp, 10) * 1000).toLocaleDateString(),
    lang: 'Solved'
  }));

  const calendar: number[] = [];
  try {
    const subCal: Record<string, number> = JSON.parse(
      res.data.matchedUser.userCalendar.submissionCalendar
    );
    Object.keys(subCal).forEach((ts) => {
      const count = subCal[ts];
      for (let i = 0; i < count; i++) {
        calendar.push(parseInt(ts, 10));
      }
    });
  } catch {
    /* invalid calendar JSON */
  }

  return {
    handle,
    rank: user.profile.ranking ? `#${user.profile.ranking}` : 'N/A',
    maxRating,
    currentRating,
    avatar: user.profile.userAvatar || '',
    solved: getCount('All'),
    contestsCount: contestInfo.attendedContestsCount || 0,
    chart,
    calendar,
    recentSubmissions
  };
}

// ─── ATCODER ──────────────────────────────────────────────────────────────────
export async function fetchAtcoderData(handle: string): Promise<PlatformStats> {
  const [uRes, historyRes] = await Promise.all([
    fetchWithTimeout(`https://kenkoooo.com/atcoder/atcoder-api/v2/user_info?user=${handle}`)
      .then((r) => r.json())
      .catch(() => ({})),
    fetchWithTimeout(`/api/atcoder/users/${handle}/history/json`)
      .then((r) => r.json())
      .catch(() => [])
  ]);

  // Fetch all submissions from Kenkoooo (paginated by 500)
  const allSubs: AtCoderSubmissionRaw[] = [];
  let fromSecond = 0;
  for (let i = 0; i < 20; i++) {
    let chunk: AtCoderSubmissionRaw[] = [];
    try {
      chunk = await fetchWithTimeout(
        `https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=${handle}&from_second=${fromSecond}`
      ).then((r) => r.json());
    } catch {
      break;
    }
    if (!chunk || chunk.length === 0) break;
    allSubs.push(...chunk);
    if (chunk.length < 500) break;
    fromSecond = chunk[chunk.length - 1].epoch_second + 1;
  }

  allSubs.sort((a, b) => b.epoch_second - a.epoch_second);

  const solvedSet = new Set<string>();
  const uniqueSolvedSubs: AtCoderSubmissionRaw[] = [];

  allSubs.forEach((s) => {
    if (s.result === 'AC' && !solvedSet.has(s.problem_id)) {
      solvedSet.add(s.problem_id);
      uniqueSolvedSubs.push(s);
    }
  });

  const recentSubmissions: SubmissionItem[] = uniqueSolvedSubs.slice(0, 20).map((s) => ({
    id: s.id,
    problem: s.problem_id,
    verdict: 'Accepted',
    time: new Date(s.epoch_second * 1000).toLocaleDateString(),
    lang: s.language
  }));

  const chart: RatingPoint[] = ((historyRes as AtCoderHistoryRaw[]) || [])
    .filter((c) => c.IsRated)
    .map((c) => ({
      name: new Date(c.EndTime).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric'
      }),
      contest: c.ContestScreenName,
      rating: c.NewRating
    }));

  const maxRating = chart.length > 0 ? Math.max(...chart.map((c) => c.rating)) : 0;
  const currentRating = chart.length > 0 ? chart[chart.length - 1].rating : 0;

  const calendar: number[] = uniqueSolvedSubs
    .map((s) => s.epoch_second)
    .filter((ts): ts is number => Boolean(ts));

  return {
    handle,
    rank: uRes.accepted_count_rank ? `Rank: ${uRes.accepted_count_rank}` : 'N/A',
    maxRating,
    currentRating,
    avatar: '',
    solved: solvedSet.size,
    contestsCount: Array.isArray(historyRes) ? historyRes.length : 0,
    chart,
    calendar,
    recentSubmissions
  };
}

// ─── ALL UPCOMING CONTESTS ────────────────────────────────────────────────────
export async function fetchAllContests(): Promise<ContestItem[]> {
  const CACHE_KEY = CACHE_VERSION + 'calendar_contests_cache';
  const CONTEST_TTL = 1000 * 60 * 15; // 15 minutes
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw) as CachedEntry<ContestItem[]>;
      if (cached && Date.now() - cached.timestamp < CONTEST_TTL) {
        return cached.data;
      }
    }
  } catch {
    /* ignore corrupt cache */
  }

  // Try shared Redis-cached Vercel Serverless endpoint first
  try {
    const serverRes = await fetchWithTimeout('/api/contests', 6000);
    if (serverRes.ok) {
      const payload = (await serverRes.json()) as { contests?: ContestItem[] };
      if (Array.isArray(payload?.contests) && payload.contests.length > 0) {
        try {
          localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({
              timestamp: Date.now(),
              data: payload.contests
            })
          );
        } catch {
          /* storage full */
        }
        return payload.contests;
      }
    }
  } catch {
    /* Fallback to client-side fetch in local Vite dev */
  }

  const contests: ContestItem[] = [];

  // Codeforces
  try {
    const cf = await fetchWithTimeout('https://codeforces.com/api/contest.list?gym=false').then(
      (r) => r.json()
    );
    if (cf.status === 'OK') {
      (cf.result as { id: number; name: string; phase: string; startTimeSeconds: number }[])
        .filter((c) => c.phase === 'BEFORE')
        .forEach((c) => {
          contests.push({
            id: `cf-${c.id}`,
            name: c.name,
            platform: 'Codeforces',
            startTime: c.startTimeSeconds * 1000,
            url: `https://codeforces.com/contests/${c.id}`
          });
        });
    }
  } catch (e) {
    console.error('Codeforces contests error:', e);
  }

  // LeetCode
  try {
    const lcQuery = '{ upcomingContests { title titleSlug startTime duration } }';
    const lc = await fetchWithTimeout('/api/leetcode/graphql', 5000, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: lcQuery })
    }).then((r) => r.json());

    if (lc.data?.upcomingContests) {
      (lc.data.upcomingContests as { title: string; titleSlug: string; startTime: number }[]).forEach(
        (c) => {
          contests.push({
            id: `lc-${c.titleSlug}`,
            name: c.title,
            platform: 'LeetCode',
            startTime: c.startTime * 1000,
            url: `https://leetcode.com/contest/${c.titleSlug}`
          });
        }
      );
    }
  } catch (e) {
    console.error('LeetCode contests error:', e);
  }

  // AtCoder
  try {
    const acHtml = await fetchWithTimeout('/api/atcoder/contests').then((r) => r.text());
    const parser = new DOMParser();
    const doc = parser.parseFromString(acHtml, 'text/html');
    const upcomingTable = doc.querySelector('#contest-table-upcoming tbody');
    if (upcomingTable) {
      upcomingTable.querySelectorAll('tr').forEach((tr) => {
        const timeEl = tr.querySelector('td:nth-child(1) a time');
        const linkEl = tr.querySelector('td:nth-child(2) a');
        if (timeEl && linkEl) {
          const href = linkEl.getAttribute('href') || '';
          contests.push({
            id: `ac-${href}`,
            name: (linkEl.textContent || '').trim(),
            platform: 'AtCoder',
            startTime: new Date(timeEl.textContent || '').getTime(),
            url: `https://atcoder.jp${href}`
          });
        }
      });
    }
  } catch (e) {
    console.error('AtCoder contests error:', e);
  }

  contests.sort((a, b) => a.startTime - b.startTime);

  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        timestamp: Date.now(),
        data: contests
      })
    );
  } catch {
    /* storage full */
  }

  return contests;
}
