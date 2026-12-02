import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowUpDown,
  Award,
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Loader2,
  Microscope,
  PencilRuler,
  RotateCcw,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import { chessEngine, engineAnalysisToEvalResult } from '../engine/chessEngine';
import {
  computeAccuracyBreakdown,
  extractKeyMoments,
  parsePgnOrFen,
  runFullGameEvaluation,
} from '../engine/gameAnalyzer';
import { classifyPlayedMove } from '../engine/moveClassifier';
import { fetchExternalPlayerGames } from '../services/chessApis';
import type {
  AnalysisLoadPayload,
  ExternalPlatform,
  ExternalPlayerProfile,
  ImportedGameSummary,
  KeyMoment,
} from '../types/analysis';
import type {
  ArrowColor,
  EvaluationResult,
  MoveBadgeType,
  MoveHistoryEntry,
  SquareHighlight,
  TacticalArrow,
} from '../types/chess';
import { evaluatePosition } from '../utils/evaluation';
import { exportAnalysisToPdf } from '../utils/pdfExporter';
import { BoardEditorView } from './BoardEditorView';
import { ChessBoard } from './ChessBoard';
import { CoachChatPanel } from './CoachChatPanel';
import { CoachPanel } from './CoachPanel';
import { EvalBar } from './EvalBar';
import { EvalGraph } from './EvalGraph';
import { MoveHistory } from './MoveHistory';

type AnalyzeSubTab = 'importar' | 'revision' | 'editor';
type GameFilter = 'all' | 'win' | 'loss' | 'w' | 'b';

const INITIAL_FEN = new Chess().fen();

const BADGE_LEGEND: { type: MoveBadgeType; label: string; symbol: string; color: string }[] = [
  { type: 'brilliant', label: 'Brillante', symbol: '!!', color: 'text-[#22D3EE]' },
  { type: 'great', label: 'Gran Jugada', symbol: '!', color: 'text-[#60A5FA]' },
  { type: 'best', label: 'Mejor', symbol: '⭐', color: 'text-[#10B981]' },
  { type: 'inaccuracy', label: 'Imprecisión', symbol: '?!', color: 'text-[#FACC15]' },
  { type: 'mistake', label: 'Error', symbol: '?', color: 'text-[#FB923C]' },
  { type: 'miss', label: 'Omisión', symbol: '✖️', color: 'text-[#FB7185]' },
  { type: 'missed-win', label: 'Vic. Perdida', symbol: '🏆', color: 'text-[#F43F5E]' },
  { type: 'blunder', label: 'Grave', symbol: '??', color: 'text-[#EF4444]' },
];

interface AnalyzeViewProps {
  externalPayload: AnalysisLoadPayload | null;
  onPlayFromFen: (fen: string) => void;
  onGameEvaluated?: (summary: {
    id: string;
    title: string;
    initialFen: string;
    entries: MoveHistoryEntry[];
    accuracyWhite: number;
    accuracyBlack: number;
  }) => void;
}

export const AnalyzeView: React.FC<AnalyzeViewProps> = ({
  externalPayload,
  onPlayFromFen,
  onGameEvaluated,
}) => {
  const [subTab, setSubTab] = useState<AnalyzeSubTab>(() =>
    externalPayload ? 'revision' : 'importar'
  );

  // --- Chess.com / Lichess Importer State ---
  const [platform, setPlatform] = useState<ExternalPlatform>('chesscom');
  const [searchQuery, setSearchQuery] = useState<string>('Hikaru');
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [playerProfile, setPlayerProfile] = useState<ExternalPlayerProfile | null>(null);
  const [importedGames, setImportedGames] = useState<ImportedGameSummary[]>([]);
  const [gameFilter, setGameFilter] = useState<GameFilter>('all');

  // --- Deep Review State ---
  const [sessionTitle, setSessionTitle] = useState<string>('Partida de demostración');
  const [whitePlayer, setWhitePlayer] = useState<{ name: string; rating: number | null }>({
    name: 'Blancas',
    rating: null,
  });
  const [blackPlayer, setBlackPlayer] = useState<{ name: string; rating: number | null }>({
    name: 'Negras',
    rating: null,
  });
  const [initialFen, setInitialFen] = useState<string>(INITIAL_FEN);
  const [mainEntries, setMainEntries] = useState<MoveHistoryEntry[]>(() => {
    const sample = parsePgnOrFen(
      '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O'
    );
    return sample.entries;
  });
  const [activePly, setActivePly] = useState<number>(0);

  // Interactive Variant Branch ("¿Qué hubiera pasado si...?")
  const [branchAnchorPly, setBranchAnchorPly] = useState<number | null>(null);
  const [branchEntries, setBranchEntries] = useState<MoveHistoryEntry[]>([]);
  const [branchActiveIdx, setBranchActiveIdx] = useState<number>(0);

  // Evaluation Progress
  const [isAnalyzingGame, setIsAnalyzingGame] = useState<boolean>(false);
  const [analyzeProgress, setAnalyzeProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const cancelSignalRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  // Key Moments Challenge Mode
  const [keyMoments, setKeyMoments] = useState<KeyMoment[]>([]);
  const [keyMomentIdx, setKeyMomentIdx] = useState<number | null>(null);
  const [keyMomentFeedback, setKeyMomentFeedback] = useState<string | null>(null);

  // Board Display State
  const [flipped, setFlipped] = useState<boolean>(false);
  const [arrows, setArrows] = useState<TacticalArrow[]>([]);
  const [highlights, setHighlights] = useState<SquareHighlight[]>([]);
  const [liveBestMove, setLiveBestMove] = useState<string>('');
  const [liveEval, setLiveEval] = useState<EvaluationResult>(() => evaluatePosition(INITIAL_FEN));

  const startDeepEvaluation = useCallback(
    async (startFen: string, baseEntries: MoveHistoryEntry[]) => {
      cancelSignalRef.current.cancelled = true;
      const signal = { cancelled: false };
      cancelSignalRef.current = signal;

      if (baseEntries.length === 0) {
        setKeyMoments([]);
        setIsAnalyzingGame(false);
        return;
      }

      setIsAnalyzingGame(true);
      setAnalyzeProgress({ done: 0, total: baseEntries.length });

      const result = await runFullGameEvaluation(
        startFen,
        baseEntries,
        (done, total, updated) => {
          if (!signal.cancelled) {
            setAnalyzeProgress({ done, total });
            setMainEntries(updated);
          }
        },
        signal
      );

      if (!signal.cancelled) {
        setMainEntries(result.entries);
        setKeyMoments(result.keyMoments);
        setIsAnalyzingGame(false);
        if (onGameEvaluated && result.entries.length > 0) {
          const breakdown = computeAccuracyBreakdown(result.entries);
          onGameEvaluated({
            id: `analyzed_${Date.now()}`,
            title: sessionTitle || 'Partida analizada',
            initialFen: startFen,
            entries: result.entries,
            accuracyWhite: breakdown.whiteOverall,
            accuracyBlack: breakdown.blackOverall,
          });
        }
      }
    },
    [onGameEvaluated, sessionTitle]
  );

  const loadIntoReview = useCallback(
    (payload: AnalysisLoadPayload) => {
      cancelSignalRef.current.cancelled = true;
      setBranchAnchorPly(null);
      setBranchEntries([]);
      setKeyMomentIdx(null);
      setKeyMomentFeedback(null);
      setArrows([]);
      setHighlights([]);

      let parsedInit = payload.initialFen ?? INITIAL_FEN;
      let parsedEntries = payload.entries ?? [];

      if (payload.pgn && parsedEntries.length === 0) {
        const parsed = parsePgnOrFen(payload.pgn);
        parsedInit = parsed.initialFen;
        parsedEntries = parsed.entries;
      }

      setSessionTitle(payload.title);
      setWhitePlayer({ name: payload.whiteName, rating: payload.whiteRating });
      setBlackPlayer({ name: payload.blackName, rating: payload.blackRating });
      setInitialFen(parsedInit);
      setMainEntries(parsedEntries);
      setActivePly(parsedEntries.length > 0 ? 1 : 0);
      setSubTab('revision');

      // Check if entries already have classifications; if missing, run full Stockfish evaluation
      const needsEval = parsedEntries.some((e) => !e.classification);
      if (needsEval && parsedEntries.length > 0) {
        startDeepEvaluation(parsedInit, parsedEntries);
      } else {
        setKeyMoments(extractKeyMoments(parsedInit, parsedEntries));
      }
    },
    [startDeepEvaluation]
  );

  // React to incoming payload from PlayView or PDF Reader
  useEffect(() => {
    if (externalPayload) {
      loadIntoReview(externalPayload);
    }
  }, [externalPayload, loadIntoReview]);

  const inVariantBranch = branchAnchorPly !== null && branchEntries.length > 0;

  const displayedEntry = useMemo(() => {
    if (inVariantBranch) {
      return branchEntries[branchActiveIdx - 1] ?? null;
    }
    if (activePly === 0) return null;
    return mainEntries[activePly - 1] ?? null;
  }, [inVariantBranch, branchEntries, branchActiveIdx, activePly, mainEntries]);

  const displayedFen = useMemo(() => {
    if (inVariantBranch) {
      if (branchActiveIdx === 0) {
        return branchAnchorPly === 0
          ? initialFen
          : mainEntries[branchAnchorPly - 1]?.fen ?? initialFen;
      }
      return branchEntries[branchActiveIdx - 1]?.fen ?? initialFen;
    }
    if (activePly === 0) return initialFen;
    return mainEntries[activePly - 1]?.fen ?? initialFen;
  }, [
    inVariantBranch,
    branchActiveIdx,
    branchAnchorPly,
    branchEntries,
    activePly,
    mainEntries,
    initialFen,
  ]);

  // Evaluate current displayed board position for best move hint & eval bar
  useEffect(() => {
    let cancelled = false;
    setLiveEval(evaluatePosition(displayedFen));
    chessEngine
      .analyzePosition(displayedFen, { depth: 10, movetimeMs: 360, skillLevel: 20 })
      .then((res) => {
        if (cancelled) return;
        setLiveBestMove(res.bestMove);
        setLiveEval(engineAnalysisToEvalResult(res));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [displayedFen]);

  const accuracy = useMemo(() => computeAccuracyBreakdown(mainEntries), [mainEntries]);

  const handleBoardInteractiveMove = useCallback(
    (from: Square, to: Square, promotion?: Exclude<PieceSymbol, 'k' | 'p'>): boolean => {
      // Key Moment interactive check
      if (keyMomentIdx !== null && keyMoments[keyMomentIdx]) {
        const km = keyMoments[keyMomentIdx];
        const attempted = `${from}${to}${promotion ?? ''}`;
        const c = new Chess(displayedFen);
        try {
          const mv = c.move({ from, to, promotion: promotion ?? 'q' });
          if (!mv) return false;
          const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
          if (uci === km.bestMoveUci || attempted === km.bestMoveUci) {
            setKeyMomentFeedback('¡Exacto! Encontraste la jugada crítica del punto clave.');
            setKeyMoments((prev) =>
              prev.map((item, idx) => (idx === keyMomentIdx ? { ...item, solved: true } : item))
            );
          } else {
            setKeyMomentFeedback(
              `Interesante (${mv.san}), aunque la jugada óptima era ${km.bestMoveUci}.`
            );
          }
          // Continue into variant exploration!
        } catch {
          return false;
        }
      }

      // Free Variant Branching ("¿Qué hubiera pasado si...?")
      const chess = new Chess(displayedFen);
      try {
        const mv = chess.move({ from, to, promotion: promotion ?? 'q' });
        if (!mv) return false;
        const nextFen = chess.fen();
        const quick = evaluatePosition(nextFen);

        const baseAnchor = inVariantBranch ? branchAnchorPly! : activePly;
        const prefix = inVariantBranch ? branchEntries.slice(0, branchActiveIdx) : [];
        const newPly = baseAnchor + prefix.length + 1;

        const newEntry: MoveHistoryEntry = {
          ply: newPly,
          moveNumber: Math.floor((newPly - 1) / 2) + 1,
          color: mv.color,
          san: mv.san,
          uci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
          from: mv.from,
          to: mv.to,
          fen: nextFen,
          captured: mv.captured,
          isCheck: chess.inCheck(),
          isCheckmate: chess.isCheckmate(),
          evalScore: quick.centipawns,
          mateIn: quick.mateIn,
        };

        const updatedBranch = [...prefix, newEntry];
        setBranchAnchorPly(baseAnchor);
        setBranchEntries(updatedBranch);
        setBranchActiveIdx(updatedBranch.length);

        // Async classify variant move
        Promise.all([
          chessEngine.analyzePosition(displayedFen, { depth: 9, movetimeMs: 260 }),
          chessEngine.analyzePosition(nextFen, { depth: 9, movetimeMs: 260 }),
        ]).then(([evBefore, evAfter]) => {
          const cls = classifyPlayedMove({
            fenBefore: displayedFen,
            fenAfter: nextFen,
            move: mv,
            ply: newPly,
            evalBefore: evBefore,
            evalAfter: evAfter,
          });
          setBranchEntries((curr) =>
            curr.map((item, idx) =>
              idx === updatedBranch.length - 1
                ? {
                    ...item,
                    evalScore: evAfter.evalCp,
                    mateIn: evAfter.mateIn,
                    classification: cls,
                  }
                : item
            )
          );
        });

        return true;
      } catch {
        return false;
      }
    },
    [
      keyMomentIdx,
      keyMoments,
      displayedFen,
      inVariantBranch,
      branchAnchorPly,
      activePly,
      branchEntries,
      branchActiveIdx,
    ]
  );

  const handleSearchPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await fetchExternalPlayerGames(platform, searchQuery);
      setPlayerProfile(res.profile);
      setImportedGames(res.games);
      setGameFilter('all');
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'No se pudo conectar con la plataforma.'
      );
      setPlayerProfile(null);
      setImportedGames([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const filteredGames = useMemo(() => {
    return importedGames.filter((g) => {
      if (gameFilter === 'win') return g.userOutcome === 'win';
      if (gameFilter === 'loss') return g.userOutcome === 'loss';
      if (gameFilter === 'w') return g.userColor === 'w';
      if (gameFilter === 'b') return g.userColor === 'b';
      return true;
    });
  }, [importedGames, gameFilter]);

  const jumpToKeyMoment = (idx: number) => {
    const km = keyMoments[idx];
    if (!km) return;
    setBranchAnchorPly(null);
    setBranchEntries([]);
    setKeyMomentIdx(idx);
    setKeyMomentFeedback(null);
    setActivePly(Math.max(0, km.ply - 1));
    setFlipped(km.color === 'b');
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-6 pt-2 pb-10">
      {/* Top Sub-Navigation inside Analizar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1 p-1 glass-card rounded-xl">
          {(
            [
              { id: 'importar', label: 'Chess.com / Lichess', icon: Globe },
              { id: 'revision', label: 'Revisión Profunda', icon: Microscope },
              { id: 'editor', label: 'Editor FEN / PGN', icon: PencilRuler },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[38px] px-2.5 sm:px-3.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                    : 'text-[#CBD5E1] hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {subTab === 'revision' && (
          <button
            type="button"
            onClick={() =>
              exportAnalysisToPdf({
                title: sessionTitle,
                whiteName: whitePlayer.name,
                whiteRating: whitePlayer.rating,
                blackName: blackPlayer.name,
                blackRating: blackPlayer.rating,
                accuracy,
                entries: mainEntries,
                keyMoments,
              })
            }
            className="min-h-[38px] px-3 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar PDF</span>
          </button>
        )}
      </div>

      {/* SUB-TAB 1: CHESS.COM & LICHESS IMPORTER */}
      {subTab === 'importar' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSearchPlayer}
            className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-lg font-bold text-white">
                  Importar partidas reales
                </h1>
                <p className="text-xs text-[#94A3B8]">
                  Consulta perfiles públicos de Chess.com o Lichess.org sin iniciar sesión.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D]">
                <button
                  type="button"
                  onClick={() => setPlatform('chesscom')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    platform === 'chesscom'
                      ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Chess.com
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform('lichess')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    platform === 'lichess'
                      ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Lichess.org
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    platform === 'chesscom'
                      ? 'Ej. Hikaru, MagnusCarlsen, GothamChess...'
                      : 'Ej. DrNykterstein, Alireza2003, penguin_gm...'
                  }
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] focus:border-[#10B981] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                />
              </div>
              <button
                type="submit"
                disabled={searchLoading || !searchQuery.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-45 text-[#0F1115] font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors shrink-0"
              >
                {searchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Buscar</span>
              </button>
            </div>

            {searchError && (
              <p className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-xl px-3 py-2">
                {searchError}
              </p>
            )}
          </form>

          {/* Technical Player Profile Card */}
          {playerProfile && (
            <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {playerProfile.avatarUrl ? (
                  <img
                    src={playerProfile.avatarUrl}
                    alt={playerProfile.username}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-2xl object-cover border border-[#D4AF37]/50 shrink-0 bg-[#0F1115]"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-[#181B22] border border-[#D4AF37]/50 flex items-center justify-center font-display text-lg font-bold text-[#D4AF37] shrink-0">
                    {playerProfile.username.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {playerProfile.title && (
                      <span className="font-mono-tabular text-xs font-bold text-[#D4AF37]">
                        {playerProfile.title}
                      </span>
                    )}
                    <h2 className="font-display text-lg font-bold text-white truncate">
                      {playerProfile.username}
                    </h2>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {playerProfile.platform === 'chesscom' ? 'Chess.com' : 'Lichess.org'}
                    {playerProfile.country ? ` · ${playerProfile.country}` : ''}
                    {playerProfile.displayName !== playerProfile.username
                      ? ` · ${playerProfile.displayName}`
                      : ''}
                  </p>
                </div>
              </div>

              {/* Ratings Row */}
              <div className="grid grid-cols-4 gap-2 shrink-0">
                {(
                  [
                    { label: 'Bullet', val: playerProfile.ratings.bullet },
                    { label: 'Blitz', val: playerProfile.ratings.blitz },
                    { label: 'Rápida', val: playerProfile.ratings.rapid },
                    { label: 'Clásico', val: playerProfile.ratings.classical },
                  ] as const
                ).map((r) => (
                  <div
                    key={r.label}
                    className="rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] px-2.5 py-2 text-center"
                  >
                    <p className="text-[10px] text-[#94A3B8]">{r.label}</p>
                    <p className="font-mono-tabular text-sm font-bold text-white mt-0.5">
                      {r.val ?? '—'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Imported Games List with Quick Filters */}
          {importedGames.length > 0 && (
            <div className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-white">
                  Partidas recientes ({filteredGames.length})
                </h3>
                <div className="flex items-center gap-1 overflow-x-auto thin-scrollbar">
                  {(
                    [
                      { id: 'all', label: 'Todas' },
                      { id: 'win', label: 'Victorias' },
                      { id: 'loss', label: 'Derrotas' },
                      { id: 'w', label: 'Blancas' },
                      { id: 'b', label: 'Negras' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setGameFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                        gameFilter === f.id
                          ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                          : 'bg-[#0F1115]/70 text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {filteredGames.map((g) => {
                  const outcomeColor =
                    g.userOutcome === 'win'
                      ? 'text-[#10B981]'
                      : g.userOutcome === 'loss'
                        ? 'text-red-400'
                        : 'text-[#D4AF37]';
                  const outcomeLabel =
                    g.userOutcome === 'win'
                      ? 'Victoria'
                      : g.userOutcome === 'loss'
                        ? 'Derrota'
                        : 'Tablas';

                  return (
                    <div
                      key={g.id}
                      className="rounded-xl bg-[#0F1115]/75 border border-[#2A2F3D] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className={`font-semibold ${outcomeColor}`}>
                            {outcomeLabel} ({g.result})
                          </span>
                          <span className="text-[#64748B]">·</span>
                          <span className="text-[#94A3B8]">
                            {g.speed} · {g.playedAt}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-white truncate mt-1">
                          {g.whiteName}
                          {g.whiteRating ? ` (${g.whiteRating})` : ''} vs {g.blackName}
                          {g.blackRating ? ` (${g.blackRating})` : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          loadIntoReview({
                            id: g.id,
                            title: `${g.platform === 'chesscom' ? 'Chess.com' : 'Lichess'} · ${g.speed}`,
                            whiteName: g.whiteName,
                            whiteRating: g.whiteRating,
                            blackName: g.blackName,
                            blackRating: g.blackRating,
                            pgn: g.pgn,
                            sourceLabel: g.platform,
                          })
                        }
                        className="min-h-[38px] px-3 rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/50 text-[#10B981] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Analizar con Entrenador</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: DEEP REVIEW SCREEN */}
      {subTab === 'revision' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,520px)_1fr] gap-4 items-start">
          {/* Left: EvalBar + Board + EvalGraph + Coach Bar */}
          <div className="flex flex-col gap-2 w-full max-w-[520px] mx-auto">
            {/* Players & Analysis Progress Header */}
            <div className="glass-card rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {whitePlayer.name}
                  {whitePlayer.rating ? ` (${whitePlayer.rating})` : ''} vs {blackPlayer.name}
                  {blackPlayer.rating ? ` (${blackPlayer.rating})` : ''}
                </p>
                <p className="text-[11px] text-[#94A3B8] truncate">{sessionTitle}</p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isAnalyzingGame ? (
                  <span className="font-mono-tabular text-[11px] text-[#10B981] flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {analyzeProgress.done}/{analyzeProgress.total}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => startDeepEvaluation(initialFen, mainEntries)}
                    disabled={mainEntries.length === 0}
                    className="h-8 px-2.5 rounded-lg bg-[#0F1115]/80 border border-[#2A2F3D] hover:border-[#10B981]/60 text-[11px] font-medium text-[#10B981] flex items-center gap-1 disabled:opacity-40"
                    title="Re-evaluar toda la partida con Stockfish"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Evaluar</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="w-8 h-8 rounded-lg bg-[#0F1115]/80 border border-[#2A2F3D] text-[#CBD5E1] hover:text-white flex items-center justify-center"
                  aria-label="Girar tablero"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Key Moment Active Banner */}
            {keyMomentIdx !== null && keyMoments[keyMomentIdx] && (
              <div className="glass-card rounded-xl px-3 py-2 border-[#D4AF37]/60 bg-[#D4AF37]/10 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" />
                    Punto Clave {keyMomentIdx + 1} de {keyMoments.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setKeyMomentIdx(null);
                      setKeyMomentFeedback(null);
                    }}
                    className="text-[11px] text-[#CBD5E1] hover:text-white"
                  >
                    Salir
                  </button>
                </div>
                <p className="text-xs text-white">{keyMoments[keyMomentIdx].promptText}</p>
                {keyMomentFeedback ? (
                  <p className="text-[11px] font-medium text-[#10B981]">{keyMomentFeedback}</p>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setKeyMomentFeedback(
                        `Jugada sugerida por el motor: ${keyMoments[keyMomentIdx].bestMoveUci}`
                      )
                    }
                    className="text-[11px] text-[#D4AF37] underline"
                  >
                    Mostrar solución
                  </button>
                )}
              </div>
            )}

            {/* Eval Bar + Interactive Board */}
            <div className="relative flex items-stretch gap-1.5">
              <div className="self-stretch flex">
                <EvalBar evaluation={liveEval} flipped={flipped} visible />
              </div>

              <div className="flex-1 min-w-0">
                <ChessBoard
                  fen={displayedFen}
                  flipped={flipped}
                  isLive
                  isGameOver={false}
                  lastMove={
                    displayedEntry
                      ? { from: displayedEntry.from, to: displayedEntry.to }
                      : null
                  }
                  moveBadge={
                    displayedEntry?.classification
                      ? {
                          square: displayedEntry.to,
                          classification: displayedEntry.classification,
                        }
                      : null
                  }
                  arrowMode={false}
                  activeArrowColor="green"
                  arrows={arrows}
                  highlights={highlights}
                  premove={null}
                  onMove={handleBoardInteractiveMove}
                  onSetPremove={() => {}}
                  onToggleArrow={(a) =>
                    setArrows((prev) =>
                      prev.some((x) => x.from === a.from && x.to === a.to)
                        ? prev.filter((x) => !(x.from === a.from && x.to === a.to))
                        : [...prev, a]
                    )
                  }
                  onToggleHighlight={(h) =>
                    setHighlights((prev) =>
                      prev.some((x) => x.square === h.square)
                        ? prev.filter((x) => x.square !== h.square)
                        : [...prev, h]
                    )
                  }
                  onClearDrawings={() => {
                    setArrows([]);
                    setHighlights([]);
                  }}
                />
              </div>
            </div>

            {/* Coach Explanation */}
            <CoachPanel
              visible
              entry={displayedEntry}
              isReviewMode
              isEvaluating={isAnalyzingGame}
            />

            {/* Interactive Evaluation Graph */}
            <EvalGraph
              entries={mainEntries}
              activePly={inVariantBranch ? branchAnchorPly! : activePly}
              onSelectPly={(ply) => {
                setBranchAnchorPly(null);
                setBranchEntries([]);
                setKeyMomentIdx(null);
                setActivePly(ply);
              }}
            />
          </div>

          {/* Right: Variant Branching + Key Moments + Move History + Accuracy + Coach Chat */}
          <div className="flex flex-col gap-3">
            {/* Variant Sub-branch Bar */}
            {inVariantBranch && (
              <div className="glass-card rounded-xl p-3 border-[#10B981]/50 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#10B981] flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5" />
                    Variante exploratoria activa
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePly(branchAnchorPly!);
                      setBranchAnchorPly(null);
                      setBranchEntries([]);
                      setBranchActiveIdx(0);
                    }}
                    className="text-xs font-medium text-[#D4AF37] hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Volver a línea principal
                  </button>
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {branchEntries.map((bm, idx) => (
                    <button
                      key={`br-${idx}-${bm.uci}`}
                      type="button"
                      onClick={() => setBranchActiveIdx(idx + 1)}
                      className={`px-2 py-1 rounded-md font-mono-tabular text-xs transition-colors ${
                        branchActiveIdx === idx + 1
                          ? 'bg-[#10B981]/25 text-[#10B981] font-semibold'
                          : 'bg-[#0F1115]/70 text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {bm.moveNumber}
                      {bm.color === 'w' ? '.' : '...'} {bm.san}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Move History + Key Moments Trigger */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={keyMoments.length === 0}
                  onClick={() =>
                    jumpToKeyMoment(
                      keyMomentIdx === null ? 0 : (keyMomentIdx + 1) % keyMoments.length
                    )
                  }
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 disabled:opacity-40 border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>
                    {keyMoments.length > 0
                      ? keyMomentIdx === null
                        ? `Puntos Clave (${keyMoments.length})`
                        : `Siguiente Punto Clave (${keyMomentIdx + 1}/${keyMoments.length})`
                      : 'Evalúa la partida para Puntos Clave'}
                  </span>
                </button>
              </div>

              <MoveHistory
                history={mainEntries}
                activePly={inVariantBranch ? branchAnchorPly! : activePly}
                showBadges
                onSelectPly={(ply) => {
                  setBranchAnchorPly(null);
                  setBranchEntries([]);
                  setKeyMomentIdx(null);
                  setActivePly(ply);
                }}
              />
            </div>

            {/* Accuracy & Phases Breakdown Card */}
            <div className="glass-card rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="font-display text-sm font-semibold text-white">
                    Precisión y Clasificación
                  </h3>
                </div>
                <span className="text-[11px] text-[#94A3B8]">Fases de partida</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Blancas</p>
                  <p className="font-mono-tabular text-xl font-bold text-white">
                    {accuracy.whiteOverall}%
                  </p>
                  <p className="font-mono-tabular text-[10px] text-[#94A3B8] mt-1">
                    Ap {accuracy.phases.opening.white ?? '—'}% · MJ{' '}
                    {accuracy.phases.middlegame.white ?? '—'}% · Fin{' '}
                    {accuracy.phases.endgame.white ?? '—'}%
                  </p>
                </div>

                <div className="rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] p-2.5">
                  <p className="text-[11px] text-[#94A3B8]">Negras</p>
                  <p className="font-mono-tabular text-xl font-bold text-white">
                    {accuracy.blackOverall}%
                  </p>
                  <p className="font-mono-tabular text-[10px] text-[#94A3B8] mt-1">
                    Ap {accuracy.phases.opening.black ?? '—'}% · MJ{' '}
                    {accuracy.phases.middlegame.black ?? '—'}% · Fin{' '}
                    {accuracy.phases.endgame.black ?? '—'}%
                  </p>
                </div>
              </div>

              {/* Exact Counts Table */}
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {BADGE_LEGEND.map((b) => (
                  <div
                    key={b.type}
                    className="rounded-lg bg-[#0F1115]/60 border border-[#2A2F3D]/80 px-2 py-1.5 text-center"
                  >
                    <p className={`text-[11px] font-bold ${b.color}`}>
                      {b.symbol} {b.label}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#E2E8F0] mt-0.5">
                      {accuracy.counts.white[b.type]} / {accuracy.counts.black[b.type]}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Collapsible Coach Chat (Gemini + Offline Tactics) */}
            <CoachChatPanel
              fen={displayedFen}
              pgn={mainEntries.map((m) => m.san).join(' ')}
              lastMoveSan={displayedEntry?.san ?? null}
              evalText={liveEval.displayText}
              bestMove={liveBestMove}
            />
          </div>
        </div>
      )}

      {/* SUB-TAB 3: BOARD EDITOR */}
      {subTab === 'editor' && (
        <BoardEditorView
          initialFen={displayedFen}
          onAnalyzePosition={loadIntoReview}
          onPlayFromFen={onPlayFromFen}
        />
      )}
    </div>
  );
};
