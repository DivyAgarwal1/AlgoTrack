/**
 * Vercel Serverless Function: GET /api/contests
 *
 * Shared Cache-Aside Contest Aggregator:
 * 1. Checks Upstash Redis (via REST API) for cached upcoming contests (30-min TTL).
 * 2. Falls back to in-memory warm-instance cache if Redis env vars are not configured.
 * 3. On cache miss, fetches Codeforces REST, LeetCode GraphQL, and AtCoder HTML in parallel,
 *    normalizes & sorts them, stores in Redis, and sets CDN Cache-Control headers.
 */

const REDIS_KEY = 'algotrack:upcoming_contests:v1';
const CACHE_TTL_SECONDS = 30 * 60; // 30 minutes

// Warm-instance in-memory fallback when Upstash env vars aren't configured
let memoryCache = { timestamp: 0, data: null };

async function fetchWithTimeout(url, timeoutMs = 6000, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function redisGet(key) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetchWithTimeout(`${url}/get/${encodeURIComponent(key)}`, 2500, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.result ? JSON.parse(json.result) : null;
  } catch {
    return null;
  }
}

async function redisSet(key, value, ttlSeconds) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return false;

  try {
    await fetchWithTimeout(
      `${url}/set/${encodeURIComponent(key)}?EX=${ttlSeconds}`,
      2500,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'text/plain'
        },
        body: JSON.stringify(value)
      }
    );
    return true;
  } catch {
    return false;
  }
}

async function fetchCodeforcesContests() {
  try {
    const res = await fetchWithTimeout('https://codeforces.com/api/contest.list?gym=false');
    const cf = await res.json();
    if (cf.status !== 'OK') return [];
    return cf.result
      .filter((c) => c.phase === 'BEFORE')
      .map((c) => ({
        id: `cf-${c.id}`,
        name: c.name,
        platform: 'Codeforces',
        startTime: c.startTimeSeconds * 1000,
        url: `https://codeforces.com/contests/${c.id}`
      }));
  } catch {
    return [];
  }
}

async function fetchLeetCodeContests() {
  try {
    const res = await fetchWithTimeout('https://leetcode.com/graphql', 6000, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: '{ upcomingContests { title titleSlug startTime duration } }'
      })
    });
    const lc = await res.json();
    return (lc.data?.upcomingContests || []).map((c) => ({
      id: `lc-${c.titleSlug}`,
      name: c.title,
      platform: 'LeetCode',
      startTime: c.startTime * 1000,
      url: `https://leetcode.com/contest/${c.titleSlug}`
    }));
  } catch {
    return [];
  }
}

async function fetchAtCoderContests() {
  try {
    const html = await fetchWithTimeout('https://atcoder.jp/contests/', 6000).then((r) => r.text());
    const tableMatch = html.match(/id="contest-table-upcoming"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/i);
    if (!tableMatch) return [];

    const contests = [];
    const rowRegex = /<tr>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    while ((rowMatch = rowRegex.exec(tableMatch[1])) !== null) {
      const row = rowMatch[1];
      const timeMatch = row.match(/<time[^>]*>([^<]+)<\/time>/i);
      const linkMatch = row.match(/href="(\/contests\/[^"]+)"[^>]*>([^<]+)<\/a>/i);
      if (timeMatch && linkMatch) {
        const startTime = new Date(timeMatch[1].trim()).getTime();
        if (!Number.isNaN(startTime)) {
          contests.push({
            id: `ac-${linkMatch[1]}`,
            name: linkMatch[2].trim(),
            platform: 'AtCoder',
            startTime,
            url: `https://atcoder.jp${linkMatch[1]}`
          });
        }
      }
    }
    return contests;
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 1. Check Redis shared cache first
  const redisCached = await redisGet(REDIS_KEY);
  if (redisCached) {
    res.setHeader('X-Cache', 'HIT-REDIS');
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=300');
    return res.status(200).json({ contests: redisCached, source: 'redis' });
  }

  // 2. Check warm-instance memory cache fallback
  if (memoryCache.data && Date.now() - memoryCache.timestamp < CACHE_TTL_SECONDS * 1000) {
    res.setHeader('X-Cache', 'HIT-MEMORY');
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=300');
    return res.status(200).json({ contests: memoryCache.data, source: 'memory' });
  }

  // 3. Cache miss — fetch all 3 platforms in parallel on the server
  const [cf, lc, ac] = await Promise.all([
    fetchCodeforcesContests(),
    fetchLeetCodeContests(),
    fetchAtCoderContests()
  ]);

  const contests = [...cf, ...lc, ...ac].sort((a, b) => a.startTime - b.startTime);

  // Store in Redis + warm memory cache
  if (contests.length > 0) {
    memoryCache = { timestamp: Date.now(), data: contests };
    await redisSet(REDIS_KEY, contests, CACHE_TTL_SECONDS);
  }

  res.setHeader('X-Cache', 'MISS');
  res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=300');
  return res.status(200).json({ contests, source: 'origin' });
}
