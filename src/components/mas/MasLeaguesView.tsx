import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Award, Crown, Flame, Medal, Shield, Trophy } from 'lucide-react';
import type { LeagueDivisionId, UserProfile } from '../../types/profile';
import { AnimatedFlag } from '../AnimatedFlag';

export interface LeagueDivisionMeta {
  id: LeagueDivisionId;
  name: string;
  promoteTop: number;
  accentHex: string;
  rewardText: string;
  minPointsHint: number;
}

export const LEAGUE_DIVISIONS: LeagueDivisionMeta[] = [
  {
    id: 'madera',
    name: 'Madera',
    promoteTop: 20,
    accentHex: '#B48356',
    rewardText: '+50 pts Liga · Insignia Madera',
    minPointsHint: 0,
  },
  {
    id: 'bronce',
    name: 'Bronce',
    promoteTop: 15,
    accentHex: '#CD7F32',
    rewardText: '+120 pts Liga · Marco Bronce',
    minPointsHint: 250,
  },
  {
    id: 'plata',
    name: 'Plata',
    promoteTop: 10,
    accentHex: '#94A3B8',
    rewardText: '+250 pts Liga · Marco Plata',
    minPointsHint: 500,
  },
  {
    id: 'oro',
    name: 'Oro',
    promoteTop: 5,
    accentHex: '#D4AF37',
    rewardText: '+450 pts Liga · Marco Dorado',
    minPointsHint: 850,
  },
  {
    id: 'cristal',
    name: 'Cristal',
    promoteTop: 3,
    accentHex: '#38BDF8',
    rewardText: '+750 pts Liga · Emblema Cristal',
    minPointsHint: 1300,
  },
  {
    id: 'elite',
    name: 'Élite',
    promoteTop: 3,
    accentHex: '#10B981',
    rewardText: '+1200 pts Liga · Sello Élite',
    minPointsHint: 1850,
  },
  {
    id: 'campeon',
    name: 'Campeón',
    promoteTop: 1,
    accentHex: '#F97316',
    rewardText: '+2000 pts Liga · Aura Campeón',
    minPointsHint: 2500,
  },
  {
    id: 'leyenda',
    name: 'Leyenda',
    promoteTop: 1,
    accentHex: '#FACC15',
    rewardText: 'Corona Suprema de Temporada',
    minPointsHint: 3400,
  },
];

interface MasLeaguesViewProps {
  profile: UserProfile;
  onPlayForPoints: () => void;
}

export const MasLeaguesView: React.FC<MasLeaguesViewProps> = ({
  profile,
  onPlayForPoints,
}) => {
  const userDivId = profile.league?.divisionId ?? 'madera';
  const userPoints = profile.league?.points ?? 185;
  const [selectedDivId, setSelectedDivId] = useState<LeagueDivisionId>(userDivId);

  const selectedDiv =
    LEAGUE_DIVISIONS.find((d) => d.id === selectedDivId) ?? LEAGUE_DIVISIONS[0];
  const userDiv = LEAGUE_DIVISIONS.find((d) => d.id === userDivId) ?? LEAGUE_DIVISIONS[0];

  const leaderboard = useMemo(() => {
    const basePts = selectedDiv.minPointsHint + 320;
    const rivals = [
      { name: 'Valeria Mendoza', username: 'valeria_tactica', country: 'AR', elo: 1940 },
      { name: 'Sofía Castillo', username: 'sofia_gm_lab', country: 'ES', elo: 2265 },
      { name: 'Mateo Rojas', username: 'mateo_gambito', country: 'MX', elo: 1580 },
      { name: 'Camila Torres', username: 'camila_c4', country: 'CO', elo: 1710 },
      { name: 'Lucas Pereira', username: 'lucas_endgame', country: 'UY', elo: 1620 },
      { name: 'Andrés Vargas', username: 'andres_siciliana', country: 'CL', elo: 1495 },
      { name: 'Elena Morales', username: 'elena_rey', country: 'PE', elo: 1420 },
      { name: 'Diego Navarro', username: 'diego_blitz', country: 'VE', elo: 1380 },
      { name: 'Lucía Ramírez', username: 'lucia_d4', country: 'EC', elo: 1310 },
      { name: 'Sebastián Gil', username: 'sebas_gambito', country: 'CR', elo: 1255 },
      { name: 'Paula Herrera', username: 'paula_tactica', country: 'PA', elo: 1210 },
      { name: 'Tomás Díaz', username: 'tomas_rey', country: 'BO', elo: 1170 },
    ];

    const rows = rivals.map((r, i) => ({
      id: r.username,
      name: r.name,
      username: r.username,
      country: r.country,
      elo: r.elo,
      points: Math.max(40, basePts - i * 24),
      isUser: false,
    }));

    if (selectedDivId === userDivId) {
      rows.push({
        id: profile.uid,
        name: profile.displayName,
        username: profile.username,
        country: profile.country,
        elo: profile.elo,
        points: userPoints,
        isUser: true,
      });
    }

    return rows
      .sort((a, b) => b.points - a.points)
      .map((row, idx) => ({
        ...row,
        rank: idx + 1,
        inPromotionZone: idx + 1 <= selectedDiv.promoteTop,
      }));
  }, [selectedDiv, selectedDivId, userDivId, profile, userPoints]);

  const userRank =
    leaderboard.find((r) => r.isUser)?.rank ?? profile.league?.rank ?? 9;

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Banner Liga Actual del Usuario */}
      <div className="premium-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: `${userDiv.accentHex}22`,
              borderColor: `${userDiv.accentHex}70`,
              color: userDiv.accentHex,
            }}
          >
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#D4AF37]">
              Tu Liga Actual · Temporada Semanal
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              División {userDiv.name}
            </h2>
            <p className="text-xs text-[#94A3B8] font-mono-tabular mt-0.5">
              Posición #{userRank} · {userPoints} pts acumulados · Top {userDiv.promoteTop} ascienden
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onPlayForPoints}
          className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-xs flex items-center justify-center gap-1.5 btn-micro shrink-0"
        >
          <Flame className="w-4 h-4" />
          <span>Sumar puntos jugando</span>
        </button>
      </div>

      {/* Escalera de 8 Divisiones */}
      <div className="premium-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-white">
            Escalera de 8 Ligas Competitivas
          </h3>
          <span className="text-[11px] text-[#94A3B8]">Toca una división para ver su tabla</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {LEAGUE_DIVISIONS.map((div, idx) => {
            const active = selectedDivId === div.id;
            const isCurrent = userDivId === div.id;
            return (
              <button
                key={div.id}
                type="button"
                onClick={() => setSelectedDivId(div.id)}
                className={`rounded-xl p-2.5 border text-left transition-all btn-micro ${
                  active
                    ? 'bg-[#0F1115]/95 border-[#10B981]'
                    : 'bg-[#0F1115]/65 border-[#2A2F3D] hover:border-[#475569]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="text-xs font-bold flex items-center gap-1.5"
                    style={{ color: div.accentHex }}
                  >
                    {idx >= 6 ? <Crown className="w-3.5 h-3.5" /> : idx >= 3 ? <Medal className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                    {idx + 1}. {div.name}
                  </span>
                  {isCurrent && (
                    <span className="text-[9px] font-bold text-[#10B981]">TÚ</span>
                  )}
                </div>
                <p className="font-mono-tabular text-[10px] text-[#CBD5E1] mt-1">
                  Top {div.promoteTop} {div.id === 'leyenda' ? 'campeón' : 'avanzan'}
                </p>
                <p className="text-[10px] text-[#94A3B8] truncate mt-0.5">{div.rewardText}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabla de Clasificación & Recompensa de Ascenso */}
      <div className="premium-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#2A2F3D]/80">
          <div>
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4" style={{ color: selectedDiv.accentHex }} />
              <span>Clasificación · División {selectedDiv.name}</span>
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Recompensa de ascenso: <span className="text-[#D4AF37] font-medium">{selectedDiv.rewardText}</span>
            </p>
          </div>
          <span className="text-[11px] font-mono-tabular text-[#10B981] flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            Zona de ascenso: Top {selectedDiv.promoteTop}
          </span>
        </div>

        <div className="space-y-1.5">
          {leaderboard.map((row) => (
            <div
              key={row.id}
              className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs ${
                row.isUser
                  ? 'bg-[#10B981]/15 border-[#10B981]/70'
                  : row.inPromotionZone
                    ? 'bg-[#0F1115]/80 border-[#D4AF37]/35'
                    : 'bg-[#0F1115]/50 border-[#2A2F3D]/70'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`font-mono-tabular w-6 text-center font-bold ${
                    row.inPromotionZone ? 'text-[#D4AF37]' : 'text-[#94A3B8]'
                  }`}
                >
                  #{row.rank}
                </span>
                <AnimatedFlag code={row.country} size="sm" />
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {row.name} {row.isUser ? '(Tú)' : ''}
                  </p>
                  <p className="text-[10px] font-mono-tabular text-[#94A3B8]">
                    @{row.username} · Elo {row.elo}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="font-mono-tabular font-bold text-[#10B981]">{row.points} pts</p>
                <p className="text-[10px] text-[#94A3B8]">
                  {row.inPromotionZone ? 'En ascenso' : 'Permanencia'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
