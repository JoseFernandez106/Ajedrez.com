import { Chess } from 'chess.js';
import type { OpeningRepertoireId } from '../types/chess';

/**
 * Clean normalized FEN key (first 4 fields: pieces, turn, castling, ep)
 */
function normalizeFenKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

interface BookCandidate {
  uci: string;
  name: string;
}

/**
 * Maps normalized FEN -> repertoire -> candidate UCI moves (first item preferred)
 */
const REPERTOIRE_BOOK: Record<string, Partial<Record<OpeningRepertoireId | 'default', BookCandidate[]>>> = {};

function addBookEntry(
  fenKey: string,
  repertoire: OpeningRepertoireId | 'default',
  uci: string,
  name: string
) {
  if (!REPERTOIRE_BOOK[fenKey]) REPERTOIRE_BOOK[fenKey] = {};
  if (!REPERTOIRE_BOOK[fenKey][repertoire]) REPERTOIRE_BOOK[fenKey][repertoire] = [];
  REPERTOIRE_BOOK[fenKey][repertoire]!.push({ uci, name });
}

// Helper to build positions cleanly from SAN sequences at module load
function registerLine(
  repertoire: OpeningRepertoireId | 'default',
  name: string,
  moves: string[]
) {
  const c = new Chess();
  for (const san of moves) {
    const key = normalizeFenKey(c.fen());
    const mv = c.move(san);
    if (!mv) break;
    const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
    addBookEntry(key, repertoire, uci, name);
    addBookEntry(key, 'default', uci, name);
  }
}

// Open Romantic (Morphy, Anderssen, Alekhine, Spassky)
registerLine('open-romantic', 'Gambito de Rey', ['e4', 'e5', 'f4', 'exf4', 'Nf3', 'g5', 'Bc4']);
registerLine('open-romantic', 'Gambito Evans', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4']);
registerLine('open-romantic', 'Apertura Italiana', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5']);
registerLine('open-romantic', 'Defensa Dos Caballos', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd4', 'exd4', 'O-O']);

// Sicilian Sharp (Fischer, Tal, Kasparov, Polgar, Sindarov)
registerLine('sicilian-sharp', 'Siciliana Najdorf', ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Bg5', 'e6']);
registerLine('sicilian-sharp', 'Siciliana Ataque Inglés', ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5']);
registerLine('sicilian-sharp', 'Defensa India de Rey', ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5']);
registerLine('sicilian-sharp', 'Apertura Española', ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7']);

// Classical e4 (Steinitz, Lasker, Smyslov, Anand)
registerLine('classical-e4', 'Apertura Española', ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6']);
registerLine('classical-e4', 'Giuoco Piano', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O']);
registerLine('classical-e4', 'Gambito de Dama', ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7']);

// Positional d4 (Capablanca, Euwe, Botvinnik, Karpov)
registerLine('positional-d4', 'Gambito de Dama Declinado', ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7']);
registerLine('positional-d4', 'Defensa Nimzoindia', ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5']);
registerLine('positional-d4', 'Defensa Caro-Kann', ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5']);

// Hypermodern Solid (Petrosian, Kramnik, Korchnoi)
registerLine('hypermodern-solid', 'Defensa Berlín', ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'd4', 'Nd6', 'Bxc6']);
registerLine('hypermodern-solid', 'Apertura Catalana', ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O']);
registerLine('hypermodern-solid', 'Defensa Francesa', ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4', 'e5', 'c5']);

// Universal Modern (Carlsen, Ding, Gukesh)
registerLine('universal-modern', 'Apertura Catalana', ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'dxc4', 'Nf3', 'Be7']);
registerLine('universal-modern', 'Española Anti-Berlín', ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'd3', 'Bc5', 'c3', 'O-O']);
registerLine('universal-modern', 'Siciliana Rossolimo', ['e4', 'c5', 'Nf3', 'Nc6', 'Bb5', 'g6', 'O-O', 'Bg7']);
registerLine('universal-modern', 'Inglesa Simétrica', ['c4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7']);

export function getBookMoveForRepertoire(
  fen: string,
  repertoire: OpeningRepertoireId
): BookCandidate | null {
  const key = normalizeFenKey(fen);
  const entry = REPERTOIRE_BOOK[key];
  if (!entry) return null;

  const list = entry[repertoire] ?? entry.default;
  if (!list || list.length === 0) return null;

  const chess = new Chess(fen);
  const legalUcis = new Set(
    chess.moves({ verbose: true }).map((m) => `${m.from}${m.to}${m.promotion ?? ''}`)
  );

  const valid = list.filter((c) => legalUcis.has(c.uci));
  if (valid.length === 0) return null;

  // Pick from top preferred lines with slight variety
  return valid[Math.floor(Math.random() * Math.min(2, valid.length))];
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
