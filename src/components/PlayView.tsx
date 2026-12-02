import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowUpDown,
  BarChart2,
  Crown,
  Eraser,
  GraduationCap,
  MessageSquareQuote,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Users,
} from 'lucide-react';
import { CHAMPIONS_LIST } from '../data/champions';
import { getBookMoveForRepertoire } from '../data/openingBook';
import {
  chessEngine,
  engineAnalysisToEvalResult,
  type EngineAnalysisResult,
} from '../engine/chessEngine';
import { classifyPlayedMove } from '../engine/moveClassifier';
import type {
  ArrowColor,
  ChampionBot,
  EvaluationResult,
  GameTermination,
  MoveHistoryEntry,
  PremoveData,
  SquareHighlight,
  TacticalArrow,
  TimeControlId,
  TimeControlOption,
} from '../types/chess';
import { playChessSound, triggerHaptic } from '../utils/audio';
import { computeCapturedMaterial, evaluatePosition } from '../utils/evaluation';
import { ChampionsGallery } from './ChampionsGallery';
import { ChessBoard } from './ChessBoard';
import { CoachPanel } from './CoachPanel';
import { EvalBar } from './EvalBar';
import { MoveHistory } from './MoveHistory';
import { PlayerPanel } from './PlayerPanel';
import { VictoryModal } from './VictoryModal';

const TIME_CONTROLS: TimeControlOption[] = [
  { id: '1+0', label: '1+0', initialMs: 60_000, incrementMs: 0, category: 'Bullet' },
  { id: '3+2', label: '3+2', initialMs: 180_000, incrementMs: 2_000, category: 'Blitz' },
  { id: '5+0', label: '5+0', initialMs: 300_000, incrementMs: 0, category: 'Blitz' },
  { id: '10+0', label: '10+0', initialMs: 600_000, incrementMs: 0, category: 'Rápida' },
  { id: 'unlimited', label: 'Sin Reloj', initialMs: 0, incrementMs: 0, category: 'Libre' },
];

const INITIAL_FEN = new Chess().fen();

function pickQuote(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)] ?? '';
}

export interface MatchFinishSummary {
  title: string;
  initialFen: string;
  entries: MoveHistoryEntry[];
  result: string;
  outcome: 'win' | 'loss' | 'draw';
  opponentElo: number;
}

interface PlayViewProps {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  defeatedIds: string[];
  onUnlockChampion: (championId: string) => boolean;
  customStartFen: string | null;
  onClearCustomStartFen: () => void;
  onOpenAnalysis: (payload: import('../types/analysis').AnalysisLoadPayload) => void;
  onMatchFinished?: (summary: MatchFinishSummary) => void;
}

export const PlayView: React.FC<PlayViewProps> = ({
  soundEnabled,
  hapticsEnabled,
  defeatedIds,
  onUnlockChampion,
  customStartFen,
  onClearCustomStartFen,
  onOpenAnalysis,
  onMatchFinished,
}) => {
  const gameRef = useRef<Chess>(new Chess());
  const matchIdRef = useRef<number>(1);
  const historyRef = useRef<MoveHistoryEntry[]>([]);
  const lastEvalRef = useRef<EngineAnalysisResult>({
    bestMove: 'e2e4',
    evalCp: 18,
    secondBestEvalCp: 12,
    mateIn: null,
    depth: 8,
    source: 'alphabeta',
  });

  const [gameMode, setGameMode] = useState<'pvp' | 'bot'>('bot');
  const [selectedChampion, setSelectedChampion] = useState<ChampionBot>(
    () => CHAMPIONS_LIST.find((c) => c.id === 'fischer') ?? CHAMPIONS_LIST[0]
  );
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);

  const [startFen, setStartFen] = useState<string>(INITIAL_FEN);
  const [history, setHistory] = useState<MoveHistoryEntry[]>([]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [liveFen, setLiveFen] = useState<string>(INITIAL_FEN);

  const [liveEval, setLiveEval] = useState<EvaluationResult>(() => evaluatePosition(INITIAL_FEN));
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [botSpeech, setBotSpeech] = useState<string>(() =>
    pickQuote((CHAMPIONS_LIST.find((c) => c.id === 'fischer') ?? CHAMPIONS_LIST[0]).quotes.start)
  );

  const [coachEnabled, setCoachEnabled] = useState<boolean>(true);
  const [timeControlId, setTimeControlId] = useState<TimeControlId>('5+0');
  const currentTc = useMemo(
    () => TIME_CONTROLS.find((t) => t.id === timeControlId) ?? TIME_CONTROLS[2],
    [timeControlId]
  );

  const [whiteTimeMs, setWhiteTimeMs] = useState<number>(currentTc.initialMs);
  const [blackTimeMs, setBlackTimeMs] = useState<number>(currentTc.initialMs);
  const [clockRunning, setClockRunning] = useState<boolean>(false);
  const [clockPaused, setClockPaused] = useState<boolean>(false);
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);

  const [flipped, setFlipped] = useState<boolean>(false);
  const [showEvalBar, setShowEvalBar] = useState<boolean>(true);

  const [arrowMode, setArrowMode] = useState<boolean>(false);
  const [activeArrowColor, setActiveArrowColor] = useState<ArrowColor>('green');
  const [arrows, setArrows] = useState<TacticalArrow[]>([]);
  const [highlights, setHighlights] = useState<SquareHighlight[]>([]);
  const [premove, setPremove] = useState<PremoveData | null>(null);

  const [termination, setTermination] = useState<GameTermination>({ type: 'ongoing' });
  const [victoryModalData, setVictoryModalData] = useState<{
    champion: ChampionBot;
    reasonLabel: string;
    newlyUnlocked: boolean;
  } | null>(null);

  // Warm up Stockfish worker in background on mount
  useEffect(() => {
    chessEngine.init().catch(() => {});
  }, []);

  const activePly = viewPly === null ? history.length : viewPly;
  const isLive = activePly === history.length;
  const isReviewMode = viewPly !== null || termination.type !== 'ongoing';
  const showCoachUI = coachEnabled || isReviewMode;

  const displayedFen = useMemo(() => {
    if (isLive) return liveFen;
    if (activePly === 0) return startFen;
    return history[activePly - 1]?.fen ?? liveFen;
  }, [isLive, activePly, history, liveFen, startFen]);

  const activeEntry = useMemo(() => {
    if (activePly === 0) return null;
    return history[activePly - 1] ?? null;
  }, [activePly, history]);

  const displayedLastMove = useMemo(() => {
    if (!activeEntry) return null;
    return { from: activeEntry.from, to: activeEntry.to };
  }, [activeEntry]);

  const displayedBadge = useMemo(() => {
    if (!showCoachUI || !activeEntry?.classification) return null;
    return {
      square: activeEntry.to,
      classification: activeEntry.classification,
    };
  }, [showCoachUI, activeEntry]);

  const displayedTurn = useMemo(() => {
    return new Chess(displayedFen).turn();
  }, [displayedFen]);

  const displayedEval = useMemo<EvaluationResult>(() => {
    if (isLive) return liveEval;
    if (activePly === 0) return evaluatePosition(INITIAL_FEN);
    if (activeEntry) {
      return engineAnalysisToEvalResult({
        evalCp: activeEntry.evalScore,
        mateIn: activeEntry.mateIn,
        depth: 10,
        source: chessEngine.getSource(),
      });
    }
    return evaluatePosition(displayedFen);
  }, [isLive, liveEval, activePly, activeEntry, displayedFen]);

  const captured = useMemo(() => computeCapturedMaterial(displayedFen), [displayedFen]);
  const isGameOver = termination.type !== 'ongoing';

  // Handle Victory Celebration trigger when beating a Champion/Legend
  const handleGameTermination = useCallback(
    (endState: GameTermination) => {
      setTermination(endState);
      setClockRunning(false);
      setIsBotThinking(false);
      setPremove(null);

      let outcome: 'win' | 'loss' | 'draw' = 'draw';
      if ('winner' in endState) {
        if (gameMode === 'bot') {
          outcome = endState.winner === playerColor ? 'win' : 'loss';
        } else {
          outcome = endState.winner === 'w' ? 'win' : 'loss';
        }
      }

      const result =
        'winner' in endState
          ? endState.winner === 'w'
            ? '1-0'
            : '0-1'
          : '1/2-1/2';

      if (gameMode === 'bot') {
        if ('winner' in endState && endState.winner === playerColor) {
          setBotSpeech(pickQuote(selectedChampion.quotes.lose));
          const newlyUnlocked = onUnlockChampion(selectedChampion.id);
          setVictoryModalData({
            champion: selectedChampion,
            reasonLabel:
              endState.type === 'checkmate' ? 'Jaque Mate' : 'Victoria por reloj',
            newlyUnlocked,
          });
        } else if ('winner' in endState) {
          setBotSpeech(pickQuote(selectedChampion.quotes.win));
        } else {
          setBotSpeech('Tablas luchadas. Una partida equilibrada.');
        }
      }

      if (onMatchFinished) {
        const currentMatchId = matchIdRef.current;
        const title =
          gameMode === 'bot'
            ? `Desafío vs ${selectedChampion.name}`
            : 'Partida Offline 2 Jugadores';
        const oppElo = gameMode === 'bot' ? selectedChampion.peakElo : 1400;
        const snapStartFen = startFen;
        window.setTimeout(() => {
          if (matchIdRef.current !== currentMatchId) return;
          if (historyRef.current.length >= 2) {
            onMatchFinished({
              title,
              initialFen: snapStartFen,
              entries: historyRef.current,
              result,
              outcome,
              opponentElo: oppElo,
            });
          }
        }, 700);
      }
    },
    [gameMode, playerColor, selectedChampion, onUnlockChampion, onMatchFinished, startFen]
  );

  // Clock Tick Loop
  const lastTickRef = useRef<number>(Date.now());
  useEffect(() => {
    if (!clockRunning || clockPaused || isGameOver || currentTc.id === 'unlimited') return;
    lastTickRef.current = Date.now();

    const interval = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;

      const turn = gameRef.current.turn();
      if (turn === 'w') {
        setWhiteTimeMs((prev) => {
          const next = Math.max(0, prev - delta);
          if (next === 0) {
            playChessSound('gameEnd', soundEnabled);
            handleGameTermination({ type: 'timeout', winner: 'b' });
          }
          return next;
        });
      } else {
        setBlackTimeMs((prev) => {
          const next = Math.max(0, prev - delta);
          if (next === 0) {
            playChessSound('gameEnd', soundEnabled);
            handleGameTermination({ type: 'timeout', winner: 'w' });
          }
          return next;
        });
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [clockRunning, clockPaused, isGameOver, currentTc.id, soundEnabled, handleGameTermination]);

  const evaluateGameEnd = useCallback((chess: Chess): GameTermination => {
    if (chess.isCheckmate()) {
      const winner = chess.turn() === 'w' ? 'b' : 'w';
      return { type: 'checkmate', winner };
    }
    if (chess.isStalemate()) return { type: 'stalemate' };
    if (chess.isThreefoldRepetition()) return { type: 'threefold' };
    if (chess.isInsufficientMaterial()) return { type: 'insufficient' };
    if (chess.isDraw()) return { type: 'draw' };
    return { type: 'ongoing' };
  }, []);

  const executeMove = useCallback(
    (from: Square, to: Square, promotion?: Exclude<PieceSymbol, 'k' | 'p'>): boolean => {
      if (termination.type !== 'ongoing') return false;
      const chess = gameRef.current;
      const fenBefore = chess.fen();
      const evalBefore = lastEvalRef.current;
      const currentMatchId = matchIdRef.current;

      try {
        const move = chess.move({ from, to, promotion: promotion ?? 'q' });
        if (!move) return false;

        const nextFen = chess.fen();
        const endState = evaluateGameEnd(chess);
        const inCheck = chess.inCheck();

        // Sound & haptics
        if (endState.type !== 'ongoing') {
          playChessSound('gameEnd', soundEnabled);
          if (inCheck) triggerHaptic('check', hapticsEnabled);
        } else if (inCheck) {
          playChessSound('check', soundEnabled);
          triggerHaptic('check', hapticsEnabled);
        } else if (move.isKingsideCastle() || move.isQueensideCastle()) {
          playChessSound('castle', soundEnabled);
        } else if (move.isPromotion()) {
          playChessSound('promote', soundEnabled);
          if (move.captured) triggerHaptic('capture', hapticsEnabled);
        } else if (move.captured) {
          playChessSound('capture', soundEnabled);
          triggerHaptic('capture', hapticsEnabled);
        } else {
          playChessSound('move', soundEnabled);
        }

        if (currentTc.id !== 'unlimited') {
          if (move.color === 'w' && currentTc.incrementMs > 0) {
            setWhiteTimeMs((t) => t + currentTc.incrementMs);
          } else if (move.color === 'b' && currentTc.incrementMs > 0) {
            setBlackTimeMs((t) => t + currentTc.incrementMs);
          }
          if (!clockRunning && endState.type === 'ongoing') {
            setClockRunning(true);
            setClockPaused(false);
          }
        }

        const quickHeuristic = evaluatePosition(nextFen);
        setLiveEval(quickHeuristic);

        const nextPly = history.length + 1;
        const prevWasError =
          history.length > 0 &&
          ['blunder', 'mistake', 'missed-win'].includes(
            history[history.length - 1]?.classification?.type ?? ''
          );

        const baseEntry: MoveHistoryEntry = {
          ply: nextPly,
          moveNumber: Math.floor(history.length / 2) + 1,
          color: move.color,
          san: move.san,
          uci: `${move.from}${move.to}${move.promotion ?? ''}`,
          from: move.from,
          to: move.to,
          fen: nextFen,
          captured: move.captured,
          isCheck: inCheck,
          isCheckmate: chess.isCheckmate(),
          evalScore: quickHeuristic.centipawns,
          mateIn: quickHeuristic.mateIn,
        };

        setHistory((prev) => [...prev, baseEntry]);
        setLiveFen(nextFen);
        setViewPly(null);
        setArrows([]);
        setHighlights([]);

        if (endState.type !== 'ongoing') {
          handleGameTermination(endState);
        }

        // Async Stockfish / AlphaBeta evaluation for EvalBar & Move Classification Badge
        setIsEvaluating(true);
        chessEngine
          .analyzePosition(nextFen, { depth: 10, movetimeMs: 520, skillLevel: 20 })
          .then((evalAfter) => {
            if (matchIdRef.current !== currentMatchId) return;

            lastEvalRef.current = evalAfter;
            const formattedEval = engineAnalysisToEvalResult(evalAfter);
            setLiveEval(formattedEval);

            const classification = classifyPlayedMove({
              fenBefore,
              fenAfter: nextFen,
              move,
              ply: nextPly,
              evalBefore,
              evalAfter,
              prevMoveWasError: prevWasError,
            });

            setHistory((prev) =>
              prev.map((item) =>
                item.ply === nextPly
                  ? {
                      ...item,
                      evalScore: evalAfter.evalCp,
                      mateIn: evalAfter.mateIn,
                      bestMoveBefore: evalBefore.bestMove,
                      classification,
                    }
                  : item
              )
            );

            // Dynamic Bot Speech Reactions
            if (gameMode === 'bot' && endState.type === 'ongoing') {
              const botColor: Color = playerColor === 'w' ? 'b' : 'w';
              if (move.color === botColor && move.captured && ['q', 'r', 'b', 'n'].includes(move.captured)) {
                setBotSpeech(pickQuote(selectedChampion.quotes.capture));
              } else if (move.color === playerColor) {
                if (
                  classification.type === 'blunder' ||
                  classification.type === 'missed-win'
                ) {
                  setBotSpeech(pickQuote(selectedChampion.quotes.playerBlunder));
                } else if (
                  classification.type === 'brilliant' ||
                  classification.type === 'great'
                ) {
                  setBotSpeech(pickQuote(selectedChampion.quotes.playerBrilliant));
                }
              }
            }
          })
          .finally(() => {
            if (matchIdRef.current === currentMatchId) {
              setIsEvaluating(false);
            }
          });

        return true;
      } catch {
        return false;
      }
    },
    [
      termination.type,
      evaluateGameEnd,
      soundEnabled,
      hapticsEnabled,
      currentTc.id,
      currentTc.incrementMs,
      clockRunning,
      history,
      handleGameTermination,
      gameMode,
      playerColor,
      selectedChampion,
    ]
  );

  // Bot Turn Effect (Book + Stockfish/AlphaBeta + Realistic Thinking Pace)
  useEffect(() => {
    if (gameMode !== 'bot' || isGameOver) return;
    const chess = gameRef.current;
    const botColor: Color = playerColor === 'w' ? 'b' : 'w';
    if (chess.turn() !== botColor) return;

    const currentMatchId = matchIdRef.current;
    const currentFen = chess.fen();
    let cancelled = false;

    setIsBotThinking(true);

    const runBotMove = async () => {
      const startTime = Date.now();
      const bookCandidate = getBookMoveForRepertoire(currentFen, selectedChampion.repertoire);

      let chosenUci = bookCandidate?.uci ?? '';

      if (!chosenUci) {
        const analysis = await chessEngine.analyzePosition(currentFen, {
          depth: selectedChampion.searchDepth,
          skillLevel: selectedChampion.skillLevel,
          movetimeMs: 950,
        });
        chosenUci = analysis.bestMove;
      }

      if (cancelled || matchIdRef.current !== currentMatchId) return;

      const minDelay = bookCandidate ? 650 : selectedChampion.thinkMinMs;
      const maxDelay = bookCandidate ? 1150 : selectedChampion.thinkMaxMs;
      const targetThinkMs = minDelay + Math.random() * (maxDelay - minDelay);
      const elapsed = Date.now() - startTime;
      const remainingWait = Math.max(80, targetThinkMs - elapsed);

      window.setTimeout(() => {
        if (cancelled || matchIdRef.current !== currentMatchId) return;
        setIsBotThinking(false);

        if (!chosenUci || chosenUci.length < 4) return;
        const from = chosenUci.slice(0, 2) as Square;
        const to = chosenUci.slice(2, 4) as Square;
        const promo =
          chosenUci.length >= 5
            ? (chosenUci[4] as Exclude<PieceSymbol, 'k' | 'p'>)
            : undefined;
        executeMove(from, to, promo);
      }, remainingWait);
    };

    runBotMove();

    return () => {
      cancelled = true;
    };
  }, [liveFen, gameMode, playerColor, selectedChampion, isGameOver, executeMove]);

  // Execute queued premove when turn returns
  useEffect(() => {
    if (!premove || isGameOver) return;
    const chess = gameRef.current;
    if (chess.turn() !== premove.color) return;

    const timer = window.setTimeout(() => {
      const executed = executeMove(premove.from, premove.to, premove.promotion);
      if (!executed) {
        setPremove(null);
      } else {
        setPremove(null);
      }
    }, 110);

    return () => window.clearTimeout(timer);
  }, [liveFen, premove, isGameOver, executeMove]);

  const handleSetPremove = useCallback(
    (next: PremoveData | null) => {
      if (next) playChessSound('premove', soundEnabled);
      setPremove(next);
    },
    [soundEnabled]
  );

  const resetGame = useCallback(
    (opts?: {
      tcId?: TimeControlId;
      mode?: 'pvp' | 'bot';
      champion?: ChampionBot;
      color?: Color;
      fen?: string;
    }) => {
      const nextTcId = opts?.tcId ?? timeControlId;
      const nextMode = opts?.mode ?? gameMode;
      const nextChamp = opts?.champion ?? selectedChampion;
      const nextColor = opts?.color ?? playerColor;
      const targetFen = opts?.fen ?? INITIAL_FEN;
      const tc = TIME_CONTROLS.find((t) => t.id === nextTcId) ?? TIME_CONTROLS[2];

      matchIdRef.current += 1;
      gameRef.current = new Chess(targetFen);
      lastEvalRef.current = {
        bestMove: 'e2e4',
        evalCp: 18,
        secondBestEvalCp: 12,
        mateIn: null,
        depth: 8,
        source: chessEngine.getSource(),
      };

      setStartFen(targetFen);
      setGameMode(nextMode);
      setSelectedChampion(nextChamp);
      setPlayerColor(nextColor);
      setFlipped(nextMode === 'bot' ? nextColor === 'b' : false);
      setTimeControlId(tc.id);
      setLiveFen(targetFen);
      setLiveEval(evaluatePosition(targetFen));
      setHistory([]);
      setViewPly(null);
      setWhiteTimeMs(tc.initialMs);
      setBlackTimeMs(tc.initialMs);
      setClockRunning(false);
      setClockPaused(false);
      setTermination({ type: 'ongoing' });
      setVictoryModalData(null);
      setIsBotThinking(false);
      setIsEvaluating(false);
      setArrows([]);
      setHighlights([]);
      setPremove(null);
      setShowTimePicker(false);

      if (nextMode === 'bot') {
        setBotSpeech(pickQuote(nextChamp.quotes.start));
      }
    },
    [timeControlId, gameMode, selectedChampion, playerColor]
  );

  useEffect(() => {
    if (!customStartFen) return;
    resetGame({ mode: 'bot', fen: customStartFen });
    onClearCustomStartFen();
  }, [customStartFen, resetGame, onClearCustomStartFen]);

  const sendCurrentMatchToAnalysis = useCallback(() => {
    const isBot = gameMode === 'bot';
    const whiteName = isBot
      ? playerColor === 'w'
        ? 'Tú'
        : selectedChampion.name
      : 'Blancas';
    const blackName = isBot
      ? playerColor === 'b'
        ? 'Tú'
        : selectedChampion.name
      : 'Negras';
    const whiteRating = isBot && playerColor === 'b' ? selectedChampion.peakElo : null;
    const blackRating = isBot && playerColor === 'w' ? selectedChampion.peakElo : null;

    onOpenAnalysis({
      id: `match-${Date.now()}`,
      title: isBot ? `Desafío vs ${selectedChampion.name}` : 'Partida Offline 2 Jugadores',
      whiteName,
      whiteRating,
      blackName,
      blackRating,
      initialFen: startFen,
      entries: history,
      sourceLabel: 'Partida Local',
    });
  }, [gameMode, playerColor, selectedChampion, startFen, history, onOpenAnalysis]);

  const handleToggleArrow = useCallback((arrow: TacticalArrow) => {
    setArrows((prev) => {
      const idx = prev.findIndex((a) => a.from === arrow.from && a.to === arrow.to);
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      return [...prev, arrow];
    });
  }, []);

  const handleToggleHighlight = useCallback((highlight: SquareHighlight) => {
    setHighlights((prev) => {
      const idx = prev.findIndex((h) => h.square === highlight.square);
      if (idx >= 0) {
        if (prev[idx].color === highlight.color) return prev.filter((_, i) => i !== idx);
        return prev.map((h, i) => (i === idx ? highlight : h));
      }
      return [...prev, highlight];
    });
  }, []);

  const topColor: Color = flipped ? 'w' : 'b';
  const bottomColor: Color = flipped ? 'b' : 'w';
  const botColor: Color = playerColor === 'w' ? 'b' : 'w';

  const terminationSummary = useMemo(() => {
    switch (termination.type) {
      case 'checkmate':
        return {
          title: 'Jaque Mate',
          subtitle: `Victoria para ${termination.winner === 'w' ? 'Blancas' : 'Negras'}`,
        };
      case 'timeout':
        return {
          title: 'Tiempo Agotado',
          subtitle: `Victoria por reloj para ${termination.winner === 'w' ? 'Blancas' : 'Negras'}`,
        };
      case 'stalemate':
        return { title: 'Tablas', subtitle: 'Empate por rey ahogado' };
      case 'threefold':
        return { title: 'Tablas', subtitle: 'Triple repetición de posición' };
      case 'insufficient':
        return { title: 'Tablas', subtitle: 'Material insuficiente para dar mate' };
      case 'fifty-move':
      case 'draw':
        return { title: 'Tablas', subtitle: 'Empate reglamentario' };
      default:
        return null;
    }
  }, [termination]);

  // Quick horizontal champion strip (first few popular picks + button to open all 23)
  const quickChampions = useMemo(
    () =>
      CHAMPIONS_LIST.filter((c) =>
        ['morphy', 'capablanca', 'tal', 'fischer', 'kasparov', 'carlsen', 'gukesh', 'sindarov'].includes(
          c.id
        )
      ),
    []
  );

  return (
    <div className="w-full max-w-6xl mx-auto px-1.5 sm:px-5 pt-1.5 pb-2">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,540px)_1fr] gap-2 sm:gap-5 items-start justify-center">
        {/* Left / Primary Zero-Scroll Mobile Column */}
        <div className="flex flex-col gap-1.5 w-full max-w-[540px] mx-auto">
          {/* Top Compact Mode & Coach Bar */}
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <div className="flex items-center gap-1 p-0.5 glass-card rounded-lg">
              <button
                type="button"
                onClick={() => {
                  if (gameMode !== 'bot') resetGame({ mode: 'bot' });
                  else setGalleryOpen(true);
                }}
                className={`h-7 px-2 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                  gameMode === 'bot'
                    ? 'bg-[#D4AF37]/20 text-[#D4AF37]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Crown className="w-3 h-3" />
                <span>{gameMode === 'bot' ? selectedChampion.shortName : 'Campeones'}</span>
              </button>
              <button
                type="button"
                onClick={() => resetGame({ mode: 'pvp' })}
                className={`h-7 px-2 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                  gameMode === 'pvp'
                    ? 'bg-[#10B981]/20 text-[#10B981]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>2J Offline</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              {gameMode === 'bot' && (
                <button
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className="h-8 px-2 rounded-lg glass-card text-[11px] font-medium text-[#D4AF37] hover:border-[#D4AF37]/60 transition-colors whitespace-nowrap"
                >
                  Desafiar (23)
                </button>
              )}

              <button
                type="button"
                onClick={() => setCoachEnabled((c) => !c)}
                className={`h-8 px-2 rounded-lg border text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                  coachEnabled
                    ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#10B981]'
                    : 'glass-card text-[#94A3B8] hover:text-white'
                }`}
                title="Modo Entrenador / Evaluación en vivo"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Entrenador</span>
              </button>
            </div>
          </div>

          {/* Dynamic Champion Speech Bubble (only in Bot mode) */}
          {gameMode === 'bot' && (
            <div className="glass-card rounded-xl px-2.5 py-1 flex items-center gap-2 min-h-[28px]">
              <MessageSquareQuote className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <p className="text-[11px] text-[#E2E8F0] truncate italic">
                “{botSpeech}”
              </p>
            </div>
          )}

          {/* Top Player Panel */}
          <PlayerPanel
            color={topColor}
            label={topColor === 'w' ? 'Blancas' : 'Negras'}
            champion={gameMode === 'bot' && topColor === botColor ? selectedChampion : null}
            isThinking={gameMode === 'bot' && topColor === botColor && isBotThinking}
            isActiveTurn={!isGameOver && displayedTurn === topColor}
            isClockRunning={clockRunning && !clockPaused && isLive}
            timeMs={topColor === 'w' ? whiteTimeMs : blackTimeMs}
            isUnlimited={currentTc.id === 'unlimited'}
            capturedPieces={topColor === 'w' ? captured.byWhite : captured.byBlack}
            materialAdvantage={
              topColor === 'w'
                ? Math.max(0, captured.whiteAdvantage)
                : Math.max(0, -captured.whiteAdvantage)
            }
            hasPremove={premove?.color === topColor}
          />

          {/* Full-Width Mobile Board + Slim Vertical Eval Bar */}
          <div className="w-full max-w-[min(100%,calc(100dvh-318px))] sm:max-w-[540px] mx-auto">
            <div className="relative flex items-stretch gap-1 sm:gap-2">
              <div className="self-stretch flex">
                <EvalBar evaluation={displayedEval} flipped={flipped} visible={showEvalBar} />
              </div>

              <div className="relative flex-1 min-w-0">
                <ChessBoard
                  fen={displayedFen}
                  flipped={flipped}
                  isLive={isLive}
                  isGameOver={isGameOver}
                  lockedColor={gameMode === 'bot' ? playerColor : null}
                  lastMove={displayedLastMove}
                  moveBadge={displayedBadge}
                  arrowMode={arrowMode}
                  activeArrowColor={activeArrowColor}
                  arrows={arrows}
                  highlights={highlights}
                  premove={premove}
                  onMove={executeMove}
                  onSetPremove={handleSetPremove}
                  onToggleArrow={handleToggleArrow}
                  onToggleHighlight={handleToggleHighlight}
                  onClearDrawings={() => {
                    setArrows([]);
                    setHighlights([]);
                  }}
                />

                {/* Standard Game Over Glass Overlay (when NOT victory vs Champion, which shows VictoryModal) */}
                {terminationSummary && !victoryModalData && (
                  <div className="absolute inset-0 z-40 bg-[#0F1115]/75 backdrop-blur-sm rounded-lg flex items-center justify-center p-4">
                    <div className="glass-surface-elevated rounded-2xl p-4 w-full max-w-[290px] text-center shadow-2xl">
                      <p className="text-xs font-medium text-[#D4AF37] mb-1">Partida finalizada</p>
                      <h2 className="font-display text-xl font-bold text-white">
                        {terminationSummary.title}
                      </h2>
                      <p className="text-xs text-[#94A3B8] mt-1 mb-3.5">
                        {terminationSummary.subtitle}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={sendCurrentMatchToAnalysis}
                          className="min-h-[40px] rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 transition-colors"
                        >
                          Analizar
                        </button>
                        <button
                          type="button"
                          onClick={() => resetGame()}
                          className="min-h-[40px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs transition-colors"
                        >
                          Nueva partida
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Player Panel */}
          <PlayerPanel
            color={bottomColor}
            label={bottomColor === 'w' ? (gameMode === 'bot' ? 'Tú (Blancas)' : 'Blancas') : gameMode === 'bot' ? 'Tú (Negras)' : 'Negras'}
            champion={gameMode === 'bot' && bottomColor === botColor ? selectedChampion : null}
            isThinking={gameMode === 'bot' && bottomColor === botColor && isBotThinking}
            isActiveTurn={!isGameOver && displayedTurn === bottomColor}
            isClockRunning={clockRunning && !clockPaused && isLive}
            timeMs={bottomColor === 'w' ? whiteTimeMs : blackTimeMs}
            isUnlimited={currentTc.id === 'unlimited'}
            capturedPieces={bottomColor === 'w' ? captured.byWhite : captured.byBlack}
            materialAdvantage={
              bottomColor === 'w'
                ? Math.max(0, captured.whiteAdvantage)
                : Math.max(0, -captured.whiteAdvantage)
            }
            hasPremove={premove?.color === bottomColor}
          />

          {/* Compact Coach Explanation Panel */}
          <CoachPanel
            visible={coachEnabled}
            entry={activeEntry}
            isReviewMode={isReviewMode}
            isEvaluating={isEvaluating}
          />

          {/* Compact Action Toolbar */}
          <div className="glass-card rounded-xl px-1.5 py-1 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 overflow-x-auto thin-scrollbar">
              <button
                type="button"
                onClick={() => setShowEvalBar((v) => !v)}
                className={`h-8 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
                  showEvalBar
                    ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                    : 'bg-[#0F1115]/50 border-[#2A2F3D] text-[#94A3B8]'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>Eval</span>
              </button>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="h-8 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 bg-[#0F1115]/50 border border-[#2A2F3D] text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Girar</span>
              </button>

              <button
                type="button"
                onClick={() => setArrowMode((a) => !a)}
                className={`h-8 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
                  arrowMode
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37]/70 text-[#D4AF37]'
                    : 'bg-[#0F1115]/50 border-[#2A2F3D] text-[#CBD5E1]'
                }`}
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Flechas</span>
              </button>

              {arrowMode &&
                (['green', 'red', 'yellow'] as const).map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => setActiveArrowColor(cid)}
                    aria-label={`Color de flecha ${cid}`}
                    className={`w-6 h-6 rounded-md flex items-center justify-center border shrink-0 ${
                      activeArrowColor === cid ? 'border-white' : 'border-[#2A2F3D] opacity-65'
                    }`}
                  >
                    <span
                      className={`w-3 h-3 rounded-sm ${
                        cid === 'green'
                          ? 'bg-[#10B981]'
                          : cid === 'red'
                            ? 'bg-red-500'
                            : 'bg-[#D4AF37]'
                      }`}
                    />
                  </button>
                ))}

              {(arrows.length > 0 || highlights.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setArrows([]);
                    setHighlights([]);
                  }}
                  className="h-8 px-1.5 rounded-lg text-[#94A3B8] hover:text-white shrink-0"
                  aria-label="Limpiar flechas"
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowTimePicker((s) => !s)}
                className={`h-8 px-2 rounded-lg text-[11px] font-mono-tabular font-medium flex items-center gap-1 border whitespace-nowrap ${
                  showTimePicker
                    ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#10B981]'
                    : 'bg-[#0F1115]/50 border-[#2A2F3D] text-[#CBD5E1]'
                }`}
              >
                <Timer className="w-3 h-3" />
                <span>{currentTc.label}</span>
              </button>

              {clockRunning && !isGameOver && currentTc.id !== 'unlimited' && (
                <button
                  type="button"
                  onClick={() => setClockPaused((p) => !p)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#0F1115]/50 border border-[#2A2F3D] text-[#CBD5E1]"
                  aria-label={clockPaused ? 'Reanudar reloj' : 'Pausar reloj'}
                >
                  {clockPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              )}

              <button
                type="button"
                onClick={() => resetGame()}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#0F1115]/50 border border-[#2A2F3D] text-[#CBD5E1] hover:text-white"
                aria-label="Nueva partida"
                title="Nueva partida"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {showTimePicker && (
            <div className="glass-card rounded-xl p-2.5 grid grid-cols-5 gap-1.5">
              {TIME_CONTROLS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  onClick={() => resetGame({ tcId: tc.id })}
                  className={`py-1.5 px-1 rounded-lg border text-center flex flex-col items-center justify-center ${
                    timeControlId === tc.id
                      ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                      : 'bg-[#0F1115]/60 border-[#2A2F3D] text-[#E2E8F0]'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] font-semibold">{tc.label}</span>
                  <span className="text-[9px] text-[#94A3B8]">{tc.category}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right / Secondary Column (Desktop beside board, compact strip on mobile) */}
        <div className="flex flex-col gap-2.5 w-full max-w-[540px] mx-auto lg:max-w-none">
          {/* Move History */}
          <MoveHistory
            history={history}
            activePly={activePly}
            showBadges={showCoachUI}
            onSelectPly={(ply) => setViewPly(ply === history.length ? null : ply)}
          />

          {/* Horizontal Quick Challenge Strip ("Desafiar a la Historia") */}
          <div className="glass-card rounded-xl p-2.5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="text-xs font-semibold text-white">Desafiar a la Historia</span>
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="text-[11px] font-medium text-[#10B981] hover:underline"
              >
                Ver los 23
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto thin-scrollbar pb-0.5">
              {quickChampions.map((champ) => {
                const active = gameMode === 'bot' && selectedChampion.id === champ.id;
                const defeated = defeatedIds.includes(champ.id);
                return (
                  <button
                    key={champ.id}
                    type="button"
                    onClick={() =>
                      resetGame({ mode: 'bot', champion: champ, color: playerColor })
                    }
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                      active
                        ? 'bg-[#10B981]/15 border-[#10B981]'
                        : 'bg-[#0F1115]/70 border-[#2A2F3D] hover:border-[#D4AF37]/60'
                    }`}
                  >
                    <span className="font-display text-xs font-bold text-[#D4AF37]">
                      {champ.monogram}
                    </span>
                    <div className="leading-tight">
                      <p className="text-[11px] font-semibold text-white whitespace-nowrap">
                        {champ.shortName}
                        {defeated ? ' ✓' : ''}
                      </p>
                      <p className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        {champ.peakElo}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Champions Gallery Sheet / Modal */}
      <ChampionsGallery
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        selectedChampionId={gameMode === 'bot' ? selectedChampion.id : null}
        defeatedIds={defeatedIds}
        onSelectChampion={(champion, color) => {
          resetGame({ mode: 'bot', champion, color });
        }}
      />

      {/* Celebratory Victory Modal */}
      {victoryModalData && (
        <VictoryModal
          champion={victoryModalData.champion}
          reasonLabel={victoryModalData.reasonLabel}
          movesCount={Math.ceil(history.length / 2)}
          newlyUnlocked={victoryModalData.newlyUnlocked}
          onAnalyze={() => {
            setVictoryModalData(null);
            sendCurrentMatchToAnalysis();
          }}
          onRematch={() => resetGame()}
          onChooseAnother={() => {
            setVictoryModalData(null);
            setGalleryOpen(true);
          }}
        />
      )}
    </div>
  );
};
