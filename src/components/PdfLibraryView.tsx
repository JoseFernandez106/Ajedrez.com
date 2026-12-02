import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  FileText,
  FileUp,
  Moon,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { parsePgnOrFen } from '../engine/gameAnalyzer';
import type { AnalysisLoadPayload } from '../types/analysis';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PdfLibraryViewProps {
  onSendToAnalyzer: (payload: AnalysisLoadPayload) => void;
}

export const PdfLibraryView: React.FC<PdfLibraryViewProps> = ({ onSendToAnalyzer }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [pageNum, setPageNum] = useState<number>(1);
  const [numPages, setNumPages] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1.2);
  const [nightMode, setNightMode] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [pageText, setPageText] = useState<string>('');
  const [sendModalOpen, setSendModalOpen] = useState<boolean>(false);
  const [snippetDraft, setSnippetDraft] = useState<string>('');
  const [sendError, setSendError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLoading(true);
    setFileName(file.name);

    try {
      const arrayBuf = await file.arrayBuffer();
      const loaded = await pdfjsLib.getDocument({ data: arrayBuf }).promise;
      setPdfDoc(loaded);
      setNumPages(loaded.numPages);
      setPageNum(1);
    } catch (err) {
      setError(
        err instanceof Error
          ? `No se pudo abrir el PDF: ${err.message}`
          : 'Error al leer el archivo PDF.'
      );
      setPdfDoc(null);
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        // Extract text content for FEN / PGN auto-detection
        const txtContent = await page.getTextContent();
        if (!cancelled) {
          const joined = txtContent.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ');
          setPageText(joined);
        }
      } catch {
        // Ignore cancelled page render
      }
    };

    renderPage();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, zoom]);

  const openCopyModal = async () => {
    setSendError(null);
    // Try detecting a FEN or PGN sequence from the current PDF page
    const fenMatch = pageText.match(
      /([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s+[wb]\s+[KQkq-]+/
    );
    const pgnMatch = pageText.match(/1\.\s*[a-zA-Z0-9+#=xO-]+(?:\s+[a-zA-Z0-9+#=xO.-]+){2,30}/);

    let initial = fenMatch?.[0] ?? pgnMatch?.[0] ?? '';
    if (!initial && navigator.clipboard?.readText) {
      try {
        const clip = await navigator.clipboard.readText();
        if (clip.trim()) initial = clip.trim();
      } catch {
        // Clipboard permission optional
      }
    }
    setSnippetDraft(initial);
    setSendModalOpen(true);
  };

  const handleSendToBoard = () => {
    setSendError(null);
    try {
      const parsed = parsePgnOrFen(snippetDraft);
      onSendToAnalyzer({
        id: `pdf-${Date.now()}`,
        title: fileName ? `PDF · ${fileName} (Pág. ${pageNum})` : 'Posición desde PDF',
        whiteName: parsed.headers.White || 'Blancas',
        whiteRating: null,
        blackName: parsed.headers.Black || 'Negras',
        blackRating: null,
        initialFen: parsed.initialFen,
        entries: parsed.entries,
        sourceLabel: 'Biblioteca PDF',
      });
      setSendModalOpen(false);
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : 'Formato no reconocido. Verifica el texto FEN o PGN.'
      );
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Top Controls */}
      <div className="glass-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs flex items-center gap-1.5 transition-colors shrink-0"
          >
            <FileUp className="w-4 h-4" />
            <span>{pdfDoc ? 'Cambiar PDF' : 'Importar libro PDF'}</span>
          </button>

          {fileName && (
            <span className="text-xs text-[#CBD5E1] truncate max-w-[180px] sm:max-w-xs">
              {fileName}
            </span>
          )}
        </div>

        {pdfDoc && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.2).toFixed(1))))}
              className="w-9 h-9 rounded-lg bg-[#0F1115]/80 border border-[#2A2F3D] text-[#CBD5E1] hover:text-white flex items-center justify-center"
              aria-label="Alejar PDF"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono-tabular text-xs text-[#E2E8F0] min-w-[40px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(1))))}
              className="w-9 h-9 rounded-lg bg-[#0F1115]/80 border border-[#2A2F3D] text-[#CBD5E1] hover:text-white flex items-center justify-center"
              aria-label="Acercar PDF"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setNightMode((n) => !n)}
              className={`h-9 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                nightMode
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37]/60 text-[#D4AF37]'
                  : 'bg-[#0F1115]/80 border-[#2A2F3D] text-[#CBD5E1]'
              }`}
              title="Modo lectura nocturna"
            >
              {nightMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>Nocturno</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-950/40 border border-red-500/40 p-3 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Empty State */}
      {!pdfDoc && !loading && (
        <div className="glass-card rounded-2xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#0F1115]/80 border border-[#2A2F3D] flex items-center justify-center mx-auto text-[#D4AF37]">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-white">
            Lector técnico de libros y apuntes de ajedrez
          </h2>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto leading-relaxed">
            Abre cualquier archivo PDF de tu dispositivo con zoom táctil, filtro nocturno suave y envío directo de posiciones FEN o PGN al analizador.
          </p>
        </div>
      )}

      {loading && (
        <div className="glass-card rounded-2xl p-8 text-center text-xs text-[#94A3B8]">
          Cargando documento PDF...
        </div>
      )}

      {/* Rendered PDF Viewport */}
      {pdfDoc && (
        <div className="relative space-y-2.5">
          {/* Page Navigation */}
          <div className="glass-card rounded-xl px-3 py-1.5 flex items-center justify-between">
            <button
              type="button"
              disabled={pageNum <= 1}
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#0F1115]/70 border border-[#2A2F3D] text-xs text-[#E2E8F0] disabled:opacity-35 flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            <span className="font-mono-tabular text-xs font-semibold text-[#E2E8F0]">
              Página {pageNum} / {numPages}
            </span>

            <button
              type="button"
              disabled={pageNum >= numPages}
              onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
              className="min-h-[36px] px-2.5 rounded-lg bg-[#0F1115]/70 border border-[#2A2F3D] text-xs text-[#E2E8F0] disabled:opacity-35 flex items-center gap-1"
            >
              <span>Siguiente</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Canvas Scroll Area */}
          <div className="glass-card rounded-2xl p-2 sm:p-3 overflow-auto max-h-[62dvh] thin-scrollbar flex justify-center">
            <canvas
              ref={canvasRef}
              className="rounded-lg shadow-xl transition-[filter] duration-200"
              style={
                nightMode
                  ? {
                      filter: 'invert(0.91) hue-rotate(180deg) brightness(0.95) contrast(0.92)',
                    }
                  : undefined
              }
            />
          </div>

          {/* Floating "Copiar FEN / PGN al Tablero" Action */}
          <div className="sticky bottom-16 flex justify-end pointer-events-none">
            <button
              type="button"
              onClick={openCopyModal}
              className="pointer-events-auto min-h-[44px] px-4 rounded-2xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs shadow-2xl flex items-center gap-2 transition-transform active:scale-95"
            >
              <ClipboardPaste className="w-4 h-4" />
              <span>Copiar FEN / PGN al Tablero</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal to Confirm / Paste FEN or PGN extracted from PDF */}
      {sendModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSendModalOpen(false)}
        >
          <div
            className="glass-surface-elevated w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Enviar FEN / PGN al Analizador
              </h3>
              <button
                type="button"
                onClick={() => setSendModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#94A3B8]">
              Revisa la posición detectada en la página {pageNum} o pega directamente el FEN/PGN copiado del libro.
            </p>
            <textarea
              value={snippetDraft}
              onChange={(e) => setSnippetDraft(e.target.value)}
              rows={4}
              placeholder="Ej: r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3  ó  1. e4 e5 2. Nf3 Nc6"
              className="w-full rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] focus:border-[#10B981] focus:outline-none p-3 font-mono-tabular text-xs text-white resize-none"
            />
            {sendError && <p className="text-xs text-red-400">{sendError}</p>}
            <button
              type="button"
              disabled={!snippetDraft.trim()}
              onClick={handleSendToBoard}
              className="w-full min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-40 text-[#0F1115] font-semibold text-xs transition-colors"
            >
              Abrir en Revisión Profunda
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
