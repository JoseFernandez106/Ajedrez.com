import React from 'react';
import type { MoveBadgeType, MoveHistoryEntry } from '../types/chess';

interface EvalGraphProps {
  entries: MoveHistoryEntry[];
  activePly: number;
  onSelectPly: (ply: number) => void;
}

const MARKER_COLOR: Partial<Record<MoveBadgeType, string>> = {
  brilliant: '#06B6D4',
  great: '#3B82F6',
  mistake: '#F97316',
  'missed-win': '#F43F5E',
  blunder: '#EF4444',
};

function clampCpToY(cp: number, mateIn: number | null, height: number): number {
  if (mateIn !== null) {
    return mateIn > 0 ? 4 : height - 4;
  }
  // Logistic mapping into [4 .. height - 4]
  const norm = 2 / (1 + Math.exp(-0.004 * cp)) - 1; // -1 .. 1
  const half = height / 2 - 4;
  return height / 2 - norm * half;
}

export const EvalGraph: React.FC<EvalGraphProps> = ({
  entries,
  activePly,
  onSelectPly,
}) => {
  const width = 400;
  const height = 84;
  const midY = height / 2;

  if (entries.length === 0) {
    return (
      <div className="glass-card rounded-xl px-3 py-2 text-[11px] text-[#64748B]">
        Gráfico de ventaja disponible al cargar o jugar una partida.
      </div>
    );
  }

  const points = [
    { ply: 0, x: 0, y: midY, badge: undefined as MoveBadgeType | undefined },
    ...entries.map((e, idx) => ({
      ply: e.ply,
      x: ((idx + 1) / entries.length) * width,
      y: clampCpToY(e.evalScore, e.mateIn, height),
      badge: e.classification?.type,
    })),
  ];

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${width} ${midY} L 0 ${midY} Z`;

  const activePoint = points.find((p) => p.ply === activePly) ?? points[points.length - 1];

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetPly = Math.round(ratio * entries.length);
    onSelectPly(targetPly);
  };

  return (
    <div className="glass-card rounded-xl p-2">
      <div className="flex items-center justify-between px-1 mb-1">
        <span className="text-[11px] font-semibold text-[#E2E8F0]">
          Gráfico de ventaja
        </span>
        <span className="text-[10px] text-[#94A3B8]">
          Toca cualquier punto para saltar
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        onClick={handleSvgClick}
        className="w-full h-[72px] rounded-lg bg-[#0F1115]/85 border border-[#2A2F3D]/70 cursor-pointer touch-manipulation"
        role="img"
        aria-label="Gráfico de evaluación de la partida"
      >
        {/* Center zero equality line */}
        <line
          x1={0}
          y1={midY}
          x2={width}
          y2={midY}
          stroke="#2A2F3D"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Advantage fill */}
        <path d={areaPath} fill="rgba(226, 232, 240, 0.16)" />

        {/* Eval curve */}
        <path
          d={linePath}
          fill="none"
          stroke="#10B981"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Critical badges dots */}
        {points.map((pt) => {
          const dotColor = pt.badge ? MARKER_COLOR[pt.badge] : undefined;
          if (!dotColor) return null;
          return (
            <circle
              key={`dot-${pt.ply}`}
              cx={pt.x}
              cy={pt.y}
              r={3.2}
              fill={dotColor}
              stroke="#0F1115"
              strokeWidth="1"
            />
          );
        })}

        {/* Active ply cursor */}
        <line
          x1={activePoint.x}
          y1={0}
          x2={activePoint.x}
          y2={height}
          stroke="#D4AF37"
          strokeWidth="1.5"
        />
        <circle
          cx={activePoint.x}
          cy={activePoint.y}
          r={4}
          fill="#D4AF37"
          stroke="#0F1115"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
};
