import type { Color } from 'chess.js';
import type { MistakePuzzleItem } from '../types/profile';

export interface EndgameDrill {
  id: string;
  title: string;
  difficulty: 'Esencial' | 'Intermedio' | 'Avanzado';
  goal: 'win' | 'draw';
  goalText: string;
  fen: string;
  studentColor: Color;
  summary: string;
  hints: string[];
}

export const ENDGAME_DRILLS: EndgameDrill[] = [
  {
    id: 'endgame-kqk',
    title: 'Rey y Dama vs. Rey',
    difficulty: 'Esencial',
    goal: 'win',
    goalText: 'Da jaque mate en menos de 15 jugadas sin ahogar al rey rival.',
    fen: '8/8/8/4k3/8/8/3Q2K1/8 w - - 0 1',
    studentColor: 'w',
    summary:
      'Reduce el espacio del rey contrario con la dama a salto de caballo y acerca tu rey para rematar en el borde.',
    hints: [
      'Coloca la dama a distancia de salto de caballo del rey negro para encerrarlo.',
      'No uses al rey hasta que el rey enemigo quede restringido a una banda.',
      'Deja siempre al menos dos casillas libres al rey enemigo hasta el jaque mate para evitar el ahogado.',
    ],
  },
  {
    id: 'endgame-krk',
    title: 'Rey y Torre vs. Rey',
    difficulty: 'Esencial',
    goal: 'win',
    goalText: 'Corta al rey enemigo por filas o columnas y logra jaque mate.',
    fen: '8/8/8/4k3/8/8/4K3/R7 w - - 0 1',
    studentColor: 'w',
    summary:
      'Técnica fundamental de la caja: usa la torre como muro y tu rey para ganar la oposición.',
    hints: [
      'Empieza cortando al rey negro con Ta5+ o Ta4 para impedir que baje.',
      'Cuando ambos reyes queden frente a frente (oposición), da jaque lateral con la torre.',
      'Si pierdes la oposición, haz una jugada de espera con la torre en la misma fila.',
    ],
  },
  {
    id: 'endgame-opposition',
    title: 'Oposición de Peones y Casillas Clave',
    difficulty: 'Esencial',
    goal: 'win',
    goalText: 'Corona tu peón ganando la oposición frente al rey negro.',
    fen: '8/8/4k3/8/4K3/4P3/8/8 w - - 0 1',
    studentColor: 'w',
    summary:
      'El rey debe avanzar siempre por delante del peón para conquistar las casillas clave de la 6ª fila.',
    hints: [
      'No empujes el peón antes de tiempo; avanza con tu rey hacia d5 o f5.',
      'Si tu rey logra situarse en la sexta fila delante del peón, la coronación es inevitable.',
      'Controla la oposición vertical cuando el rival se coloque exactamente delante de ti.',
    ],
  },
  {
    id: 'endgame-lucena',
    title: 'Puente de Lucena',
    difficulty: 'Avanzado',
    goal: 'win',
    goalText: 'Libera a tu rey de e8 y construye el puente con la torre para coronar.',
    fen: '4K3/4P1k1/8/8/8/8/r7/3R4 w - - 0 1',
    studentColor: 'w',
    summary:
      'La posición ganadora más famosa de los finales de torres: corta al rey rival y cubre los jaques con el puente en la 4ª fila.',
    hints: [
      'Primero aleja al rey negro cortándolo por la columna f con Td1-f1 o Td8/Rf1.',
      'Saca tu rey de e8 hacia d7-e6 y luego d6 cuando lleguen los jaques verticales.',
      'Coloca tu torre en la cuarta fila (Td4 / Te4) para bloquear el último jaque negro.',
    ],
  },
  {
    id: 'endgame-philidor',
    title: 'Defensa Philidor',
    difficulty: 'Intermedio',
    goal: 'draw',
    goalText: 'Defiende con Negras logrando tablas teóricas mediante la 6ª fila.',
    fen: '4k3/8/2r1K3/4P3/8/8/8/5R2 b - - 0 1',
    studentColor: 'b',
    summary:
      'Mantén la torre en la sexta fila para frenar al rey blanco; en cuanto avance el peón a e6, baja a dar jaques por detrás.',
    hints: [
      'Mantén tu torre activa en la 6ª fila (ej. Tc6 / Ta6) evitando que el rey blanco entre en f6 o d6.',
      'Solo cuando las blancas avancen el peón a e6, baja inmediatamente tu torre a la 1ª fila (Tc1!).',
      'Desde la retaguardia da jaques continuos al rey blanco: no tendrá refugio.',
    ],
  },
];

// Puzzles base de referencia en caso de que el usuario aún no haya analizado partidas propias
export const STARTER_MISTAKE_PUZZLES: MistakePuzzleItem[] = [
  {
    id: 'starter-fork',
    sourceGameTitle: 'Patrón clásico · Horquilla real',
    fenBefore: 'r2qk2r/ppp2ppp/2n1bn2/3pp3/4P3/2NP1N2/PPP1BPPP/R1BQK2R w KQkq - 0 7',
    playedSan: 'O-O',
    bestMoveUci: 'e4d5',
    badgeType: 'mistake',
    moveNumber: 7,
    color: 'w',
    hintText:
      'Abrir el centro con exd5 gana iniciativa inmediata sobre las piezas negras mal coordinadas.',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'starter-mate-backrank',
    sourceGameTitle: 'Patrón clásico · Debilidad de última fila',
    fenBefore: '6k1/5ppp/8/8/8/8/5PPP/2R3K1 w - - 0 1',
    playedSan: 'Kf1',
    bestMoveUci: 'c1c8',
    badgeType: 'missed-win',
    moveNumber: 28,
    color: 'w',
    hintText: 'El rey negro no tiene casilla de escape en la octava fila.',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'starter-knight-fork',
    sourceGameTitle: 'Patrón clásico · Ataque doble',
    fenBefore: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    playedSan: 'd3',
    bestMoveUci: 'f3g5',
    badgeType: 'mistake',
    moveNumber: 4,
    color: 'w',
    hintText: 'El ataque directo sobre el punto f7 con Cg5 presiona inmediatamente.',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];
