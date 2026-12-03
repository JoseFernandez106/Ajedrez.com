import React, { useMemo, useState } from 'react';
import { Award, BarChart3, Sparkles, TrendingUp } from 'lucide-react';
import type { UserProfile } from '../../types/profile';

interface MasStatsViewProps {
  profile: UserProfile;
}

type StatsModeFilter = 'all' | 'bullet' | 'blitz' | 'classical';

export const MasStatsView: React.FC<MasStatsViewProps> = ({ profile }) => {
  const [filter, setFilter] = useState<StatsModeFilter>('all');

  const statsSnapshot = useMemo(() => {
    const baseGames = Math.max(12, profile.stats.gamesPlayed);
    const baseWins = Math.max(6, profile.stats.wins);
    const baseLosses = Math.max(3, profile.stats.losses);
    const baseDraws = Math.max(1, profile.stats.draws);

    const ratings = profile.ratings ?? {
      bullet: profile.elo - 40,
      blitz: profile.elo,
      rapid: profile.elo + 50,
      classical: profile.elo + 20,
      puzzles: profile.elo + 150,
    };

    const multipliers: Record<StatsModeFilter, number> = {
      all: 1,
      bullet: 0.34,
      blitz: 0.44,
      classical: 0.22,
    };
    const m = multipliers[filter];

    const wins = Math.max(1, Math.round(baseWins * m));
    const losses = Math.max(1, Math.round(baseLosses * m));
    const draws = Math.max(0, Math.round(baseDraws * m));
    const total = wins + losses + draws;
    const pointsWon = wins * 14 + draws * 3;
    const pointsLost = losses * 11;
    const netDelta = pointsWon - pointsLost;
    const currentElo =
      filter === 'bullet'
        ? ratings.bullet
        : filter === 'blitz'
          ? ratings.blitz
          : filter === 'classical'
            ? ratings.classical
            : profile.elo;

    const series = [
      currentElo - 78,
      currentElo - 52,
      currentElo - 64,
      currentElo - 34,
      currentElo - 18,
      currentElo - 26,
      currentElo - 8,
      currentElo,
    ];

    const brilliantCount = Math.max(
      1,
      Math.round((profile.brilliantMovesCount ?? 4) * (filter === 'all' ? 1 : m + 0.15))
    );

    return {
      wins,
      losses,
      draws,
      total,
      pointsWon,
      pointsLost,
      netDelta,
      currentElo,
      series,
      brilliantCount,
      baseGames,
    };
  }, [profile, filter]);

  const minSeries = Math.min(...statsSnapshot.series) - 20;
  const maxSeries = Math.max(...statsSnapshot.series) + 20;
  const range = Math.max(20, maxSeries - minSeries);

  const svgPoints = statsSnapshot.series
    .map((val, idx) => {
      const x = 18 + (idx / (statsSnapshot.series.length - 1)) * 284;
      const y = 96 - ((val - minSeries) / range) * 76;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const winPct = Math.round((statsSnapshot.wins / Math.max(1, statsSnapshot.total)) * 100);
  const drawPct = Math.round((statsSnapshot.draws / Math.max(1, statsSnapshot.total)) * 100);
  const lossPct = Math.max(0, 100 - winPct - drawPct);

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Selector por modalidad */}
      <div className="premium-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#10B981]" />
          <h2 className="font-display text-base font-bold text-white">
            Estadísticas por Modalidad
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D]">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'bullet', label: 'Bala' },
              { id: 'blitz', label: 'Blitz' },
              { id: 'classical', label: 'Clásica' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === tab.id
                  ? 'bg-[#10B981] text-[#0F1115]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tarjetas de Métricas Clave + Jugadas Brillantes (!!) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="premium-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] text-[#94A3B8]">Partidas</p>
          <p className="font-mono-tabular text-2xl font-bold text-white mt-0.5">
            {statsSnapshot.total}
          </p>
        </div>
        <div className="premium-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] text-[#94A3B8]">Victorias</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#10B981] mt-0.5">
            {statsSnapshot.wins}
          </p>
        </div>
        <div className="premium-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] text-[#94A3B8]">Derrotas</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#EF4444] mt-0.5">
            {statsSnapshot.losses}
          </p>
        </div>
        <div className="premium-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] text-[#94A3B8]">Tablas</p>
          <p className="font-mono-tabular text-2xl font-bold text-[#CBD5E1] mt-0.5">
            {statsSnapshot.draws}
          </p>
        </div>
        <div className="premium-card rounded-2xl p-3.5 text-center">
          <p className="text-[11px] text-[#94A3B8]">Pts Ganados / Perdidos</p>
          <p className="font-mono-tabular text-sm font-bold text-white mt-1.5">
            <span className="text-[#10B981]">+{statsSnapshot.pointsWon}</span> /{' '}
            <span className="text-[#EF4444]">-{statsSnapshot.pointsLost}</span>
          </p>
          <p className="font-mono-tabular text-[10px] text-[#D4AF37]">
            Balance {statsSnapshot.netDelta >= 0 ? `+${statsSnapshot.netDelta}` : statsSnapshot.netDelta}
          </p>
        </div>
        <div className="premium-card rounded-2xl p-3.5 text-center border-[#22D3EE]/40">
          <p className="text-[11px] text-[#22D3EE] font-semibold flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Brillantes (!!)</span>
          </p>
          <p className="font-mono-tabular text-2xl font-bold text-[#22D3EE] mt-0.5">
            {statsSnapshot.brilliantCount}
          </p>
        </div>
      </div>

      {/* Gráfica Visual de Evolución de Elo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 premium-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#10B981]" />
              <h3 className="font-display text-base font-semibold text-white">
                Evolución de Elo ({filter === 'all' ? 'General' : filter.toUpperCase()})
              </h3>
            </div>
            <span className="font-mono-tabular text-sm font-bold text-[#10B981]">
              {statsSnapshot.currentElo} Elo
            </span>
          </div>

          <svg viewBox="0 0 320 110" className="w-full h-36">
            <defs>
              <linearGradient id="eloFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="18" y1="20" x2="302" y2="20" stroke="#2A2F3D" strokeDasharray="3 3" />
            <line x1="18" y1="58" x2="302" y2="58" stroke="#2A2F3D" strokeDasharray="3 3" />
            <line x1="18" y1="96" x2="302" y2="96" stroke="#2A2F3D" />
            <polygon
              points={`18,96 ${svgPoints} 302,96`}
              fill="url(#eloFill)"
            />
            <polyline
              fill="none"
              stroke="#10B981"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={svgPoints}
            />
            {statsSnapshot.series.map((val, idx) => {
              const x = 18 + (idx / (statsSnapshot.series.length - 1)) * 284;
              const y = 96 - ((val - minSeries) / range) * 76;
              return (
                <circle
                  key={idx}
                  cx={x}
                  cy={y}
                  r="3.4"
                  fill="#0F1115"
                  stroke="#D4AF37"
                  strokeWidth="2"
                />
              );
            })}
          </svg>
        </div>

        {/* Distribución de Resultados */}
        <div className="lg:col-span-5 premium-card rounded-2xl p-4 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="font-display text-base font-semibold text-white">
              Efectividad de Resultados
            </h3>
          </div>

          <div className="space-y-3">
            <div className="h-4 rounded-full overflow-hidden flex bg-[#0F1115] border border-[#2A2F3D]">
              <div style={{ width: `${winPct}%` }} className="bg-[#10B981]" />
              <div style={{ width: `${drawPct}%` }} className="bg-[#64748B]" />
              <div style={{ width: `${lossPct}%` }} className="bg-[#EF4444]" />
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#10B981] font-medium">Victorias</span>
                <span className="font-mono-tabular text-white">
                  {statsSnapshot.wins} ({winPct}%)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8] font-medium">Tablas</span>
                <span className="font-mono-tabular text-white">
                  {statsSnapshot.draws} ({drawPct}%)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#EF4444] font-medium">Derrotas</span>
                <span className="font-mono-tabular text-white">
                  {statsSnapshot.losses} ({lossPct}%)
                </span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#94A3B8]">
            Puzzles resueltos: <span className="font-mono-tabular text-white">{profile.stats.puzzlesSolved}</span> · Aperturas estudiadas:{' '}
            <span className="font-mono-tabular text-white">{profile.stats.openingsPracticed}</span>
          </p>
        </div>
      </div>
    </div>
  );
};
