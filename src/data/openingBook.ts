import { Chess } from 'chess.js';
import type { OpeningRepertoireId } from '../types/chess';

/**
 * Clean normalized FEN key (first 4 fields: pieces, turn, castling, ep)
 */
export function normalizeFenKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

export interface BookCandidate {
  uci: string;
  name: string;
}

type BookScope = OpeningRepertoireId | 'default' | `champ:${string}`;

/**
 * Maps normalized FEN -> scope (champion-specific, repertoire, or default) -> candidate UCI moves
 */
const REPERTOIRE_BOOK: Record<string, Partial<Record<BookScope, BookCandidate[]>>> = {};

function addBookEntry(fenKey: string, scope: BookScope, uci: string, name: string) {
  if (!REPERTOIRE_BOOK[fenKey]) REPERTOIRE_BOOK[fenKey] = {};
  if (!REPERTOIRE_BOOK[fenKey][scope]) REPERTOIRE_BOOK[fenKey][scope] = [];
  const existing = REPERTOIRE_BOOK[fenKey][scope]!;
  if (!existing.some((item) => item.uci === uci)) {
    existing.push({ uci, name });
  }
}

/**
 * Helper to build positions cleanly from SAN sequences (8-12+ full moves deep).
 */
function registerLine(scopes: BookScope[], name: string, moves: string[]) {
  const c = new Chess();
  for (const san of moves) {
    const key = normalizeFenKey(c.fen());
    const mv = c.move(san);
    if (!mv) break;
    const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
    for (const s of scopes) {
      addBookEntry(key, s, uci, name);
    }
    addBookEntry(key, 'default', uci, name);
  }
}

// ============================================================================
// 1. APERTURAS ABIERTAS Y ROMÁNTICAS (Morphy, Anderssen, Alekhine, Spassky)
// ============================================================================
registerLine(
  ['open-romantic', 'champ:morphy', 'champ:anderssen'],
  'Gambito de Rey Aceptado',
  ['e4', 'e5', 'f4', 'exf4', 'Nf3', 'g5', 'Bc4', 'Bg7', 'O-O', 'd6', 'd4', 'h6', 'c3', 'Nc6', 'Qb3', 'Qe7', 'Nbd2', 'Nf6']
);
registerLine(
  ['open-romantic', 'champ:morphy'],
  'Gambito Evans',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'dxc3', 'Qb3', 'Qf6', 'e5', 'Qg6', 'Nxc3', 'Nge7']
);
registerLine(
  ['open-romantic', 'champ:morphy', 'champ:alekhine', 'champ:spassky'],
  'Apertura Italiana · Ataque Fried Liver',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O', 'Nxe4', 'Re1', 'd5', 'Bxd5', 'Qxd5', 'Nc3', 'Qa5', 'Nxe4', 'Be6', 'Bd2', 'Qd5']
);
registerLine(
  ['open-romantic', 'champ:spassky'],
  'Apertura Escocesa',
  ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5', 'Be3', 'Qf6', 'c3', 'Nge7', 'Bc4', 'Ne5', 'Be2', 'Qg6', 'O-O', 'd6']
);
registerLine(
  ['open-romantic', 'champ:alekhine'],
  'Defensa Alekhine · Cuatro Peones',
  ['e4', 'Nf6', 'e5', 'Nd5', 'd4', 'd6', 'c4', 'Nb6', 'f4', 'dxe5', 'fxe5', 'Nc6', 'Be3', 'Bf5', 'Nc3', 'e6', 'Nf3', 'Be7', 'Be2', 'O-O']
);

// ============================================================================
// 2. SICILIANAS AGUDAS Y TÁCTICAS (Fischer, Tal, Kasparov, Polgár, David, Sindarov)
// ============================================================================
registerLine(
  ['sicilian-sharp', 'champ:fischer', 'champ:kasparov'],
  'Siciliana Najdorf · 6.Bg5',
  ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Bg5', 'e6', 'f4', 'Be7', 'Qf3', 'Qc7', 'O-O-O', 'Nbd7', 'g4', 'b5', 'Bxf6', 'Nxf6']
);
registerLine(
  ['sicilian-sharp', 'champ:fischer'],
  'Siciliana Najdorf · 6.Bc4 (Estilo Fischer)',
  ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Bc4', 'e6', 'Bb3', 'b5', 'O-O', 'Be7', 'Qf3', 'Qc7', 'Qg3', 'O-O', 'Bh6', 'Ne8']
);
registerLine(
  ['sicilian-sharp', 'champ:kasparov', 'champ:polgar', 'champ:david'],
  'Siciliana Ataque Inglés',
  ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5', 'Nb3', 'Be6', 'f3', 'Be7', 'Qd2', 'O-O', 'O-O-O', 'Nbd7', 'g4', 'b5']
);
registerLine(
  ['sicilian-sharp', 'champ:tal', 'champ:sindarov', 'champ:david'],
  'Siciliana Dragón · Ataque Yugoslavo',
  ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be3', 'Bg7', 'f3', 'O-O', 'Qd2', 'Nc6', 'Bc4', 'Bd7', 'O-O-O', 'Rc8', 'Bb3', 'Ne5']
);
registerLine(
  ['sicilian-sharp', 'champ:fischer', 'champ:kasparov'],
  'Defensa India de Rey · Variante Clásica',
  ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5', 'O-O', 'Nc6', 'd5', 'Ne7', 'Ne1', 'Nd7', 'Be3', 'f5', 'f3', 'f4']
);
registerLine(
  ['sicilian-sharp', 'champ:fischer', 'champ:tal'],
  'Apertura Española · Variante del Cambio / Chigorin',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O', 'h3', 'Na5', 'Bc2', 'c5', 'd4', 'Qc7']
);

// ============================================================================
// 3. CLÁSICA E4 (Steinitz, Lasker, Smyslov, Anand)
// ============================================================================
registerLine(
  ['classical-e4', 'champ:steinitz', 'champ:lasker', 'champ:smyslov', 'champ:anand'],
  'Apertura Española · Ruy López Cerrada',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O', 'h3', 'Nb8', 'd4', 'Nbd7', 'Nbd2', 'Bb7']
);
registerLine(
  ['classical-e4', 'champ:anand'],
  'Apertura Española · Ataque Marshall',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'O-O', 'c3', 'd5', 'exd5', 'Nxd5', 'Nxe5', 'Nxe5', 'Rxe5', 'c6']
);
registerLine(
  ['classical-e4', 'champ:steinitz', 'champ:lasker'],
  'Giuoco Piano · Italiana Posicional',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Nbd2', 'a6', 'Bb3', 'Ba7', 'h3', 'h6', 'Re1', 'Re8']
);
registerLine(
  ['classical-e4', 'champ:anand', 'champ:smyslov'],
  'Defensa Petroff Clásica',
  ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4', 'd5', 'Bd3', 'Nc6', 'O-O', 'Be7', 'c4', 'Nb4', 'Be2', 'O-O', 'Nc3', 'Bf5']
);

// ============================================================================
// 4. POSICIONAL D4 (Capablanca, Euwe, Botvinnik, Karpov)
// ============================================================================
registerLine(
  ['positional-d4', 'champ:capablanca', 'champ:karpov'],
  'Gambito de Dama Declinado · Ortodoxa',
  ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7', 'Rc1', 'c6', 'Bd3', 'dxc4', 'Bxc4', 'Nd5', 'Bxe7', 'Qxe7']
);
registerLine(
  ['positional-d4', 'champ:botvinnik', 'champ:euwe'],
  'Defensa Nimzoindia · Variante Rubinstein',
  ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5', 'Nf3', 'c5', 'O-O', 'dxc4', 'Bxc4', 'cxd4', 'exd4', 'b6', 'Bg5', 'Bb7']
);
registerLine(
  ['positional-d4', 'champ:karpov', 'champ:capablanca'],
  'Defensa Caro-Kann · Clásica',
  ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'h4', 'h6', 'Nf3', 'Nd7', 'h5', 'Bh7', 'Bd3', 'Bxd3', 'Qxd3', 'e6']
);
registerLine(
  ['positional-d4', 'champ:botvinnik'],
  'Defensa Eslava · Principal',
  ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4', 'O-O', 'O-O', 'Qe2', 'Bg6', 'Ne5', 'Nbd7']
);

// ============================================================================
// 5. HIPERMODERNA Y SÓLIDA (Petrosian, Kramnik, Korchnoi)
// ============================================================================
registerLine(
  ['hypermodern-solid', 'champ:kramnik'],
  'Apertura Española · Defensa Berlín',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'd4', 'Nd6', 'Bxc6', 'dxc6', 'dxe5', 'Nf5', 'Qxd8+', 'Kxd8', 'Nc3', 'Ke8', 'h3', 'Be7']
);
registerLine(
  ['hypermodern-solid', 'champ:kramnik', 'champ:petrosian'],
  'Apertura Catalana Cerrada',
  ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O', 'dxc4', 'Qc2', 'a6', 'a4', 'Bd7', 'Qxc4', 'Bc6', 'Bg5', 'Bd5']
);
registerLine(
  ['hypermodern-solid', 'champ:korchnoi', 'champ:petrosian'],
  'Defensa Francesa · Winawer / Clásica',
  ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4', 'e5', 'c5', 'a3', 'Bxc3+', 'bxc3', 'Ne7', 'Qg4', 'Qc7', 'Qxg7', 'Rg8', 'Qxh7', 'cxd4', 'Ne2', 'Nbc6']
);
registerLine(
  ['hypermodern-solid', 'champ:petrosian'],
  'Defensa India de Dama',
  ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6', 'g3', 'Bb7', 'Bg2', 'Be7', 'O-O', 'O-O', 'Nc3', 'Ne4', 'Qc2', 'Nxc3', 'Qxc3', 'c5', 'Rd1', 'd6']
);

// ============================================================================
// 6. UNIVERSAL MODERNO (Carlsen, Ding, Gukesh)
// ============================================================================
registerLine(
  ['universal-modern', 'champ:carlsen', 'champ:ding'],
  'Apertura Catalana Abierta',
  ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'dxc4', 'Nf3', 'Be7', 'O-O', 'O-O', 'Qc2', 'a6', 'Qxc4', 'b5', 'Qc2', 'Bb7', 'Bd2', 'Be4']
);
registerLine(
  ['universal-modern', 'champ:carlsen', 'champ:gukesh'],
  'Apertura Italiana · Giuoco Pianissimo',
  ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'a6', 'O-O', 'd6', 'Re1', 'Ba7', 'Bb3', 'O-O', 'h3', 'h6', 'Nbd2', 'Re8']
);
registerLine(
  ['universal-modern', 'champ:carlsen'],
  'Siciliana Rossolimo (Estilo Carlsen)',
  ['e4', 'c5', 'Nf3', 'Nc6', 'Bb5', 'g6', 'O-O', 'Bg7', 'c3', 'Nf6', 'Re1', 'O-O', 'd4', 'cxd4', 'cxd4', 'd5', 'e5', 'Ne4', 'Nc3', 'Nxc3']
);
registerLine(
  ['universal-modern', 'champ:ding', 'champ:gukesh'],
  'Apertura Inglesa · Cuatro Caballos',
  ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'd5', 'cxd5', 'Nxd5', 'Bg2', 'Nb6', 'O-O', 'Be7', 'a3', 'O-O', 'b4', 'Be6']
);

// ============================================================================
// 7. LÍNEAS UNIVERSALES CONTRA DESVIACIONES COMUNES (Escandinava, Pirc, Londres, Reti)
// ============================================================================
registerLine(
  ['classical-e4', 'sicilian-sharp', 'universal-modern', 'open-romantic'],
  'Defensa Escandinava · Principal',
  ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'Bf5', 'Bc4', 'e6', 'Bd2', 'c6', 'Qe2', 'Bb4', 'O-O-O', 'Nbd7']
);
registerLine(
  ['classical-e4', 'sicilian-sharp', 'universal-modern'],
  'Defensa Pirc / Moderna',
  ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'Nf3', 'Bg7', 'Be2', 'O-O', 'O-O', 'Bg4', 'Be3', 'Nc6', 'Qd2', 'e5', 'd5', 'Ne7']
);
registerLine(
  ['positional-d4', 'universal-modern', 'hypermodern-solid'],
  'Sistema Londres (Respuesta Sólida)',
  ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6', 'Ngf3', 'Bd6', 'Bg3', 'O-O', 'Bd3', 'b6', 'Qe2', 'Bb7']
);
registerLine(
  ['universal-modern', 'positional-d4', 'hypermodern-solid'],
  'Apertura Reti / Zukertort',
  ['Nf3', 'd5', 'd4', 'Nf6', 'c4', 'e6', 'g3', 'Be7', 'Bg2', 'O-O', 'O-O', 'dxc4', 'Qc2', 'a6', 'a4', 'Bd7', 'Qxc4', 'Bc6']
);

export function getBookMoveForRepertoire(
  fen: string,
  repertoire: OpeningRepertoireId
): BookCandidate | null {
  return getBookMoveForChampion(fen, repertoire);
}

export function getBookMoveForChampion(
  fen: string,
  repertoire: OpeningRepertoireId,
  championId?: string,
  plyCount = 0
): BookCandidate | null {
  // Mandatory theoretical book during first 12 full moves (24 plies)
  if (plyCount >= 24) return null;

  const key = normalizeFenKey(fen);
  const entry = REPERTOIRE_BOOK[key];
  if (!entry) return null;

  const champScope: BookScope | undefined = championId ? `champ:${championId}` : undefined;
  const list =
    (champScope ? entry[champScope] : undefined) ??
    entry[repertoire] ??
    entry.default;
  if (!list || list.length === 0) return null;

  const chess = new Chess(fen);
  const legalUcis = new Set(
    chess.moves({ verbose: true }).map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
  );

  const valid = list.filter((c) => legalUcis.has(c.uci));
  if (valid.length === 0) return null;

  // Prefer champion's signature main line (~70% first, ~30% second) for rich variety without randomness
  if (valid.length > 1 && Math.random() < 0.3) {
    return valid[1];
  }
  return valid[0];
}

export function isBookPosition(fen: string): { isBook: boolean; openingName?: string } {
  const key = normalizeFenKey(fen);
  const entry = REPERTOIRE_BOOK[key];
  if (!entry) return { isBook: false };
  const anyList = entry.default ?? Object.values(entry)[0];
  return {
    isBook: Boolean(anyList && anyList.length > 0),
    openingName: anyList?.[0]?.name,
  };
}
