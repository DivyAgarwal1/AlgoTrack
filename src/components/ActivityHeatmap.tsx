import React, { useMemo } from 'react';
import { computeHeatmapStats } from '../lib/heatmap';

interface ActivityHeatmapProps {
  data?: number[];
}

export default function ActivityHeatmap({ data = [] }: ActivityHeatmapProps) {
  const { grid, maxStreak, activeDays } = useMemo(() => computeHeatmapStats(data), [data]);

  const getColor = (count: number): string => {
    if (count === 0) return 'var(--bg-main)';
    if (count === 1) return '#9be9a8';
    if (count <= 3) return '#40c463';
    if (count <= 6) return '#30a14e';
    return '#216e39';
  };

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  return (
    <div className="glass animation-fade-in" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '600', margin: 0, color: 'var(--text-muted)' }}>
          <strong style={{ color: 'var(--text-main)', fontSize: '1.25rem' }}>{data.length}</strong> submissions in the past one year
        </h3>
        <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', display: 'flex', gap: '1.5rem' }}>
          <span>Total active days: <strong style={{ color: 'var(--text-main)' }}>{activeDays}</strong></span>
          <span>Max streak: <strong style={{ color: 'var(--text-main)' }}>{maxStreak}</strong></span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '0.5rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '10px', color: 'var(--text-muted)', paddingTop: '16px', paddingRight: '8px' }}>
          <div style={{ height: '12px' }}>Sun</div>
          <div style={{ height: '12px' }}></div>
          <div style={{ height: '12px' }}>Tue</div>
          <div style={{ height: '12px' }}></div>
          <div style={{ height: '12px' }}>Thu</div>
          <div style={{ height: '12px' }}></div>
          <div style={{ height: '12px' }}>Sat</div>
        </div>

        {grid.map((week, i) => {
          const firstDayInWeek = week.find((d) => d !== null);
          const isFirstWeekOfMonth = Boolean(
            firstDayInWeek && firstDayInWeek.date.getDate() <= 7 && i % 4 === 0
          );

          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ height: '12px', fontSize: '10px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                {isFirstWeekOfMonth && firstDayInWeek ? months[firstDayInWeek.date.getMonth()] : ''}
              </div>
              {week.map((day, j) => (
                <div
                  key={j}
                  title={day ? `${day.count} submissions on ${day.date.toLocaleDateString()}` : ''}
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '3px',
                    background: day ? getColor(day.count) : 'transparent',
                    border: day && day.count === 0 ? '1px solid var(--border-color)' : '1px solid rgba(27,31,35,0.06)'
                  }}
                />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
