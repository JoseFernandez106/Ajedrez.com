import React, { useMemo, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowUpDown,
  Check,
  Copy,
  Eraser,
  Microscope,
  RotateCcw,
  Swords,
  Trash2,
} from 'lucide-react';
import { parsePgnOrFen } from '../engine/gameAnalyzer';
import type { AnalysisLoadPayload } from '../types/analysis';
import { ChessPiece } from './ChessPiece';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;
const PIECE_TYPES: PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p'];

type BrushTool =
  | { kind: 'piece'; color: Color; type: PieceSymbol }
  | { kind: 'erase' };

type BoardGrid = ({ color: Color; type: PieceSymbol } | null)[][];

function fenToGrid(fen: string): {
  grid: BoardGrid;
  turn: Color;
  castling: { K: boolean; Q: boolean; k: boolean; q: boolean };
} {
  const parts = fen.trim().split(/\s+/);
  const placement = parts[0] ?? '8/8/8/8/8/8/8/8';
  const rows = placement.split('/');
  const grid: BoardGrid = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let r = 0; r < 8 && r < rows.length; r++) {
    let col = 0;
    for (const ch of rows[r]) {
      if (col >= 8) break;
      const num = Number(ch);
      if (!Number.isNaN(num) && num >= 1 && num <= 8) {
        col += num;
      } else {
        const lower = ch.toLowerCase() as PieceSymbol;
        if (PIECE_TYPES.includes(lower)) {
          grid[r][col] = {
            color: ch === ch.toUpperCase() ? 'w' : 'b',
            type: lower,
          };
          col++;
        }
      }
    }
  }

  const turn: Color = parts[1] === 'b' ? 'b' : 'w';
  const castleStr = parts[2] ?? '-';
  return {
    grid,
    turn,
    castling: {
      K: castleStr.includes('K'),
      Q: castleStr.includes('Q'),
      k: castleStr.includes('k'),
      q: castleStr.includes('q'),
    },
  };
}

function gridToFen(
  grid: BoardGrid,
  turn: Color,
  castling: { K: boolean; Q: boolean; k: boolean; q: boolean }
): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let rowStr = '';
    for (let c = 0; c < 8; c++) {
      const cell = grid[r][c];
      if (!cell) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        rowStr += cell.color === 'w' ? cell.type.toUpperCase() : cell.type.toLowerCase();
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }

  let castleStr = '';
  if (castling.K) castleStr += 'K';
  if (castling.Q) castleStr += 'Q';
  if (castling.k) castleStr += 'k';
  if (castling.q) castleStr += 'q';
  if (!castleStr) castleStr = '-';

  return `${rows.join('/')} ${turn} ${castleStr} - 0 1`;
}

const INITIAL_FEN = new Chess().fen();

interface BoardEditorViewProps {
  initialFen?: string;
  onAnalyzePosition: (payload: AnalysisLoadPayload) => void;
  onPlayFromFen: (fen: string) => void;
}

export const BoardEditorView: React.FC<BoardEditorViewProps> = ({
  initialFen = INITIAL_FEN,
  onAnalyzePosition,
  onPlayFromFen,
}) => {
  const parsedInit = useMemo(() => fenToGrid(initialFen), [initialFen]);

  const [grid, setGrid] = useState<BoardGrid>(parsedInit.grid);
  const [turn, setTurn] = useState<Color>(parsedInit.turn);
  const [castling, setCastling] = useState(parsedInit.castling);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [brush, setBrush] = useState<BrushTool>({ kind: 'piece', color: 'w', type: 'q' });

  const [fenDraft, setFenDraft] = useState<string>(() =>
    gridToFen(parsedInit.grid, parsedInit.turn, parsedInit.castling)
  );
  const [pgnDraft, setPgnDraft] = useState<string>('');
  const [copiedFen, setCopiedFen] = useState<boolean>(false);
  const [pgnError, setPgnError] = useState<string | null>(null);

  const currentFen = useMemo(() => gridToFen(grid, turn, castling), [grid, turn, castling]);

  const fenValidation = useMemo(() => {
    try {
      const c = new Chess(currentFen);
      // Verify both kings exist
      let wKings = 0;
      let bKings = 0;
      for (const row of c.board()) {
        for (const p of row) {
          if (p?.type === 'k') {
            if (p.color === 'w') wKings++;
            else bKings++;
          }
        }
      }
      if (wKings !== 1 || bKings !== 1) {
        return { valid: false, error: 'Se requiere exactamente 1 rey blanco y 1 rey negro.' };
      }
      return { valid: true, error: null };
    } catch (e) {
      return {
        valid: false,
        error: e instanceof Error ? e.message : 'Posición FEN inválida.',
      };
    }
  }, [currentFen]);

  const syncGridAndFen = (
    nextGrid: BoardGrid,
    nextTurn: Color,
    nextCastle: typeof castling
  ) => {
    setGrid(nextGrid);
    setTurn(nextTurn);
    setCastling(nextCastle);
    setFenDraft(gridToFen(nextGrid, nextTurn, nextCastle));
  };

  const handleSquareTap = (rankIdx: number, fileIdx: number) => {
    const nextGrid = grid.map((row) => [...row]);
    if (brush.kind === 'erase') {
      nextGrid[rankIdx][fileIdx] = null;
    } else {
      const existing = nextGrid[rankIdx][fileIdx];
      if (existing && existing.color === brush.color && existing.type === brush.type) {
        nextGrid[rankIdx][fileIdx] = null;
      } else {
        nextGrid[rankIdx][fileIdx] = { color: brush.color, type: brush.type };
      }
    }
    syncGridAndFen(nextGrid, turn, castling);
  };

  const handleApplyFenInput = (val: string) => {
    setFenDraft(val);
    const trimmed = val.trim();
    if (!trimmed) return;
    try {
      const parsed = fenToGrid(trimmed);
      setGrid(parsed.grid);
      setTurn(parsed.turn);
      setCastling(parsed.castling);
    } catch {
      // Let user keep typing
    }
  };

  const handleLoadPgnDraft = () => {
    setPgnError(null);
    try {
      const parsed = parsePgnOrFen(pgnDraft);
      onAnalyzePosition({
        id: `pgn-${Date.now()}`,
        title: parsed.headers.Event || 'Partida PGN importada',
        whiteName: parsed.headers.White || 'Blancas',
        whiteRating: parsed.headers.WhiteElo ? Number(parsed.headers.WhiteElo) || null : null,
        blackName: parsed.headers.Black || 'Negras',
        blackRating: parsed.headers.BlackElo ? Number(parsed.headers.BlackElo) || null : null,
        initialFen: parsed.initialFen,
        entries: parsed.entries,
        sourceLabel: 'PGN Manual',
      });
    } catch (err) {
      setPgnError(err instanceof Error ? err.message : 'PGN inválido.');
    }
  };

  const handleCopyFen = () => {
    navigator.clipboard?.writeText(currentFen).catch(() => {});
    setCopiedFen(true);
    window.setTimeout(() => setCopiedFen(false), 1600);
  };

  const displayedRanks = flipped ? [...RANKS].reverse() : [...RANKS];
  const displayedFiles = flipped ? [...FILES].reverse() : [...FILES];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,480px)_1fr] gap-4 items-start">
      {/* Left: Editable 8x8 Board + Piece Palettes */}
      <div className="flex flex-col gap-2.5 w-full max-w-[480px] mx-auto">
        {/* Black Piece Palette */}
        <div className="glass-card rounded-xl p-1.5 grid grid-cols-7 gap-1">
          {PIECE_TYPES.map((type) => {
            const active =
              brush.kind === 'piece' && brush.color === 'b' && brush.type === type;
            return (
              <button
                key={`b-${type}`}
                type="button"
                onClick={() => setBrush({ kind: 'piece', color: 'b', type })}
                className={`aspect-square rounded-lg border flex items-center justify-center p-1 transition-colors ${
                  active
                    ? 'bg-[#10B981]/25 border-[#10B981]'
                    : 'bg-[#0F1115]/60 border-[#2A2F3D] hover:border-[#3B4254]'
                }`}
                aria-label={`Pieza negra ${type}`}
              >
                <ChessPiece type={type} color="b" className="w-7 h-7" />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setBrush({ kind: 'erase' })}
            className={`aspect-square rounded-lg border flex items-center justify-center transition-colors ${
              brush.kind === 'erase'
                ? 'bg-red-500/20 border-red-400 text-red-300'
                : 'bg-[#0F1115]/60 border-[#2A2F3D] text-[#94A3B8] hover:text-white'
            }`}
            aria-label="Herramienta borrar casilla"
            title="Borrar pieza"
          >
            <Eraser className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Placement Board */}
        <div className="w-full aspect-square grid grid-cols-8 grid-rows-8 rounded-lg overflow-hidden border border-[#2A2F3D] shadow-2xl select-none">
          {displayedRanks.map((rank, rowIdx) =>
            displayedFiles.map((file, colIdx) => {
              const rOrig = RANKS.indexOf(rank);
              const fOrig = FILES.indexOf(file);
              const isLight = (rOrig + fOrig) % 2 === 0;
              const piece = grid[rOrig][fOrig];
              const sq = `${file}${rank}` as Square;

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareTap(rOrig, fOrig)}
                  className={`relative flex items-center justify-center transition-opacity active:opacity-80 ${
                    isLight ? 'bg-[#C4CCD8]' : 'bg-[#465164]'
                  }`}
                  aria-label={`Casilla ${sq}`}
                >
                  {colIdx === 0 && (
                    <span
                      className={`absolute top-0.5 left-0.5 font-mono-tabular text-[9px] font-semibold leading-none ${
                        isLight ? 'text-[#394354]' : 'text-[#CBD5E1]'
                      }`}
                    >
                      {rank}
                    </span>
                  )}
                  {rowIdx === 7 && (
                    <span
                      className={`absolute bottom-0.5 right-0.5 font-mono-tabular text-[9px] font-semibold leading-none ${
                        isLight ? 'text-[#394354]' : 'text-[#CBD5E1]'
                      }`}
                    >
                      {file}
                    </span>
                  )}
                  {piece && (
                    <div className="w-[86%] h-[86%] pointer-events-none">
                      <ChessPiece type={piece.type} color={piece.color} />
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* White Piece Palette */}
        <div className="glass-card rounded-xl p-1.5 grid grid-cols-7 gap-1">
          {PIECE_TYPES.map((type) => {
            const active =
              brush.kind === 'piece' && brush.color === 'w' && brush.type === type;
            return (
              <button
                key={`w-${type}`}
                type="button"
                onClick={() => setBrush({ kind: 'piece', color: 'w', type })}
                className={`aspect-square rounded-lg border flex items-center justify-center p-1 transition-colors ${
                  active
                    ? 'bg-[#10B981]/25 border-[#10B981]'
                    : 'bg-[#0F1115]/60 border-[#2A2F3D] hover:border-[#3B4254]'
                }`}
                aria-label={`Pieza blanca ${type}`}
              >
                <ChessPiece type={type} color="w" className="w-7 h-7" />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="aspect-square rounded-lg border bg-[#0F1115]/60 border-[#2A2F3D] text-[#CBD5E1] hover:text-white flex items-center justify-center"
            aria-label="Girar tablero"
            title="Girar tablero"
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Right: Board State Controls, FEN & PGN */}
      <div className="flex flex-col gap-3">
        <div className="glass-card rounded-2xl p-4 space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const init = fenToGrid(INITIAL_FEN);
                syncGridAndFen(init.grid, init.turn, init.castling);
              }}
              className="min-h-[40px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] hover:border-[#10B981]/60 text-xs font-medium text-[#E2E8F0] flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Posición inicial</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const emptyGrid: BoardGrid = Array.from({ length: 8 }, () =>
                  Array(8).fill(null)
                );
                syncGridAndFen(emptyGrid, 'w', { K: false, Q: false, k: false, q: false });
              }}
              className="min-h-[40px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] hover:border-red-400/60 text-xs font-medium text-[#E2E8F0] flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-400" />
              <span>Vaciar tablero</span>
            </button>
          </div>

          {/* Turn & Castling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#2A2F3D]/80">
            <div>
              <p className="text-xs font-medium text-[#CBD5E1] mb-1.5">Turno inicial</p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D]">
                <button
                  type="button"
                  onClick={() => syncGridAndFen(grid, 'w', castling)}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    turn === 'w'
                      ? 'bg-[#F1F5F9] text-[#0F1115] font-semibold'
                      : 'text-[#94A3B8]'
                  }`}
                >
                  Blancas
                </button>
                <button
                  type="button"
                  onClick={() => syncGridAndFen(grid, 'b', castling)}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    turn === 'b'
                      ? 'bg-[#2A2F3D] text-white font-semibold'
                      : 'text-[#94A3B8]'
                  }`}
                >
                  Negras
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#CBD5E1] mb-1.5">Permisos de enroque</p>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { key: 'K', label: 'B O-O' },
                    { key: 'Q', label: 'B O-O-O' },
                    { key: 'k', label: 'N O-O' },
                    { key: 'q', label: 'N O-O-O' },
                  ] as const
                ).map((item) => {
                  const active = castling[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        const nextCastle = { ...castling, [item.key]: !active };
                        syncGridAndFen(grid, turn, nextCastle);
                      }}
                      className={`py-2 rounded-lg border font-mono-tabular text-[10px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                          : 'bg-[#0F1115]/60 border-[#2A2F3D] text-[#64748B]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* FEN Input & Validation */}
          <div className="pt-2 border-t border-[#2A2F3D]/80">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">FEN instantáneo</span>
              <span
                className={`text-[11px] font-medium ${
                  fenValidation.valid ? 'text-[#10B981]' : 'text-amber-400'
                }`}
              >
                {fenValidation.valid ? 'Posición válida' : fenValidation.error}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={fenDraft}
                onChange={(e) => handleApplyFenInput(e.target.value)}
                className="flex-1 min-h-[40px] rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] focus:border-[#10B981] focus:outline-none px-3 font-mono-tabular text-[11px] text-[#E2E8F0]"
                aria-label="Texto FEN"
              />
              <button
                type="button"
                onClick={handleCopyFen}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-[#CBD5E1] hover:text-white flex items-center justify-center"
                title="Copiar FEN"
                aria-label="Copiar FEN"
              >
                {copiedFen ? <Check className="w-4 h-4 text-[#10B981]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Launch Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={!fenValidation.valid}
              onClick={() =>
                onAnalyzePosition({
                  id: `fen-${Date.now()}`,
                  title: 'Posición personalizada',
                  whiteName: 'Blancas',
                  whiteRating: null,
                  blackName: 'Negras',
                  blackRating: null,
                  initialFen: currentFen,
                  entries: [],
                  sourceLabel: 'Editor FEN',
                })
              }
              className="min-h-[44px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-40 text-[#0F1115] font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <Microscope className="w-4 h-4" />
              <span>Analizar posición</span>
            </button>

            <button
              type="button"
              disabled={!fenValidation.valid}
              onClick={() => onPlayFromFen(currentFen)}
              className="min-h-[44px] px-4 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 disabled:opacity-40 border border-[#D4AF37]/60 text-[#D4AF37] font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <Swords className="w-4 h-4" />
              <span>Jugar vs Bot desde aquí</span>
            </button>
          </div>
        </div>

        {/* PGN Paste & Load */}
        <div className="glass-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Pegar PGN completo</span>
            <span className="text-[11px] text-[#94A3B8]">Estándar FIDE / Chess.com / Lichess</span>
          </div>
          <textarea
            value={pgnDraft}
            onChange={(e) => setPgnDraft(e.target.value)}
            rows={4}
            placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6..."
            className="w-full rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] focus:border-[#10B981] focus:outline-none p-3 font-mono-tabular text-xs text-[#E2E8F0] resize-none"
          />
          {pgnError && <p className="text-xs text-red-400">{pgnError}</p>}
          <button
            type="button"
            disabled={!pgnDraft.trim()}
            onClick={handleLoadPgnDraft}
            className="w-full min-h-[42px] rounded-xl bg-[#0F1115]/85 hover:bg-white/5 border border-[#2A2F3D] hover:border-[#10B981]/60 disabled:opacity-40 text-xs font-semibold text-[#10B981] transition-colors"
          >
            Cargar PGN en Revisión Profunda
          </button>
        </div>
      </div>
    </div>
  );
};
