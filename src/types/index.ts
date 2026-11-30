import type { User as FirebaseUser } from 'firebase/auth';

export type PlatformId = 'codeforces' | 'leetcode' | 'atcoder';

export interface UserHandles {
  codeforces?: string;
  leetcode?: string;
  atcoder?: string;
  [key: string]: string | undefined;
}

export interface DemoUser {
  uid: string;
  displayName: string;
  email: string;
  isDemo: true;
}

export type AppUser = (FirebaseUser & { isDemo?: false }) | DemoUser;

export interface RatingPoint {
  name: string;
  contest: string;
  rating: number;
}

export interface SubmissionItem {
  id: string | number;
  problem: string;
  verdict: string;
  time: string;
  lang: string;
}

export interface PlatformStats {
  handle: string;
  rank: string;
  maxRating: number;
  currentRating: number;
  avatar: string;
  solved: number;
  contestsCount: number;
  chart: RatingPoint[];
  calendar: number[];
  recentSubmissions: SubmissionItem[];
}

export interface ContestItem {
  id: string;
  name: string;
  platform: 'Codeforces' | 'LeetCode' | 'AtCoder' | string;
  startTime: number;
  url: string;
}

export interface HeatmapDay {
  date: Date;
  count: number;
}

export interface HeatmapStats {
  grid: (HeatmapDay | null)[][];
  maxStreak: number;
  activeDays: number;
}
