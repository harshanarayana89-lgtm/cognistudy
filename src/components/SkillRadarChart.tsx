import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface RadarPoint {
  axis: string;
  score: number;
}

const BAR_COLORS = [
  '#7c89ff', // Mathematics (cogni periwinkle)
  '#10b981', // Science
  '#f59e0b', // Social Science
  '#f43f5e', // English
  '#38bdf8', // AI & IT
  '#a78bfa', // Employability Skills
  '#fbbf24', // Boss Mastery
];

function shortLabel(axis: string): string {
  switch (axis) {
    case 'Mathematics':
      return 'Maths';
    case 'Science':
      return 'Science';
    case 'AI & IT':
      return 'AI/IT';
    case 'Employability Skills':
      return 'Employ';
    case 'Boss Mastery':
      return 'Bosses';
    default:
      return axis;
  }
}

export const SkillRadarChart: React.FC<{ data: RadarPoint[]; mode?: 'radar' | 'bar' }> = ({
  data,
  mode = 'radar',
}) => {
  const formatted = data.map((d) => ({
    ...d,
    shortAxis: shortLabel(d.axis),
  }));

  if (mode === 'bar') {
    return (
      <div className="mt-3 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={formatted} margin={{ top: 10, right: 8, left: -16, bottom: 4 }}>
            <CartesianGrid stroke="#262934" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="shortAxis"
              tick={{ fill: '#d4d4d8', fontSize: 11, fontWeight: 600 }}
              axisLine={{ stroke: '#2e3340' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: '#71717a', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              cursor={{ fill: 'rgba(124, 137, 255, 0.08)' }}
              formatter={(val) => [`${val ?? 0}%`, 'Mastery']}
              labelFormatter={(_, payload) =>
                (payload?.[0]?.payload as { axis?: string } | undefined)?.axis || ''
              }
              contentStyle={{
                backgroundColor: '#13151b',
                borderColor: '#262934',
                borderRadius: '8px',
                color: '#f4f4f5',
                fontSize: '12px',
              }}
            />
            <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={36}>
              {formatted.map((entry, idx) => (
                <Cell key={entry.axis} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="mt-3 h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={formatted} cx="50%" cy="52%" outerRadius="72%">
          <defs>
            <linearGradient id="cogniRadarFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7c89ff" stopOpacity={0.32} />
              <stop offset="100%" stopColor="#7c89ff" stopOpacity={0.18} />
            </linearGradient>
          </defs>
          <PolarGrid gridType="polygon" stroke="#262934" strokeDasharray="3 3" />
          <PolarAngleAxis
            dataKey="shortAxis"
            tick={{ fill: '#d4d4d8', fontSize: 11, fontWeight: 600 }}
          />
          <PolarRadiusAxis
            angle={64}
            domain={[0, 100]}
            tickCount={5}
            axisLine={false}
            tick={{ fill: '#71717a', fontSize: 9 }}
            tickFormatter={(v) => (v === 0 ? '' : `${v}%`)}
          />
          <Tooltip
            formatter={(val) => [`${val ?? 0}%`, 'Mastery']}
            labelFormatter={(_, payload) =>
              (payload?.[0]?.payload as { axis?: string } | undefined)?.axis || ''
            }
            contentStyle={{
              backgroundColor: '#13151b',
              borderColor: '#262934',
              borderRadius: '8px',
              color: '#f4f4f5',
              fontSize: '12px',
            }}
          />
          <Radar
            name="Mastery"
            dataKey="score"
            stroke="#7c89ff"
            strokeWidth={2}
            fill="url(#cogniRadarFill)"
            fillOpacity={1}
            dot={{ r: 3.5, fill: '#7c89ff', stroke: '#13151b', strokeWidth: 1.5 }}
            activeDot={{ r: 5, fill: '#a5b0ff', stroke: '#ffffff', strokeWidth: 1.5 }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};
