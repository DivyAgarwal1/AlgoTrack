import type { HeatmapDay, HeatmapStats } from '../types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Pure helper: converts Unix second timestamps into a 365-day weekly grid,
 * total active days, and longest consecutive-day streak.
 */
export function computeHeatmapStats(
  timestamps: number[],
  referenceDate: Date = new Date()
): HeatmapStats {
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const counts: Record<number, number> = {};
  timestamps.forEach((ts) => {
    const d = new Date(ts * 1000);
    d.setHours(0, 0, 0, 0);
    const key = d.getTime();
    counts[key] = (counts[key] || 0) + 1;
  });

  let maxStreak = 0;
  let currentStreak = 0;
  let activeDays = 0;

  const sortedKeys = Object.keys(counts)
    .map(Number)
    .sort((a, b) => a - b);

  let lastDate: number | null = null;
  sortedKeys.forEach((ts) => {
    activeDays++;
    if (lastDate === null) {
      currentStreak = 1;
    } else {
      const diffDays = Math.round((ts - lastDate) / MS_PER_DAY);
      currentStreak = diffDays === 1 ? currentStreak + 1 : 1;
    }
    if (currentStreak > maxStreak) maxStreak = currentStreak;
    lastDate = ts;
  });

  const days: HeatmapDay[] = [];
  for (let i = 364; i >= 0; i--) {
    const d = new Date(today.getTime() - i * MS_PER_DAY);
    const key = d.getTime();
    days.push({
      date: d,
      count: counts[key] || 0
    });
  }

  const grid: (HeatmapDay | null)[][] = [];
  let currentWeek: (HeatmapDay | null)[] = [];

  const firstDay = days[0].date.getDay();
  for (let i = 0; i < firstDay; i++) {
    currentWeek.push(null);
  }

  days.forEach((day) => {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      grid.push(currentWeek);
      currentWeek = [];
    }
  });

  if (currentWeek.length > 0) {
    grid.push(currentWeek);
  }

  return { grid, maxStreak, activeDays };
}
