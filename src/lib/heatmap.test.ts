import { describe, it, expect } from 'vitest';
import { computeHeatmapStats } from './heatmap';

describe('computeHeatmapStats', () => {
  it('returns zero active days and streak for empty input with 365 grid days', () => {
    const ref = new Date('2026-11-30T12:00:00Z');
    const result = computeHeatmapStats([], ref);
    const totalDays = result.grid.flat().filter(Boolean).length;

    expect(result.activeDays).toBe(0);
    expect(result.maxStreak).toBe(0);
    expect(totalDays).toBe(365);
  });

  it('computes longest consecutive streak across gaps accurately', () => {
    const base = new Date('2026-11-10T10:00:00Z').getTime() / 1000;
    const day = 24 * 60 * 60;
    // 4 consecutive days (0, 1, 2, 3), then gap, then 2 consecutive days (6, 7)
    const timestamps = [
      base,
      base + 1 * day,
      base + 2 * day,
      base + 3 * day,
      base + 6 * day,
      base + 7 * day
    ];

    const result = computeHeatmapStats(timestamps, new Date('2026-11-30T12:00:00Z'));
    expect(result.activeDays).toBe(6);
    expect(result.maxStreak).toBe(4);
  });

  it('groups multiple submissions on the same day into a single active day', () => {
    const morning = new Date('2026-11-29T08:00:00').getTime() / 1000;
    const evening = new Date('2026-11-29T20:00:00').getTime() / 1000;
    const result = computeHeatmapStats([morning, evening], new Date('2026-11-30T12:00:00'));

    expect(result.activeDays).toBe(1);
    expect(result.maxStreak).toBe(1);
    const matched = result.grid
      .flat()
      .find((d) => d && d.date.getDate() === 29 && d.date.getMonth() === 10);
    expect(matched?.count).toBe(2);
  });
});
