import React from 'react';
import type { PlayerSkills } from '../types/profile';

interface SkillsRadarChartProps {
  skills: PlayerSkills;
  proAccent?: boolean;
}

const AXES: { key: keyof PlayerSkills; label: string }[] = [
  { key: 'apertura', label: 'Apertura' },
  { key: 'tactica', label: 'Táctica' },
  { key: 'posicional', label: 'Posicional' },
  { key: 'finales', label: 'Finales' },
  { key: 'tiempo', label: 'Tiempo' },
];

export const SkillsRadarChart: React.FC<SkillsRadarChartProps> = ({
  skills,
  proAccent = false,
}) => {
  const size = 250;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 82;
  const rings = [25, 50, 75, 100];

  const getPoint = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / AXES.length - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const dataPoints = AXES.map((axis, idx) => getPoint(idx, skills[axis.key]));
  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[260px] h-auto overflow-visible"
        role="img"
        aria-label="Gráfico de radar de habilidades de ajedrez"
      >
        {/* Anillos concéntricos */}
        {rings.map((ring) => {
          const pts = AXES.map((_, idx) => getPoint(idx, ring))
            .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
          );
        })}

        {/* Ejes radiales */}
        {AXES.map((axis, idx) => {
          const edge = getPoint(idx, 100);
          const labelPt = getPoint(idx, 125);
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={edge.x}
                y2={edge.y}
                stroke="rgba(148, 163, 184, 0.2)"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#CBD5E1"
                fontSize="10.5"
                fontWeight="600"
              >
                {axis.label}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 12}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={proAccent ? '#D4AF37' : '#10B981'}
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                {skills[axis.key]}
              </text>
            </g>
          );
        })}

        {/* Área del jugador */}
        <polygon
          points={polygonStr}
          fill={proAccent ? 'rgba(212, 175, 55, 0.24)' : 'rgba(16, 185, 129, 0.24)'}
          stroke={proAccent ? '#D4AF37' : '#10B981'}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Puntos de vértice */}
        {dataPoints.map((pt, idx) => (
          <circle
            key={AXES[idx].key}
            cx={pt.x}
            cy={pt.y}
            r="3.5"
            fill={proAccent ? '#D4AF37' : '#10B981'}
            stroke="#0F1115"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </div>
  );
};
