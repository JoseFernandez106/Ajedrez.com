import { Chess, type PieceSymbol } from 'chess.js';
import { jsPDF } from 'jspdf';
import type { AccuracyBreakdown, KeyMoment } from '../types/analysis';
import type { MoveHistoryEntry } from '../types/chess';

const PIECE_UNICODE: Record<'w' | 'b', Record<PieceSymbol, string>> = {
  w: { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P' },
  b: { k: 'k', q: 'q', r: 'r', b: 'b', n: 'n', p: 'p' },
};

const PIECE_ES_CHAR: Record<PieceSymbol, string> = {
  k: 'R',
  q: 'D',
  r: 'T',
  b: 'A',
  n: 'C',
  p: 'P',
};

function drawMiniBoard(
  doc: jsPDF,
  fen: string,
  x: number,
  y: number,
  size: number,
  caption: string
) {
  const chess = new Chess(fen);
  const board = chess.board();
  const sqSize = size / 8;

  doc.setDrawColor(42, 47, 61);
  doc.setLineWidth(0.4);
  doc.rect(x - 0.5, y - 0.5, size + 1, size + 1);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isLight = (r + c) % 2 === 0;
      if (isLight) {
        doc.setFillColor(196, 204, 216);
      } else {
        doc.setFillColor(70, 81, 100);
      }
      doc.rect(x + c * sqSize, y + r * sqSize, sqSize, sqSize, 'F');

      const piece = board[r][c];
      if (piece) {
        const cx = x + c * sqSize + sqSize / 2;
        const cy = y + r * sqSize + sqSize / 2;

        // Crisp circular piece token inside PDF diagram (guaranteed cross-font legibility)
        if (piece.color === 'w') {
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(20, 24, 32);
        } else {
          doc.setFillColor(24, 27, 34);
          doc.setDrawColor(203, 213, 225);
        }
        doc.setLineWidth(0.35);
        doc.circle(cx, cy, sqSize * 0.38, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        if (piece.color === 'w') {
          doc.setTextColor(15, 17, 21);
        } else {
          doc.setTextColor(241, 245, 249);
        }
        const label =
          PIECE_ES_CHAR[piece.type] || PIECE_UNICODE[piece.color][piece.type];
        doc.text(label, cx, cy + 1.1, { align: 'center' });
      }
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(caption, x + size / 2, y + size + 4.5, {
    align: 'center',
    maxWidth: size + 4,
  });
}

function drawPdfEvalGraph(
  doc: jsPDF,
  entries: MoveHistoryEntry[],
  x: number,
  y: number,
  w: number,
  h: number
) {
  doc.setFillColor(24, 27, 34);
  doc.setDrawColor(42, 47, 61);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  const midY = y + h / 2;
  doc.setDrawColor(65, 73, 92);
  doc.setLineWidth(0.2);
  doc.line(x + 2, midY, x + w - 2, midY);

  if (entries.length === 0) return;

  const toY = (cp: number, mateIn: number | null) => {
    if (mateIn !== null) return mateIn > 0 ? y + 3 : y + h - 3;
    const norm = 2 / (1 + Math.exp(-0.004 * cp)) - 1;
    return midY - norm * (h / 2 - 3);
  };

  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.7);

  let prevX = x + 2;
  let prevY = midY;
  for (let i = 0; i < entries.length; i++) {
    const nx = x + 2 + ((i + 1) / entries.length) * (w - 4);
    const ny = toY(entries[i].evalScore, entries[i].mateIn);
    doc.line(prevX, prevY, nx, ny);
    prevX = nx;
    prevY = ny;
  }
}

export interface ExportPdfParams {
  title: string;
  whiteName: string;
  whiteRating: number | null;
  blackName: string;
  blackRating: number | null;
  accuracy: AccuracyBreakdown;
  entries: MoveHistoryEntry[];
  keyMoments: KeyMoment[];
}

export function exportAnalysisToPdf(params: ExportPdfParams): void {
  const {
    title,
    whiteName,
    whiteRating,
    blackName,
    blackRating,
    accuracy,
    entries,
    keyMoments,
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;

  const paintDarkBackground = () => {
    doc.setFillColor(15, 17, 21);
    doc.rect(0, 0, pageW, pageH, 'F');
  };

  paintDarkBackground();
  let cursorY = 16;

  // Header Banner
  doc.setFillColor(24, 27, 34);
  doc.setDrawColor(42, 47, 61);
  doc.roundedRect(margin, cursorY, contentW, 24, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(212, 175, 55);
  doc.text('AJEDREZ · INFORME TÉCNICO DE PARTIDA', margin + 5, cursorY + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(241, 245, 249);
  const whiteStr = `${whiteName}${whiteRating ? ` (${whiteRating})` : ''}`;
  const blackStr = `${blackName}${blackRating ? ` (${blackRating})` : ''}`;
  doc.text(`${whiteStr}  vs  ${blackStr}`, margin + 5, cursorY + 14.5);

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(title, margin + 5, cursorY + 20);
  cursorY += 30;

  // Accuracy Summary Cards
  const cardW = (contentW - 4) / 2;
  doc.setFillColor(24, 27, 34);
  doc.setDrawColor(42, 47, 61);
  doc.roundedRect(margin, cursorY, cardW, 24, 2, 2, 'FD');
  doc.roundedRect(margin + cardW + 4, cursorY, cardW, 24, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(248, 250, 252);
  doc.text(
    `Blancas · Precisión ${accuracy.whiteOverall.toFixed(1)}% · Elo est. ${accuracy.performanceElo.white}`,
    margin + 4,
    cursorY + 6.5
  );
  doc.text(
    `Negras · Precisión ${accuracy.blackOverall.toFixed(1)}% · Elo est. ${accuracy.performanceElo.black}`,
    margin + cardW + 8,
    cursorY + 6.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  const wPhaseText = `Ap: ${accuracy.phases.opening.white ?? '-'}% · MJ: ${accuracy.phases.middlegame.white ?? '-'}% · Fin: ${accuracy.phases.endgame.white ?? '-'}%`;
  const bPhaseText = `Ap: ${accuracy.phases.opening.black ?? '-'}% · MJ: ${accuracy.phases.middlegame.black ?? '-'}% · Fin: ${accuracy.phases.endgame.black ?? '-'}%`;
  doc.text(wPhaseText, margin + 4, cursorY + 12.5);
  doc.text(bPhaseText, margin + cardW + 8, cursorY + 12.5);

  const wBadgeSummary = `!! ${accuracy.counts.white.brilliant} | ⭐ ${accuracy.counts.white.best} | ?! ${accuracy.counts.white.inaccuracy} | ? ${accuracy.counts.white.mistake} | ?? ${accuracy.counts.white.blunder}`;
  const bBadgeSummary = `!! ${accuracy.counts.black.brilliant} | ⭐ ${accuracy.counts.black.best} | ?! ${accuracy.counts.black.inaccuracy} | ? ${accuracy.counts.black.mistake} | ?? ${accuracy.counts.black.blunder}`;
  doc.setTextColor(16, 185, 129);
  doc.text(wBadgeSummary, margin + 4, cursorY + 19);
  doc.text(bBadgeSummary, margin + cardW + 8, cursorY + 19);
  cursorY += 30;

  // Evaluation Graph
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text('Gráfico de ventaja (centipeones)', margin, cursorY);
  cursorY += 3;
  drawPdfEvalGraph(doc, entries, margin, cursorY, contentW, 24);
  cursorY += 31;

  // Critical Moments Diagrams (up to 3 boards side by side)
  if (keyMoments.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(212, 175, 55);
    doc.text('Diagramas de momentos críticos', margin, cursorY);
    cursorY += 4;

    const topMoments = keyMoments.slice(0, 3);
    const boardSize = 46;
    const gap = (contentW - boardSize * 3) / 2;

    topMoments.forEach((km, idx) => {
      const bx = margin + idx * (boardSize + gap);
      const caption = `${km.moveNumber}${km.color === 'w' ? '.' : '...'} ${km.san}`;
      drawMiniBoard(doc, km.fenBefore, bx, cursorY, boardSize, caption);
    });
    cursorY += boardSize + 12;
  }

  // Move-by-Move Coach Explanations
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(16, 185, 129);
  doc.text('Análisis jugada por jugada del Entrenador', margin, cursorY);
  cursorY += 5;

  for (const entry of entries) {
    const cls = entry.classification;
    const moveLabel = `${entry.moveNumber}${entry.color === 'w' ? '.' : '...'} ${entry.san}`;
    const evalStr =
      entry.mateIn !== null
        ? `#${Math.abs(entry.mateIn)}`
        : `${entry.evalScore >= 0 ? '+' : ''}${(entry.evalScore / 100).toFixed(1)}`;
    const badgeLabel = cls ? `[${cls.label}]` : '';
    const explanation = cls?.explanation ?? 'Jugada registrada.';

    const lineText = `${moveLabel} (${evalStr}) ${badgeLabel} — ${explanation}`;
    const wrapped = doc.splitTextToSize(lineText, contentW - 6);
    const rowH = wrapped.length * 4.2 + 3;

    if (cursorY + rowH > pageH - 14) {
      doc.addPage();
      paintDarkBackground();
      cursorY = 16;
    }

    doc.setFillColor(24, 27, 34);
    doc.roundedRect(margin, cursorY, contentW, rowH, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(226, 232, 240);
    doc.text(wrapped, margin + 3, cursorY + 4.5);

    cursorY += rowH + 2;
  }

  const safeFile = whiteName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 20) || 'partida';
  doc.save(`Ajedrez_Analisis_${safeFile}.pdf`);
}
