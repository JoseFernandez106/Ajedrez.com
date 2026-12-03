import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowLeft,
  ArrowUpDown,
  Award,
  ClipboardPaste,
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  History,
  KeyRound,
  Loader2,
  Microscope,
  PencilRuler,
  PlusCircle,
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
import { getSavedGames } from '../services/savedGamesService';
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
import type { SavedGameRecord } from '../types/profile';
import { evaluatePosition } from '../utils/evaluation';
import { exportAnalysisToPdf } from '../utils/pdfExporter';
import { BoardEditorView } from './BoardEditorView';
import { BoardToolsBar } from './BoardToolsBar';
import { ChessBoard } from './ChessBoard';
import { CoachChatPanel } from './CoachChatPanel';
import { CoachPanel } from './CoachPanel';
import { EvalBar } from './EvalBar';
import { EvalGraph } from './EvalGraph';
import { MoveHistory } from './MoveHistory';

type AnalyzeSubTab = 'hub' | 'importar' | 'revision' | 'editor' | 'historial';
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
  uid?: string;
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
  uid = 'guest_local',
  externalPayload,
  onPlayFromFen,
  onGameEvaluated,
}) => {
  const [subTab, setSubTab] = useState<AnalyzeSubTab>(() =>
    externalPayload ? 'revision' : 'hub'
  );
  const [pgnPasteText, setPgnPasteText] = useState<string>('');
  const [pgnPasteError, setPgnPasteError] = useState<string | null>(null);
  const [savedHistory, setSavedHistory] = useState<SavedGameRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [selfPlayMode, setSelfPlayMode] = useState<boolean>(false);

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
  const [arrowMode, setArrowMode] = useState<boolean>(false);
  const [activeArrowColor, setActiveArrowColor] = useState<ArrowColor>('green');
  const [arrows, setArrows] = useState<TacticalArrow[]>([]);
  const [highlights, setHighlights] = useState<SquareHighlight[]>([]);
  const [liveBestMove, setLiveBestMove] = useState<string>('');
  const [liveEval, setLiveEval] = useState<EvaluationResult>(() => evaluatePosition(INITIAL_FEN));
  const [hintLoading, setHintLoading] = useState<boolean>(false);
  const [hintMessage, setHintMessage] = useState<string | null>(null);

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
          const breakdown = computeAccuracyBreakdown(result.entries, {
            whiteRating: whitePlayer.rating,
            blackRating: blackPlayer.rating,
          });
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
      setSelfPlayMode(Boolean(payload.sourceLabel === 'Nuevo Análisis'));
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

  const openSavedHistory = useCallback(async () => {
    setSubTab('historial');
    setLoadingHistory(true);
    try {
      const list = await getSavedGames(uid);
      setSavedHistory(list);
    } finally {
      setLoadingHistory(false);
    }
  }, [uid]);

  const startSelfPlayAnalysis = useCallback(() => {
    loadIntoReview({
      id: `self-analysis-${Date.now()}`,
      title: 'Nuevo Análisis · Jugar contra sí mismo',
      whiteName: 'Blancas (Análisis)',
      whiteRating: null,
      blackName: 'Negras (Análisis)',
      blackRating: null,
      initialFen: INITIAL_FEN,
      entries: [],
      sourceLabel: 'Nuevo Análisis',
    });
  }, [loadIntoReview]);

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

  const accuracy = useMemo(
    () =>
      computeAccuracyBreakdown(mainEntries, {
        whiteRating: whitePlayer.rating,
        blackRating: blackPlayer.rating,
      }),
    [mainEntries, whitePlayer.rating, blackPlayer.rating]
  );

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

      // Self-play mode at the end of main line: append directly to mainEntries with live badges & eval
      if (selfPlayMode && !inVariantBranch && activePly === mainEntries.length) {
        const chess = new Chess(displayedFen);
        try {
          const mv = chess.move({ from, to, promotion: promotion ?? 'q' });
          if (!mv) return false;
          const nextFen = chess.fen();
          const quick = evaluatePosition(nextFen);
          const newPly = mainEntries.length + 1;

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

          setMainEntries((prev) => [...prev, newEntry]);
          setActivePly(newPly);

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
            setMainEntries((curr) =>
              curr.map((item) =>
                item.ply === newPly
                  ? {
                      ...item,
                      evalScore: evAfter.evalCp,
                      mateIn: evAfter.mateIn,
                      bestMoveBefore: evBefore.bestMove,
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
      selfPlayMode,
      inVariantBranch,
      branchAnchorPly,
      activePly,
      mainEntries.length,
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

  const handleLoadPastedPgn = (e: React.FormEvent) => {
    e.preventDefault();
    setPgnPasteError(null);
    try {
      const parsed = parsePgnOrFen(pgnPasteText);
      loadIntoReview({
        id: `pgn-${Date.now()}`,
        title: parsed.headers.Event || 'Partida importada (PGN / FEN)',
        whiteName: parsed.headers.White || 'Blancas',
        whiteRating: parsed.headers.WhiteElo ? Number(parsed.headers.WhiteElo) : null,
        blackName: parsed.headers.Black || 'Negras',
        blackRating: parsed.headers.BlackElo ? Number(parsed.headers.BlackElo) : null,
        initialFen: parsed.initialFen,
        entries: parsed.entries,
        sourceLabel: 'PGN / FEN',
      });
    } catch (err) {
      setPgnPasteError(err instanceof Error ? err.message : 'Formato PGN o FEN no válido.');
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-6 pt-3 pb-10 animate-view-enter">
      {/* Top Sub-Navigation inside Analizar */}
      {subTab !== 'hub' && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 overflow-x-auto thin-scrollbar">
            <button
              type="button"
              onClick={() => setSubTab('hub')}
              className="min-h-[38px] px-3 rounded-xl glass-card text-xs font-semibold text-[#CBD5E1] hover:text-white flex items-center gap-1.5 btn-micro shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Herramientas</span>
            </button>

            <div className="flex items-center gap-1 p-1 glass-card rounded-xl">
              {(
                [
                  { id: 'importar', label: 'PGN / Plataformas', icon: Globe },
                  { id: 'revision', label: 'Revisión', icon: Microscope },
                  { id: 'editor', label: 'Editor', icon: PencilRuler },
                  { id: 'historial', label: 'Historial', icon: History },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = subTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => (t.id === 'historial' ? openSavedHistory() : setSubTab(t.id))}
                    className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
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
              className="min-h-[38px] px-3 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap btn-micro"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar PDF</span>
            </button>
          )}
        </div>
      )}

      {/* HUB DE ACCESOS DIRECTOS DE ANALIZAR */}
      {subTab === 'hub' && (
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Analizar
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
              Herramientas técnicas con Stockfish offline, importación de partidas y exportación editorial PDF.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setSubTab('importar')}
              className="premium-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-4"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
                <ClipboardPaste className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#10B981]">
                  Chess.com · Lichess · Texto PGN/FEN
                </p>
                <h2 className="font-display text-lg font-bold text-white mt-0.5">
                  Pegar PGN o FEN
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Pega una partida o busca cualquier usuario de Chess.com y Lichess al instante.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('editor')}
              className="premium-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-4"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
                <PencilRuler className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#D4AF37]">
                  Editor libre de tablero
                </p>
                <h2 className="font-display text-lg font-bold text-white mt-0.5">
                  Configurar Posición
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Coloca o quita piezas libremente, define el turno y analiza o juega desde ahí.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={startSelfPlayAnalysis}
              className="premium-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-4"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#60A5FA]/15 border border-[#60A5FA]/40 flex items-center justify-center text-[#60A5FA]">
                <PlusCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#60A5FA]">
                  Jugar contra sí mismo · Stockfish en vivo
                </p>
                <h2 className="font-display text-lg font-bold text-white mt-0.5">
                  Nuevo Análisis
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Mueve ambos bandos viendo en tiempo real la barra de evaluación y signos !!, ⭐, ?!, ?, ✖️, 🏆, ??.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={openSavedHistory}
              className="premium-card-interactive rounded-2xl p-5 text-left flex flex-col justify-between gap-4"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
                <History className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#D4AF37]">
                  Partidas guardadas · Exportador PDF
                </p>
                <h2 className="font-display text-lg font-bold text-white mt-0.5">
                  Historial de Juego
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Revisa tus partidas jugadas o analizadas y descarga informes técnicos en PDF.
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 1: PEGAR PGN/FEN + CHESS.COM & LICHESS IMPORTER */}
      {subTab === 'importar' && (
        <div className="space-y-4">
          <form
            onSubmit={handleLoadPastedPgn}
            className="premium-card rounded-2xl p-3.5 sm:p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <ClipboardPaste className="w-4 h-4 text-[#10B981]" />
                <span>Pegar PGN o FEN directo</span>
              </h2>
              <button
                type="submit"
                disabled={!pgnPasteText.trim()}
                className="min-h-[34px] px-3 rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-45 text-[#0F1115] font-semibold text-xs btn-micro"
              >
                Analizar texto
              </button>
            </div>
            <textarea
              value={pgnPasteText}
              onChange={(e) => setPgnPasteText(e.target.value)}
              rows={3}
              placeholder="Pega aquí un PGN completo (ej. 1. e4 e5 2. Nf3 Nc6...) o una cadena FEN..."
              className="w-full p-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs font-mono-tabular text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#10B981]"
            />
            {pgnPasteError && (
              <p className="text-xs text-red-400">{pgnPasteError}</p>
            )}
          </form>

          <form
            onSubmit={handleSearchPlayer}
            className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-lg font-bold text-white">
                  Buscador de Chess.com y Lichess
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
                {selfPlayMode && (
                  <p className="text-[10px] text-[#60A5FA] font-medium mt-0.5">
                    Autoanálisis en vivo · Mueve ambos bandos para ver !!, ⭐, ?!, ?, ✖️, 🏆 y ??
                  </p>
                )}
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
                  arrowMode={arrowMode}
                  activeArrowColor={activeArrowColor}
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
                    setHintMessage(null);
                  }}
                />
              </div>
            </div>

            {/* Herramientas de Flechas (siempre accesibles en Análisis) + Voltear + Pista */}
            <BoardToolsBar
              arrowMode={arrowMode}
              onToggleArrowMode={() => setArrowMode((a) => !a)}
              activeColor={activeArrowColor}
              onSelectColor={setActiveArrowColor}
              alwaysShowColors
              hasDrawings={arrows.length > 0 || highlights.length > 0}
              onClearDrawings={() => {
                setArrows([]);
                setHighlights([]);
                setHintMessage(null);
              }}
              onFlipBoard={() => setFlipped((f) => !f)}
              showHintButton
              hintLoading={hintLoading}
              onRequestHint={async () => {
                setHintLoading(true);
                try {
                  const res = await chessEngine.analyzePosition(displayedFen, {
                    depth: 12,
                    movetimeMs: 420,
                    skillLevel: 20,
                  });
                  const uci = res.bestMove;
                  if (uci && uci.length >= 4) {
                    const from = uci.slice(0, 2) as Square;
                    const to = uci.slice(2, 4) as Square;
                    setArrows((prev) => [
                      ...prev.filter((a) => a.color !== 'blue'),
                      { from, to, color: 'blue' },
                    ]);
                    setHintMessage(
                      `El Entrenador sugiere ${from} → ${to} (flecha azul en el tablero).`
                    );
                  }
                } finally {
                  setHintLoading(false);
                }
              }}
              hintMessage={hintMessage}
            />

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
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[11px] text-[#94A3B8]">Blancas</p>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#D4AF37]">
                      Elo est. {accuracy.performanceElo.white}
                    </span>
                  </div>
                  <p className="font-mono-tabular text-xl font-bold text-white">
                    {accuracy.whiteOverall.toFixed(1)}%
                  </p>
                  <p className="font-mono-tabular text-[10px] text-[#94A3B8] mt-1">
                    Ap {accuracy.phases.opening.white !== null ? accuracy.phases.opening.white.toFixed(1) : '—'}% · MJ{' '}
                    {accuracy.phases.middlegame.white !== null ? accuracy.phases.middlegame.white.toFixed(1) : '—'}% · Fin{' '}
                    {accuracy.phases.endgame.white !== null ? accuracy.phases.endgame.white.toFixed(1) : '—'}%
                  </p>
                </div>

                <div className="rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[11px] text-[#94A3B8]">Negras</p>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#10B981]">
                      Elo est. {accuracy.performanceElo.black}
                    </span>
                  </div>
                  <p className="font-mono-tabular text-xl font-bold text-white">
                    {accuracy.blackOverall.toFixed(1)}%
                  </p>
                  <p className="font-mono-tabular text-[10px] text-[#94A3B8] mt-1">
                    Ap {accuracy.phases.opening.black !== null ? accuracy.phases.opening.black.toFixed(1) : '—'}% · MJ{' '}
                    {accuracy.phases.middlegame.black !== null ? accuracy.phases.middlegame.black.toFixed(1) : '—'}% · Fin{' '}
                    {accuracy.phases.endgame.black !== null ? accuracy.phases.endgame.black.toFixed(1) : '—'}%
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

      {/* SUB-TAB 4: HISTORIAL DE JUEGO */}
      {subTab === 'historial' && (
        <div className="space-y-3">
          <div className="premium-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#D4AF37]" />
                <span>Historial de Juego</span>
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Partidas jugadas y analizadas con acceso directo a Revisión y Exportador PDF.
              </p>
            </div>
            <button
              type="button"
              onClick={openSavedHistory}
              disabled={loadingHistory}
              className="min-h-[36px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#CBD5E1] hover:text-white flex items-center gap-1.5 btn-micro"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
          </div>

          {loadingHistory ? (
            <div className="premium-card rounded-2xl p-8 flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
              <span>Cargando historial de partidas...</span>
            </div>
          ) : savedHistory.length === 0 ? (
            <div className="premium-card rounded-2xl p-6 text-center space-y-2">
              <p className="text-sm font-medium text-white">Aún no hay partidas guardadas</p>
              <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
                Completa una partida en la pestaña Jugar o evalúa una partida importada para conservarla aquí y exportarla a PDF.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5">
              {savedHistory.map((rec) => {
                const dateLabel = (() => {
                  try {
                    return new Date(rec.createdAt).toLocaleDateString('es-ES', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    });
                  } catch {
                    return rec.createdAt;
                  }
                })();

                return (
                  <div
                    key={rec.id}
                    className="premium-card rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono-tabular font-semibold text-[#D4AF37]">
                          {rec.result || '*'}
                        </span>
                        <span className="text-[#64748B]">·</span>
                        <span className="text-[#94A3B8]">{dateLabel}</span>
                        {typeof rec.accuracyWhite === 'number' &&
                          typeof rec.accuracyBlack === 'number' && (
                            <>
                              <span className="text-[#64748B]">·</span>
                              <span className="font-mono-tabular text-[#10B981]">
                                Precisión {rec.accuracyWhite}% / {rec.accuracyBlack}%
                              </span>
                            </>
                          )}
                        {rec.mistakes.length > 0 && (
                          <>
                            <span className="text-[#64748B]">·</span>
                            <span className="text-[#FB923C]">
                              {rec.mistakes.length} errores tácticos
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-white truncate">{rec.title}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          loadIntoReview({
                            id: rec.id,
                            title: rec.title,
                            whiteName: 'Blancas',
                            whiteRating: null,
                            blackName: 'Negras',
                            blackRating: null,
                            pgn: rec.pgn,
                            sourceLabel: 'Historial',
                          })
                        }
                        className="min-h-[38px] px-3 rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/50 text-[#10B981] text-xs font-semibold flex items-center gap-1.5 btn-micro"
                      >
                        <Microscope className="w-3.5 h-3.5" />
                        <span>Abrir Revisión</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const parsed = parsePgnOrFen(rec.pgn);
                          const wElo = parsed.headers.WhiteElo
                            ? Number(parsed.headers.WhiteElo)
                            : null;
                          const bElo = parsed.headers.BlackElo
                            ? Number(parsed.headers.BlackElo)
                            : null;
                          const acc = computeAccuracyBreakdown(parsed.entries, {
                            whiteRating: wElo,
                            blackRating: bElo,
                          });
                          const kms = extractKeyMoments(parsed.initialFen, parsed.entries);
                          exportAnalysisToPdf({
                            title: rec.title,
                            whiteName: parsed.headers.White || 'Blancas',
                            whiteRating: wElo,
                            blackName: parsed.headers.Black || 'Negras',
                            blackRating: bElo,
                            accuracy: acc,
                            entries: parsed.entries,
                            keyMoments: kms,
                          });
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-semibold flex items-center gap-1.5 btn-micro"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
