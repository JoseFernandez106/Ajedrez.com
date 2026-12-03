import React, { useMemo, useRef, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type {
  ArrowColor,
  MoveClassification,
  PremoveData,
  SquareHighlight,
  TacticalArrow,
} from '../types/chess';
import { BOARD_THEMES, useBoardPreferences } from '../utils/boardPreferences';
import { ChessPiece } from './ChessPiece';
import { MoveBadge } from './MoveBadge';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const ARROW_COLOR_MAP: Record<ArrowColor, string> = {
  green: 'rgba(16, 185, 129, 0.88)',
  red: 'rgba(239, 68, 68, 0.88)',
  blue: 'rgba(59, 130, 246, 0.9)',
  yellow: 'rgba(234, 179, 8, 0.9)',
};

const HIGHLIGHT_COLOR_MAP: Record<ArrowColor, string> = {
  green: 'rgba(16, 185, 129, 0.44)',
  red: 'rgba(239, 68, 68, 0.44)',
  blue: 'rgba(59, 130, 246, 0.44)',
  yellow: 'rgba(234, 179, 8, 0.44)',
};

function getSquareGridPos(square: Square, flipped: boolean): { col: number; row: number } {
  const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;
  return { col, row };
}

function getSquareCoords(square: Square, flipped: boolean): { x: number; y: number } {
  const { col, row } = getSquareGridPos(square, flipped);
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

function isKnightMoveDelta(from: Square, to: Square): boolean {
  const df = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
  const dr = Math.abs(from.charCodeAt(1) - to.charCodeAt(1));
  return (df === 2 && dr === 1) || (df === 1 && dr === 2);
}

function getPseudoLegalPremoveTargets(
  board: ({ type: PieceSymbol; color: Color } | null)[][],
  from: Square,
  color: Color
): Set<Square> {
  const targets = new Set<Square>();
  const fileIdx = FILES.indexOf(from[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(from[1] as (typeof RANKS)[number]);
  const piece = board[rankIdx]?.[fileIdx];
  if (!piece || piece.color !== color) return targets;

  const addIfInBounds = (r: number, f: number) => {
    if (r >= 0 && r < 8 && f >= 0 && f < 8) {
      targets.add(`${FILES[f]}${RANKS[r]}` as Square);
    }
  };

  const dir = color === 'w' ? -1 : 1;

  switch (piece.type) {
    case 'p': {
      addIfInBounds(rankIdx + dir, fileIdx);
      addIfInBounds(rankIdx + dir, fileIdx - 1);
      addIfInBounds(rankIdx + dir, fileIdx + 1);
      const startRank = color === 'w' ? 6 : 1;
      if (rankIdx === startRank) {
        addIfInBounds(rankIdx + dir * 2, fileIdx);
      }
      break;
    }
    case 'n': {
      const jumps = [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ];
      jumps.forEach(([dr, df]) => addIfInBounds(rankIdx + dr, fileIdx + df));
      break;
    }
    case 'k': {
      for (let dr = -1; dr <= 1; dr++) {
        for (let df = -1; df <= 1; df++) {
          if (dr !== 0 || df !== 0) addIfInBounds(rankIdx + dr, fileIdx + df);
        }
      }
      addIfInBounds(rankIdx, fileIdx - 2);
      addIfInBounds(rankIdx, fileIdx + 2);
      break;
    }
    case 'b':
    case 'r':
    case 'q': {
      const dirs: [number, number][] = [];
      if (piece.type === 'b' || piece.type === 'q') {
        dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      }
      if (piece.type === 'r' || piece.type === 'q') {
        dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      }
      for (const [dr, df] of dirs) {
        for (let step = 1; step < 8; step++) {
          addIfInBounds(rankIdx + dr * step, fileIdx + df * step);
        }
      }
      break;
    }
  }

  return targets;
}

interface PendingPromotion {
  from: Square;
  to: Square;
  color: Color;
}

interface ChessBoardProps {
  fen: string;
  flipped: boolean;
  isLive: boolean;
  isGameOver: boolean;
  lockedColor?: Color | null;
  lastMove: { from: Square; to: Square } | null;
  moveBadge?: { square: Square; classification: MoveClassification } | null;
  arrowMode: boolean;
  activeArrowColor: ArrowColor;
  arrows: TacticalArrow[];
  highlights: SquareHighlight[];
  premove?: PremoveData | null;
  premoves?: PremoveData[];
  onMove: (from: Square, to: Square, promotion?: Exclude<PieceSymbol, 'k' | 'p'>) => boolean;
  onSetPremove?: (premove: PremoveData | null) => void;
  onQueuePremove?: (premove: PremoveData) => void;
  onClearPremoves?: () => void;
  onToggleArrow: (arrow: TacticalArrow) => void;
  onToggleHighlight: (highlight: SquareHighlight) => void;
  onClearDrawings: () => void;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  flipped,
  isLive,
  isGameOver,
  lockedColor = null,
  lastMove,
  moveBadge = null,
  arrowMode,
  activeArrowColor,
  arrows,
  highlights,
  premove = null,
  premoves,
  onMove,
  onSetPremove,
  onQueuePremove,
  onClearPremoves,
  onToggleArrow,
  onToggleHighlight,
  onClearDrawings,
}) => {
  const [boardPrefs] = useBoardPreferences();
  const theme = BOARD_THEMES[boardPrefs.boardTheme];

  const boardRef = useRef<HTMLDivElement | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [premoveSelected, setPremoveSelected] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);

  const [dragState, setDragState] = useState<{
    from: Square;
    piece: { type: PieceSymbol; color: Color };
    clientX: number;
    clientY: number;
    isPremove: boolean;
    moved: boolean;
  } | null>(null);

  const [arrowDrag, setArrowDrag] = useState<{
    from: Square;
    to: Square;
    color: ArrowColor;
  } | null>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const realBoard = useMemo(() => chess.board(), [chess]);
  const turn = chess.turn();
  const inCheck = chess.inCheck();

  const activePremoves = useMemo<PremoveData[]>(() => {
    if (premoves && premoves.length > 0) return premoves;
    if (premove) return [premove];
    return [];
  }, [premoves, premove]);

  // Virtual board applying queued multi-premoves in order so user can chain 1 -> 2 -> 3...
  const virtualBoard = useMemo(() => {
    const clone: ({ type: PieceSymbol; color: Color } | null)[][] = realBoard.map((row) =>
      row.map((cell) => (cell ? { type: cell.type, color: cell.color } : null))
    );

    for (const pm of activePremoves) {
      const ff = FILES.indexOf(pm.from[0] as (typeof FILES)[number]);
      const fr = RANKS.indexOf(pm.from[1] as (typeof RANKS)[number]);
      const tf = FILES.indexOf(pm.to[0] as (typeof FILES)[number]);
      const tr = RANKS.indexOf(pm.to[1] as (typeof RANKS)[number]);
      const moving = clone[fr]?.[ff];
      if (!moving) continue;

      clone[fr][ff] = null;
      clone[tr][tf] = {
        type: pm.promotion ?? moving.type,
        color: moving.color,
      };

      // Handle king premove castling virtually
      if (moving.type === 'k' && Math.abs(tf - ff) === 2) {
        if (tf > ff && clone[tr][7]) {
          clone[tr][5] = clone[tr][7];
          clone[tr][7] = null;
        } else if (tf < ff && clone[tr][0]) {
          clone[tr][3] = clone[tr][0];
          clone[tr][0] = null;
        }
      }
    }

    return clone;
  }, [realBoard, activePremoves]);

  const premoveOrderMap = useMemo(() => {
    const map = new Map<Square, number[]>();
    activePremoves.forEach((pm, idx) => {
      const list = map.get(pm.to) ?? [];
      list.push(idx + 1);
      map.set(pm.to, list);
    });
    return map;
  }, [activePremoves]);

  const premoveOriginSet = useMemo(() => {
    return new Set<Square>(activePremoves.map((pm) => pm.from));
  }, [activePremoves]);

  const kingInCheckSquare = useMemo<Square | null>(() => {
    if (!inCheck) return null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = realBoard[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}` as Square;
        }
      }
    }
    return null;
  }, [realBoard, inCheck, turn]);

  const legalTargets = useMemo(() => {
    const map = new Map<Square, boolean>();
    if (!selectedSquare || !isLive || isGameOver) return map;
    if (lockedColor && turn !== lockedColor) return map;
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured) || m.isEnPassant());
    }
    return map;
  }, [chess, selectedSquare, isLive, isGameOver, lockedColor, turn]);

  const premoveTargets = useMemo(() => {
    if (!premoveSelected || !isLive || isGameOver) return new Set<Square>();
    const premoveColor: Color = lockedColor ?? (turn === 'w' ? 'b' : 'w');
    return getPseudoLegalPremoveTargets(virtualBoard, premoveSelected, premoveColor);
  }, [virtualBoard, premoveSelected, isLive, isGameOver, lockedColor, turn]);

  const getSquareFromPoint = (clientX: number, clientY: number): Square | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    if (relX < 0 || relY < 0 || relX >= rect.width || relY >= rect.height) return null;

    const col = Math.floor((relX / rect.width) * 8);
    const row = Math.floor((relY / rect.height) * 8);
    const fileIdx = flipped ? 7 - col : col;
    const rankIdx = flipped ? 7 - row : row;
    if (fileIdx < 0 || fileIdx > 7 || rankIdx < 0 || rankIdx > 7) return null;
    return `${FILES[fileIdx]}${RANKS[rankIdx]}` as Square;
  };

  const emitPremove = (pm: PremoveData) => {
    if (onQueuePremove) {
      onQueuePremove(pm);
    } else if (onSetPremove) {
      onSetPremove(pm);
    }
  };

  const clearAllPremoves = () => {
    if (onClearPremoves) {
      onClearPremoves();
    } else if (onSetPremove) {
      onSetPremove(null);
    }
  };

  const attemptMoveOrPromote = (from: Square, to: Square) => {
    if (lockedColor && turn !== lockedColor) return false;
    const moves = chess.moves({ square: from, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return false;

    const isPromo = matching.some((m) => m.isPromotion());
    if (isPromo) {
      setPendingPromotion({ from, to, color: turn });
      setSelectedSquare(null);
      return true;
    }

    const ok = onMove(from, to);
    if (ok) {
      setSelectedSquare(null);
      setPremoveSelected(null);
    }
    return ok;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pendingPromotion) return;

    const sq = getSquareFromPoint(e.clientX, e.clientY);
    if (!sq) return;

    // Arrow Mode or Right-Click (Android conflict-free with touch-none)
    if (e.button === 2 || arrowMode) {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setArrowDrag({ from: sq, to: sq, color: activeArrowColor });
      return;
    }

    if (e.button !== 0) return;

    // Outside arrowMode, tapping a square clears existing arrows/highlights cleanly
    if (arrows.length > 0 || highlights.length > 0) {
      onClearDrawings();
    }

    if (!isLive || isGameOver) return;

    const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
    const rankIdx = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
    const pieceOnVirtual = virtualBoard[rankIdx]?.[fileIdx];
    const premoveColor: Color = lockedColor ?? (turn === 'w' ? 'b' : 'w');

    // Direct legal move from currently selected piece
    if (selectedSquare && legalTargets.has(sq)) {
      attemptMoveOrPromote(selectedSquare, sq);
      return;
    }

    // Multi-premove tap-to-queue from currently selected premove piece
    if (premoveSelected && premoveTargets.has(sq)) {
      const fIdx = FILES.indexOf(premoveSelected[0] as (typeof FILES)[number]);
      const rIdx = RANKS.indexOf(premoveSelected[1] as (typeof RANKS)[number]);
      const pPiece = virtualBoard[rIdx]?.[fIdx];
      const promoRank = premoveColor === 'w' ? '8' : '1';
      const isPawnPromo = pPiece?.type === 'p' && sq[1] === promoRank;
      emitPremove({
        from: premoveSelected,
        to: sq,
        color: premoveColor,
        promotion: isPawnPromo ? 'q' : undefined,
      });
      setPremoveSelected(null);
      return;
    }

    // If user taps an empty/enemy square that is part of queued premoves while no piece selected, cancel premoves
    if (
      activePremoves.length > 0 &&
      !premoveSelected &&
      (!pieceOnVirtual || pieceOnVirtual.color !== premoveColor) &&
      (premoveOriginSet.has(sq) || premoveOrderMap.has(sq))
    ) {
      clearAllPremoves();
      return;
    }

    if (pieceOnVirtual) {
      const canMoveDirectly =
        pieceOnVirtual.color === turn && (!lockedColor || lockedColor === turn);
      const canPremovePiece = lockedColor
        ? pieceOnVirtual.color === lockedColor && turn !== lockedColor
        : pieceOnVirtual.color !== turn;

      if (canMoveDirectly) {
        setPremoveSelected(null);
        setSelectedSquare(sq);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setDragState({
          from: sq,
          piece: pieceOnVirtual,
          clientX: e.clientX,
          clientY: e.clientY,
          isPremove: false,
          moved: false,
        });
      } else if (canPremovePiece) {
        setSelectedSquare(null);
        setPremoveSelected(sq);
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setDragState({
          from: sq,
          piece: pieceOnVirtual,
          clientX: e.clientX,
          clientY: e.clientY,
          isPremove: true,
          moved: false,
        });
      }
      return;
    }

    setSelectedSquare(null);
    setPremoveSelected(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (arrowDrag) {
      const sq = getSquareFromPoint(e.clientX, e.clientY);
      if (sq && sq !== arrowDrag.to) {
        setArrowDrag((prev) => (prev ? { ...prev, to: sq } : null));
      }
      return;
    }

    if (dragState) {
      const dist = Math.hypot(e.clientX - dragState.clientX, e.clientY - dragState.clientY);
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              moved: prev.moved || dist > 6,
            }
          : null
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (arrowDrag) {
      const endSq = getSquareFromPoint(e.clientX, e.clientY) ?? arrowDrag.to;
      if (arrowDrag.from === endSq) {
        onToggleHighlight({ square: arrowDrag.from, color: arrowDrag.color });
      } else {
        onToggleArrow({ from: arrowDrag.from, to: endSq, color: arrowDrag.color });
      }
      setArrowDrag(null);
      return;
    }

    if (dragState) {
      const dropSq = getSquareFromPoint(e.clientX, e.clientY);
      if (dragState.moved && dropSq && dropSq !== dragState.from) {
        if (!dragState.isPremove) {
          attemptMoveOrPromote(dragState.from, dropSq);
        } else {
          const premoveColor: Color = lockedColor ?? (turn === 'w' ? 'b' : 'w');
          const targets = getPseudoLegalPremoveTargets(virtualBoard, dragState.from, premoveColor);
          if (targets.has(dropSq)) {
            const promoRank = premoveColor === 'w' ? '8' : '1';
            const isPawnPromo = dragState.piece.type === 'p' && dropSq[1] === promoRank;
            emitPremove({
              from: dragState.from,
              to: dropSq,
              color: premoveColor,
              promotion: isPawnPromo ? 'q' : undefined,
            });
            setPremoveSelected(null);
          }
        }
      }
      setDragState(null);
    }
  };

  const renderArrows = useMemo(() => {
    const list = [...arrows];
    if (arrowDrag && arrowDrag.from !== arrowDrag.to) {
      list.push({ from: arrowDrag.from, to: arrowDrag.to, color: arrowDrag.color });
    }
    return list;
  }, [arrows, arrowDrag]);

  // Precompute smart offset when multiple arrows share the same destination square
  const arrowLayoutList = useMemo(() => {
    const targetGroups = new Map<Square, number[]>();
    renderArrows.forEach((a, idx) => {
      const g = targetGroups.get(a.to) ?? [];
      g.push(idx);
      targetGroups.set(a.to, g);
    });

    return renderArrows.map((arrow, idx) => {
      const group = targetGroups.get(arrow.to) ?? [idx];
      const posInGroup = group.indexOf(idx);
      const spreadOffset = (posInGroup - (group.length - 1) / 2) * 14;
      return { arrow, spreadOffset, key: `${arrow.from}-${arrow.to}-${idx}` };
    });
  }, [renderArrows]);

  const displayedRanks = flipped ? [...RANKS].reverse() : [...RANKS];
  const displayedFiles = flipped ? [...FILES].reverse() : [...FILES];

  const boardRect = boardRef.current?.getBoundingClientRect();

  return (
    <div className="relative w-full aspect-square select-none">
      <div
        ref={boardRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setDragState(null);
          setArrowDrag(null);
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="relative w-full h-full grid grid-cols-8 grid-rows-8 rounded-md sm:rounded-lg overflow-hidden border shadow-2xl touch-none"
        style={{ borderColor: theme.frameAccentHex ?? '#2A2F3D' }}
      >
        {displayedRanks.map((rank, rowIdx) =>
          displayedFiles.map((file, colIdx) => {
            const sq = `${file}${rank}` as Square;
            const fileOriginalIdx = FILES.indexOf(file);
            const rankOriginalIdx = RANKS.indexOf(rank);
            const isLight = (fileOriginalIdx + rankOriginalIdx) % 2 === 0;
            const piece = virtualBoard[rankOriginalIdx]?.[fileOriginalIdx];

            const isSelected = selectedSquare === sq || premoveSelected === sq;
            const isLastMove =
              boardPrefs.highlightLastMove &&
              lastMove &&
              (lastMove.from === sq || lastMove.to === sq);
            const premoveOrders = premoveOrderMap.get(sq);
            const isPremoveOrigin = premoveOriginSet.has(sq);
            const isPremoveSq = Boolean(premoveOrders?.length) || isPremoveOrigin;
            const isKingCheck = kingInCheckSquare === sq;
            const isLegalTarget = legalTargets.has(sq);
            const isLegalCapture = legalTargets.get(sq) === true;
            const isPremoveTarget = premoveTargets.has(sq);
            const sqHighlight = highlights.find((h) => h.square === sq);
            const showBadge = moveBadge && moveBadge.square === sq;

            const isBeingDragged = dragState?.moved && dragState.from === sq;

            const showRankCoord = boardPrefs.showCoordinates && colIdx === 0;
            const showFileCoord = boardPrefs.showCoordinates && rowIdx === 7;

            return (
              <div
                key={sq}
                data-square={sq}
                className="relative flex items-center justify-center"
                style={{
                  backgroundColor: isLight ? theme.lightHex : theme.darkHex,
                  ...(isLight && theme.lightGradient ? { backgroundImage: theme.lightGradient } : {}),
                  ...(!isLight && theme.darkGradient ? { backgroundImage: theme.darkGradient } : {}),
                }}
              >
                {isLastMove && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: isLight
                        ? 'rgba(212, 175, 55, 0.36)'
                        : 'rgba(212, 175, 55, 0.30)',
                    }}
                  />
                )}

                {isPremoveSq && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: premoveOrders?.length
                        ? 'rgba(220, 38, 38, 0.36)'
                        : 'rgba(245, 158, 11, 0.38)',
                    }}
                  />
                )}

                {isSelected && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: premoveSelected
                        ? 'rgba(217, 119, 6, 0.45)'
                        : 'rgba(16, 185, 129, 0.42)',
                    }}
                  />
                )}

                {sqHighlight && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: HIGHLIGHT_COLOR_MAP[sqHighlight.color] }}
                  />
                )}

                {isKingCheck && <div className="absolute inset-0 pointer-events-none king-in-check" />}

                {showRankCoord && (
                  <span
                    className="absolute top-0.5 left-0.5 font-mono-tabular text-[8px] sm:text-[10px] font-semibold leading-none pointer-events-none"
                    style={{ color: isLight ? theme.coordLightHex : theme.coordDarkHex }}
                  >
                    {rank}
                  </span>
                )}
                {showFileCoord && (
                  <span
                    className="absolute bottom-0.5 right-0.5 font-mono-tabular text-[8px] sm:text-[10px] font-semibold leading-none pointer-events-none"
                    style={{ color: isLight ? theme.coordLightHex : theme.coordDarkHex }}
                  >
                    {file}
                  </span>
                )}

                {piece && !isBeingDragged && (
                  <div
                    className={`relative z-10 w-[88%] h-[88%] pointer-events-none ${
                      boardPrefs.animationsEnabled ? 'transition-transform duration-150' : ''
                    } ${premoveOrders?.length ? 'opacity-90' : ''}`}
                  >
                    <ChessPiece type={piece.type} color={piece.color} />
                  </div>
                )}

                {/* Numbered Multi-Premove Order Badge (1, 2, 3...) */}
                {premoveOrders && premoveOrders.length > 0 && (
                  <div className="absolute top-0.5 right-0.5 z-20 px-1 min-w-[16px] h-[16px] rounded-md bg-amber-600 text-white font-mono-tabular text-[9px] font-bold flex items-center justify-center shadow pointer-events-none">
                    {premoveOrders.join(',')}
                  </div>
                )}

                {showBadge && <MoveBadge classification={moveBadge.classification} />}

                {isLegalTarget && !isLegalCapture && (
                  <div className="relative z-20 w-[28%] h-[28%] rounded-full bg-[#10B981]/65 pointer-events-none shadow-sm" />
                )}
                {isLegalTarget && isLegalCapture && (
                  <div className="absolute inset-[6%] z-20 rounded-full border-[3px] sm:border-4 border-[#10B981]/75 pointer-events-none" />
                )}

                {isPremoveTarget && (
                  <div className="absolute z-20 w-[24%] h-[24%] rounded-full bg-amber-500/80 pointer-events-none" />
                )}
              </div>
            );
          })
        )}

        {arrowLayoutList.length > 0 && (
          <svg
            viewBox="0 0 800 800"
            className="absolute inset-0 w-full h-full z-30 pointer-events-none"
          >
            <defs>
              {(['green', 'red', 'blue', 'yellow'] as ArrowColor[]).map((c) => (
                <marker
                  key={c}
                  id={`arrowhead-${c}`}
                  markerWidth="4.4"
                  markerHeight="4.4"
                  refX="2.4"
                  refY="2.2"
                  orient="auto"
                >
                  <path
                    d="M 0.4 0.5 Q 0.4 0.2 0.7 0.35 L 3.8 1.95 Q 4.1 2.2 3.8 2.45 L 0.7 4.05 Q 0.4 4.2 0.4 3.9 Z"
                    fill={ARROW_COLOR_MAP[c]}
                  />
                </marker>
              ))}
            </defs>

            {arrowLayoutList.map(({ arrow, spreadOffset, key }) => {
              const start = getSquareCoords(arrow.from, flipped);
              const end = getSquareCoords(arrow.to, flipped);
              const knight = isKnightMoveDelta(arrow.from, arrow.to);

              if (knight) {
                // Flecha en L auténtica estilo Chess.com exclusivamente para movimiento de Caballo:
                // Tramo largo (2 casillas) primero, giro de 90° con esquina redondeada hacia destino.
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const longXFirst = Math.abs(dx) > Math.abs(dy);

                const cornerX = longXFirst ? end.x + spreadOffset * 0.65 : start.x;
                const cornerY = longXFirst ? start.y : end.y + spreadOffset * 0.65;

                const startOffsetX = longXFirst ? Math.sign(dx) * 18 : 0;
                const startOffsetY = longXFirst ? 0 : Math.sign(dy) * 18;

                const sx = start.x + startOffsetX;
                const sy = start.y + startOffsetY;

                const endTargetX = end.x + (longXFirst ? spreadOffset * 0.65 : 0);
                const endTargetY = end.y + (longXFirst ? 0 : spreadOffset * 0.65);

                const leg2Dx = endTargetX - cornerX;
                const leg2Dy = endTargetY - cornerY;
                const leg2Len = Math.hypot(leg2Dx, leg2Dy) || 1;
                const ex = endTargetX - (leg2Dx / leg2Len) * 24;
                const ey = endTargetY - (leg2Dy / leg2Len) * 24;

                return (
                  <path
                    key={key}
                    d={`M ${sx} ${sy} L ${cornerX} ${cornerY} L ${ex} ${ey}`}
                    fill="none"
                    stroke={ARROW_COLOR_MAP[arrow.color]}
                    strokeWidth="13.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerEnd={`url(#arrowhead-${arrow.color})`}
                  />
                );
              }

              // Todas las demás flechas son líneas rectas reales con ajuste automático si comparten casilla destino
              const dx = end.x - start.x;
              const dy = end.y - start.y;
              const len = Math.hypot(dx, dy);
              if (len === 0) return null;

              const ux = dx / len;
              const uy = dy / len;
              // Perpendicular vector for multi-arrow spread at destination square
              const px = -uy;
              const py = ux;

              const x1 = start.x + ux * 22 + px * (spreadOffset * 0.35);
              const y1 = start.y + uy * 22 + py * (spreadOffset * 0.35);
              const x2 = end.x - ux * (25 + Math.abs(spreadOffset) * 0.25) + px * spreadOffset;
              const y2 = end.y - uy * (25 + Math.abs(spreadOffset) * 0.25) + py * spreadOffset;

              return (
                <path
                  key={key}
                  d={`M ${x1} ${y1} L ${x2} ${y2}`}
                  fill="none"
                  stroke={ARROW_COLOR_MAP[arrow.color]}
                  strokeWidth="13.5"
                  strokeLinecap="round"
                  markerEnd={`url(#arrowhead-${arrow.color})`}
                />
              );
            })}
          </svg>
        )}
      </div>

      {dragState?.moved && boardRect && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            width: boardRect.width / 8,
            height: boardRect.height / 8,
            left: dragState.clientX - boardRect.width / 16,
            top: dragState.clientY - boardRect.height / (boardPrefs.enlargeDraggedPiece ? 13 : 16),
            transform: boardPrefs.enlargeDraggedPiece ? 'scale(1.22)' : 'scale(1.0)',
          }}
        >
          <ChessPiece type={dragState.piece.type} color={dragState.piece.color} />
        </div>
      )}

      {pendingPromotion && (
        <div className="absolute inset-0 z-40 bg-[#0F1115]/75 backdrop-blur-sm rounded-lg flex items-center justify-center p-4">
          <div className="glass-surface-elevated rounded-2xl p-4 w-full max-w-[280px] shadow-2xl">
            <p className="text-xs font-medium text-[#94A3B8] text-center mb-3">
              Seleccionar coronación
            </p>
            <div className="grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((promoPiece) => (
                <button
                  key={promoPiece}
                  type="button"
                  onClick={() => {
                    onMove(pendingPromotion.from, pendingPromotion.to, promoPiece);
                    setPendingPromotion(null);
                    setSelectedSquare(null);
                  }}
                  className="min-h-[56px] aspect-square rounded-xl bg-[#0F1115]/80 hover:bg-[#10B981]/20 border border-[#2A2F3D] hover:border-[#10B981] flex flex-col items-center justify-center p-1.5 transition-colors active:scale-95"
                  aria-label={`Coronar a ${promoPiece}`}
                >
                  <ChessPiece type={promoPiece} color={pendingPromotion.color} className="w-9 h-9" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="mt-3 w-full py-2 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
