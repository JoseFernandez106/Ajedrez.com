import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowLeft,
  BarChart2,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Globe,
  GraduationCap,
  Handshake,
  MessageSquareQuote,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sliders,
  Sparkles,
  Timer,
  Trophy,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { CHAMPIONS_LIST, getChampionById } from '../data/champions';
import { getBookMoveForChampion, normalizeFenKey } from '../data/openingBook';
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
import type { UserProfile } from '../types/profile';
import { playChessSound, triggerHaptic } from '../utils/audio';
import { computeCapturedMaterial, evaluatePosition } from '../utils/evaluation';
import { hasActiveProPlan } from '../utils/proCustomization';
import { BoardToolsBar } from './BoardToolsBar';
import { ChampionAvatar } from './ChampionAvatar';
import { ChampionsGallery } from './ChampionsGallery';
import { ChessBoard } from './ChessBoard';
import { CoachPanel } from './CoachPanel';
import { EvalBar } from './EvalBar';
import { MoveHistory } from './MoveHistory';
import { PlayerPanel } from './PlayerPanel';
import {
  CustomMatchModal,
  FriendRoomModal,
  TournamentsModal,
} from './PlayHubModals';
import { VictoryModal } from './VictoryModal';

const TIME_CONTROLS: TimeControlOption[] = [
  { id: '1+0', label: '1+0', initialMs: 60_000, incrementMs: 0, category: 'Bala' },
  { id: '3+2', label: '3+2', initialMs: 180_000, incrementMs: 2_000, category: 'Blitz' },
  { id: '5+0', label: '5+0', initialMs: 300_000, incrementMs: 0, category: 'Blitz' },
  { id: '10+0', label: '10+0', initialMs: 600_000, incrementMs: 0, category: 'Rápida' },
  { id: '30+0', label: '30+0', initialMs: 1_800_000, incrementMs: 0, category: 'Clásica' },
  { id: 'unlimited', label: 'Sin Reloj', initialMs: 0, incrementMs: 0, category: 'Libre' },
];

const ONLINE_PRESETS: { id: TimeControlId; title: string; subtitle: string; badge: string }[] = [
  { id: '1+0', title: 'Bala', subtitle: '1+0 min', badge: 'Ultra rápido' },
  { id: '3+2', title: 'Blitz', subtitle: '3+2 min', badge: 'Popular' },
  { id: '10+0', title: 'Rápida', subtitle: '10+0 min', badge: 'Equilibrada' },
  { id: '30+0', title: 'Clásica', subtitle: '30+0 min', badge: 'Torneo' },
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
  preferredCoachId?: string;
  userElo?: number;
  userProfile?: UserProfile;
  onUnlockChampion: (championId: string) => boolean;
  customStartFen: string | null;
  onClearCustomStartFen: () => void;
  onOpenAnalysis: (payload: import('../types/analysis').AnalysisLoadPayload) => void;
  onMatchFinished?: (summary: MatchFinishSummary) => void;
}

type MatchKind = 'online' | 'bot' | 'pvp' | 'coach' | 'friend-room';

export const PlayView: React.FC<PlayViewProps> = ({
  soundEnabled,
  hapticsEnabled,
  defeatedIds,
  preferredCoachId = 'fischer',
  userElo = 1350,
  userProfile,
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

  // Hub vs Tablero activo
  const [showHub, setShowHub] = useState<boolean>(true);
  const [selectedOnlineTc, setSelectedOnlineTc] = useState<TimeControlId>('3+2');
  const [matchKind, setMatchKind] = useState<MatchKind>('bot');
  const [spectatorView, setSpectatorView] = useState<boolean>(false);
  const [sessionLabel, setSessionLabel] = useState<string>('');

  // Modales del Hub
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);
  const [friendModalOpen, setFriendModalOpen] = useState<boolean>(false);
  const [tournamentsModalOpen, setTournamentsModalOpen] = useState<boolean>(false);
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);

  const [gameMode, setGameMode] = useState<'pvp' | 'bot'>('bot');
  const [selectedChampion, setSelectedChampion] = useState<ChampionBot>(
    () => CHAMPIONS_LIST.find((c) => c.id === 'david') ?? CHAMPIONS_LIST[0]
  );
  const [playerColor, setPlayerColor] = useState<Color>('w');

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
    pickQuote((CHAMPIONS_LIST.find((c) => c.id === 'david') ?? CHAMPIONS_LIST[0]).quotes.start)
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
  const [premoves, setPremoves] = useState<PremoveData[]>([]);
  const [hintLoading, setHintLoading] = useState<boolean>(false);
  const [hintMessage, setHintMessage] = useState<string | null>(null);

  const [termination, setTermination] = useState<GameTermination>({ type: 'ongoing' });
  const [confirmAction, setConfirmAction] = useState<'resign' | 'draw' | null>(null);
  const [drawNotice, setDrawNotice] = useState<string | null>(null);
  const [matchEnteredKey, setMatchEnteredKey] = useState<number>(1);
  const [victoryModalData, setVictoryModalData] = useState<{
    champion: ChampionBot;
    reasonLabel: string;
    newlyUnlocked: boolean;
  } | null>(null);

  useEffect(() => {
    chessEngine.init().catch(() => {});
  }, []);

  const activePly = viewPly === null ? history.length : viewPly;
  const isLive = activePly === history.length;
  const isReviewMode = viewPly !== null || termination.type !== 'ongoing';

  // REGLA ESTRICTA ONLINE: Oculta barra de eval y signos de jugada en partida en línea salvo que esté en Modo Espectador
  const strictOnlineHidden = matchKind === 'online' && !spectatorView && termination.type === 'ongoing';
  const showCoachUI = !strictOnlineHidden && (coachEnabled || isReviewMode || spectatorView);
  const effectiveEvalBarVisible = strictOnlineHidden ? false : showEvalBar || spectatorView;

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

  const handleGameTermination = useCallback(
    (endState: GameTermination) => {
      setTermination(endState);
      setClockRunning(false);
      setIsBotThinking(false);
      setPremoves([]);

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

      if (gameMode === 'bot' && matchKind !== 'online') {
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
          matchKind === 'online'
            ? `Partida En Línea (${currentTc.label})`
            : gameMode === 'bot'
              ? `Desafío vs ${selectedChampion.name}`
              : 'Partida Offline 2 Jugadores';
        const oppElo = matchKind === 'online' ? userElo : gameMode === 'bot' ? selectedChampion.peakElo : 1400;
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
    [
      gameMode,
      matchKind,
      playerColor,
      selectedChampion,
      onUnlockChampion,
      onMatchFinished,
      startFen,
      currentTc.label,
      userElo,
    ]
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

        setIsEvaluating(true);
        chessEngine
          .analyzePosition(nextFen, { depth: 10, movetimeMs: 480, skillLevel: 20 })
          .then((evalAfter) => {
            if (matchIdRef.current !== currentMatchId) return;

            lastEvalRef.current = evalAfter;
            setLiveEval(engineAnalysisToEvalResult(evalAfter));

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

            if (gameMode === 'bot' && matchKind !== 'online' && endState.type === 'ongoing') {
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
      matchKind,
      playerColor,
      selectedChampion,
    ]
  );

  // Bot / Online Rival Turn Effect
  useEffect(() => {
    if (showHub || gameMode !== 'bot' || isGameOver) return;
    const chess = gameRef.current;
    const botColor: Color = playerColor === 'w' ? 'b' : 'w';
    if (chess.turn() !== botColor) return;

    const currentMatchId = matchIdRef.current;
    const currentFen = chess.fen();
    let cancelled = false;

    setIsBotThinking(true);

    const runBotMove = async () => {
      const startTime = Date.now();
      const movesUciHistory = chess
        .history({ verbose: true })
        .map((m) => `${m.from}${m.to}${m.promotion ?? ''}`);
      const positionHistory = [startFen, ...historyRef.current.map((h) => h.fen)].map(
        normalizeFenKey
      );
      const bookCandidate = getBookMoveForChampion(
        currentFen,
        selectedChampion.repertoire,
        selectedChampion.id,
        movesUciHistory.length
      );

      let chosenUci = bookCandidate?.uci ?? '';

      if (!chosenUci) {
        const analysis = await chessEngine.analyzePosition(currentFen, {
          depth: selectedChampion.searchDepth,
          skillLevel: selectedChampion.skillLevel,
          movetimeMs: selectedChampion.peakElo >= 2400 ? 1050 : 920,
          startFen,
          movesUciHistory,
          positionHistory,
          championElo: selectedChampion.peakElo,
        });
        chosenUci = analysis.bestMove;
      }

      if (cancelled || matchIdRef.current !== currentMatchId) return;

      const minDelay = bookCandidate ? 600 : selectedChampion.thinkMinMs;
      const maxDelay = bookCandidate ? 1100 : selectedChampion.thinkMaxMs;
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
  }, [showHub, liveFen, gameMode, playerColor, selectedChampion, isGameOver, executeMove]);

  // Execute queued multi-premoves sequentially
  useEffect(() => {
    if (premoves.length === 0 || isGameOver) return;
    const chess = gameRef.current;
    const nextPm = premoves[0];
    if (chess.turn() !== nextPm.color) return;

    const timer = window.setTimeout(() => {
      const ok = executeMove(nextPm.from, nextPm.to, nextPm.promotion);
      if (ok) {
        setPremoves((prev) => prev.slice(1));
      } else {
        // Rival changed plan or move became illegal: clear remaining premoves
        setPremoves([]);
      }
    }, 105);

    return () => window.clearTimeout(timer);
  }, [liveFen, premoves, isGameOver, executeMove]);

  const handleQueuePremove = useCallback(
    (next: PremoveData) => {
      playChessSound('premove', soundEnabled);
      setPremoves((prev) => (prev.length >= 6 ? prev : [...prev, next]));
    },
    [soundEnabled]
  );

  const handleClearPremoves = useCallback(() => {
    setPremoves([]);
  }, []);

  const resetGame = useCallback(
    (opts?: {
      tcId?: TimeControlId;
      mode?: 'pvp' | 'bot';
      kind?: MatchKind;
      champion?: ChampionBot;
      color?: Color;
      fen?: string;
      label?: string;
      enterBoard?: boolean;
    }) => {
      const nextTcId = opts?.tcId ?? timeControlId;
      const nextMode = opts?.mode ?? gameMode;
      const nextKind = opts?.kind ?? (nextMode === 'pvp' ? 'pvp' : 'bot');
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
      setMatchKind(nextKind);
      setSpectatorView(false);
      setSessionLabel(opts?.label ?? '');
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
      setConfirmAction(null);
      setDrawNotice(null);
      setMatchEnteredKey((k) => k + 1);
      setVictoryModalData(null);
      setIsBotThinking(false);
      setIsEvaluating(false);
      setArrows([]);
      setHighlights([]);
      setPremoves([]);
      setHintMessage(null);
      setShowTimePicker(false);

      if (opts?.enterBoard !== false) {
        setShowHub(false);
      }

      if (nextMode === 'bot') {
        setBotSpeech(pickQuote(nextChamp.quotes.start));
      }
    },
    [timeControlId, gameMode, selectedChampion, playerColor]
  );

  useEffect(() => {
    if (!customStartFen) return;
    resetGame({ mode: 'bot', kind: 'bot', fen: customStartFen, enterBoard: true });
    onClearCustomStartFen();
  }, [customStartFen, resetGame, onClearCustomStartFen]);

  const launchOnlineMatch = (tcId: TimeControlId, labelOverride?: string) => {
    const rivalPool = CHAMPIONS_LIST.filter((c) => c.peakElo <= Math.max(2620, userElo + 900));
    const matchedRival =
      rivalPool[Math.floor(Math.random() * rivalPool.length)] ?? CHAMPIONS_LIST[0];
    const color: Color = Math.random() < 0.5 ? 'w' : 'b';
    resetGame({
      mode: 'bot',
      kind: 'online',
      tcId,
      color,
      champion: matchedRival,
      label: labelOverride ?? `En Línea · ${tcId}`,
      enterBoard: true,
    });
  };

  const launchCoachMatch = () => {
    const coachBot =
      getChampionById(preferredCoachId) ??
      CHAMPIONS_LIST.find((c) => c.id === 'fischer') ??
      CHAMPIONS_LIST[0];
    setCoachEnabled(true);
    resetGame({
      mode: 'bot',
      kind: 'coach',
      champion: coachBot,
      tcId: '10+0',
      color: 'w',
      label: `Entrenamiento vs ${coachBot.name}`,
      enterBoard: true,
    });
  };

  const sendCurrentMatchToAnalysis = useCallback(() => {
    const isBot = gameMode === 'bot';
    const rivalName =
      matchKind === 'online' ? `Rival En Línea (${userElo})` : selectedChampion.name;
    const whiteName = isBot ? (playerColor === 'w' ? 'Tú' : rivalName) : 'Blancas';
    const blackName = isBot ? (playerColor === 'b' ? 'Tú' : rivalName) : 'Negras';
    const whiteRating = isBot
      ? playerColor === 'b'
        ? selectedChampion.peakElo
        : userElo
      : null;
    const blackRating = isBot
      ? playerColor === 'w'
        ? selectedChampion.peakElo
        : userElo
      : null;

    onOpenAnalysis({
      id: `match-${Date.now()}`,
      title: sessionLabel || (isBot ? `Desafío vs ${rivalName}` : 'Partida Offline 2 Jugadores'),
      whiteName,
      whiteRating,
      blackName,
      blackRating,
      initialFen: startFen,
      entries: history,
      sourceLabel: matchKind === 'online' ? 'En Línea' : 'Partida Local',
    });
  }, [gameMode, matchKind, userElo, selectedChampion, playerColor, sessionLabel, startFen, history, onOpenAnalysis]);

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

  const handleRequestCoachHint = useCallback(async () => {
    if (strictOnlineHidden || isGameOver) return;
    setHintLoading(true);
    try {
      const analysis = await chessEngine.analyzePosition(displayedFen, {
        depth: 12,
        movetimeMs: 420,
        skillLevel: 20,
      });
      const uci = analysis.bestMove;
      if (uci && uci.length >= 4) {
        const from = uci.slice(0, 2) as Square;
        const to = uci.slice(2, 4) as Square;
        setArrows((prev) => [
          ...prev.filter((a) => a.color !== 'blue'),
          { from, to, color: 'blue' },
        ]);
        const coachName =
          (getChampionById(preferredCoachId) ?? CHAMPIONS_LIST.find((c) => c.id === 'fischer'))
            ?.shortName ?? 'Entrenador';
        setHintMessage(
          `${coachName} sugiere jugar ${from} → ${to} (marcada con flecha azul).`
        );
      }
    } finally {
      setHintLoading(false);
    }
  }, [strictOnlineHidden, isGameOver, displayedFen, preferredCoachId]);

  const topColor: Color = flipped ? 'w' : 'b';
  const bottomColor: Color = flipped ? 'b' : 'w';
  const botColor: Color = playerColor === 'w' ? 'b' : 'w';
  const davidBot = getChampionById('david');
  const personalCoach =
    getChampionById(preferredCoachId) ?? CHAMPIONS_LIST.find((c) => c.id === 'fischer');

  const handleConfirmResign = useCallback(() => {
    if (isGameOver) return;
    setConfirmAction(null);
    playChessSound('gameEnd', soundEnabled);
    const activeTurn = gameRef.current.turn();
    const resigningColor: Color = gameMode === 'bot' ? playerColor : activeTurn;
    const winner: Color = resigningColor === 'w' ? 'b' : 'w';
    handleGameTermination({ type: 'resignation', winner });
  }, [isGameOver, soundEnabled, gameMode, playerColor, handleGameTermination]);

  const handleOfferDraw = useCallback(() => {
    if (isGameOver) return;
    if (gameMode === 'pvp') {
      setConfirmAction('draw');
      return;
    }

    // Contra bot u online: evalúa la ventaja desde el punto de vista del rival
    const cpWhite = lastEvalRef.current.evalCp ?? 0;
    const rivalColor: Color = playerColor === 'w' ? 'b' : 'w';
    const rivalAdvantageCp = rivalColor === 'w' ? cpWhite : -cpWhite;

    if (history.length < 6) {
      setDrawNotice('Aún es muy temprano para acordar tablas. Juega un poco más.');
      window.setTimeout(() => setDrawNotice(null), 3000);
      return;
    }

    if (rivalAdvantageCp > 140) {
      setDrawNotice(`${matchKind === 'online' ? 'El rival' : selectedChampion.shortName} rechazó las tablas: considera que tiene ventaja.`);
      if (matchKind !== 'online') {
        setBotSpeech('Mi posición es superior, sigamos jugando.');
      }
      window.setTimeout(() => setDrawNotice(null), 3200);
      return;
    }

    playChessSound('gameEnd', soundEnabled);
    setConfirmAction(null);
    setDrawNotice(null);
    handleGameTermination({ type: 'draw' });
  }, [isGameOver, gameMode, playerColor, history.length, matchKind, selectedChampion.shortName, soundEnabled, handleGameTermination]);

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
      case 'resignation':
        return {
          title: 'Rendición',
          subtitle: `Victoria por abandono para ${termination.winner === 'w' ? 'Blancas' : 'Negras'}`,
        };
      case 'stalemate':
        return { title: 'Tablas', subtitle: 'Empate por rey ahogado' };
      case 'threefold':
        return { title: 'Tablas', subtitle: 'Triple repetición de posición' };
      case 'insufficient':
        return { title: 'Tablas', subtitle: 'Material insuficiente para dar mate' };
      case 'fifty-move':
      case 'draw':
        return { title: 'Tablas', subtitle: 'Empate acordado o reglamentario' };
      default:
        return null;
    }
  }, [termination]);

  // HUB DE JUGAR (CUADRÍCULA PREMIUM DE MODOS)
  if (showHub) {
    return (
      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-10 space-y-4 animate-view-enter">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Jugar
            </h1>
            <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
              Elige un modo de juego competitivo, duelo contra maestros o partida local.
            </p>
          </div>
          {history.length > 0 && termination.type === 'ongoing' && (
            <button
              type="button"
              onClick={() => setShowHub(false)}
              className="min-h-[38px] px-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/50 text-[#10B981] text-xs font-semibold btn-micro whitespace-nowrap"
            >
              Reanudar partida
            </button>
          )}
        </div>

        {/* Tarjeta Principal: Jugar en Línea */}
        <section className="premium-card rounded-3xl p-4 sm:p-6 space-y-4 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#10B981]">
                <Globe className="w-4 h-4" />
                <span className="text-xs font-semibold tracking-wide">
                  Partida Competitiva · Modo Espectador incluido
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Jugar en Línea
              </h2>
              <p className="text-xs text-[#94A3B8] max-w-xl">
                Sin barra de evaluación ni pistas en juego real. Cambia a «Modo Espectador (Vista de Amigo)» cuando quieras observar con análisis en vivo.
              </p>
            </div>

            <button
              type="button"
              onClick={() => launchOnlineMatch(selectedOnlineTc)}
              className="min-h-[46px] px-5 rounded-2xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2 shadow-lg btn-micro shrink-0"
            >
              <Zap className="w-4 h-4" />
              <span>Jugar {selectedOnlineTc}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {ONLINE_PRESETS.map((preset) => {
              const selected = selectedOnlineTc === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedOnlineTc(preset.id)}
                  className={`p-3 rounded-2xl border text-left transition-all btn-micro ${
                    selected
                      ? 'bg-[#10B981]/15 border-[#10B981]'
                      : 'bg-[#0F1115]/75 border-[#2A2F3D] hover:border-[#3D455A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display text-sm font-bold text-white">
                      {preset.title}
                    </span>
                    <span className="text-[10px] font-medium text-[#D4AF37]">
                      {preset.badge}
                    </span>
                  </div>
                  <p className="font-mono-tabular text-xs text-[#94A3B8] mt-1">
                    {preset.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Cuadrícula de Modos Principales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Desafiar a los Bots (incluye David 2436) */}
          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className="premium-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#D4AF37]">
                  18 Campeones · Leyendas · David 2436
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">
                  Desafiar a los Bots
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                <Crown className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Enfrenta a Fischer, Kasparov, Carlsen, Morphy, Judit Polgár o al bot especial David (2436).
            </p>
          </button>

          {/* Reto Especial Bot David (Acceso rápido) */}
          {davidBot && (
            <button
              type="button"
              onClick={() =>
                resetGame({
                  mode: 'bot',
                  kind: 'bot',
                  champion: davidBot,
                  tcId: '5+0',
                  color: 'w',
                  label: 'Reto Especial · David (2436)',
                  enterBoard: true,
                })
              }
              className="premium-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3 border-[#10B981]/35"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-[#10B981]">
                    Reto del Creador · Elo 2436
                  </p>
                  <h3 className="font-display text-lg font-bold text-white mt-0.5">
                    Desafiar a David
                  </h3>
                </div>
                <ChampionAvatar
                  champion={davidBot}
                  size="sm"
                  defeated={defeatedIds.includes(davidBot.id)}
                />
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Estilo táctico agresivo con aperturas agudas y cálculo incisivo con Stockfish.
              </p>
            </button>
          )}

          {/* Jugar contra tu Entrenador */}
          <button
            type="button"
            onClick={launchCoachMatch}
            className="premium-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#10B981]">
                  {personalCoach?.name ?? 'Entrenador Maestro'}
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">
                  Contra tu Entrenador
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#10B981] shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Partida formativa frente al campeón elegido en tu perfil con comentarios en vivo.
            </p>
          </button>

          {/* Torneos */}
          <button
            type="button"
            onClick={() => setTournamentsModalOpen(true)}
            className="premium-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#D4AF37]">
                  Arenas Online y Copas Offline
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">
                  Torneos
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Inscríbete en arenas Blitz/Rápidas o compite en eliminatorias contra los Campeones.
            </p>
          </button>

          {/* Jugar con un Amigo */}
          <button
            type="button"
            onClick={() => setFriendModalOpen(true)}
            className="premium-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#60A5FA]">
                  WhatsApp · Telegram · Facebook
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">
                  Jugar con un Amigo
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#60A5FA]/15 border border-[#60A5FA]/40 flex items-center justify-center text-[#60A5FA] shrink-0">
                <Share2 className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Genera un código de sala privado y envía tu invitación al instante por redes.
            </p>
          </button>

          {/* Partida Personalizada */}
          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="premium-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#CBD5E1]">
                  Color · Ritmo · Oponente
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">
                  Partida Personalizada
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-[#2A2F3D] flex items-center justify-center text-[#E2E8F0] shrink-0">
                <Sliders className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Configura controles Bala, Blitz, Rápida, Clásica 30+0 o juega sin reloj.
            </p>
          </button>
        </div>

        {/* Botón ancho: 2 Jugadores Offline con Reloj */}
        <button
          type="button"
          onClick={() =>
            resetGame({
              mode: 'pvp',
              kind: 'pvp',
              tcId: '5+0',
              label: '2 Jugadores Offline con Reloj',
              enterBoard: true,
            })
          }
          className="w-full premium-card-interactive rounded-2xl p-4 flex items-center justify-between gap-4 text-left"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#10B981] shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-white">
                2 Jugadores Offline con Reloj
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Tablero frente a frente en el mismo dispositivo con reloj de torneo.
              </p>
            </div>
          </div>
          <Clock className="w-5 h-5 text-[#94A3B8] shrink-0" />
        </button>

        {/* Modales */}
        <ChampionsGallery
          open={galleryOpen}
          onClose={() => setGalleryOpen(false)}
          selectedChampionId={selectedChampion.id}
          defeatedIds={defeatedIds}
          onSelectChampion={(champ, color) =>
            resetGame({
              mode: 'bot',
              kind: 'bot',
              champion: champ,
              color,
              label: `Desafío vs ${champ.name}`,
              enterBoard: true,
            })
          }
        />

        <FriendRoomModal
          open={friendModalOpen}
          onClose={() => setFriendModalOpen(false)}
          onStartRoomMatch={(code, tcId) =>
            resetGame({
              mode: 'pvp',
              kind: 'friend-room',
              tcId,
              label: `Sala Amigo ${code}`,
              enterBoard: true,
            })
          }
        />

        <TournamentsModal
          open={tournamentsModalOpen}
          onClose={() => setTournamentsModalOpen(false)}
          onJoinOnlineTournament={(title, tcId) => launchOnlineMatch(tcId, title)}
          onStartBotTournament={(bot, title, tcId) =>
            resetGame({
              mode: 'bot',
              kind: 'bot',
              champion: bot,
              tcId,
              color: 'w',
              label: title,
              enterBoard: true,
            })
          }
        />

        <CustomMatchModal
          open={customModalOpen}
          onClose={() => setCustomModalOpen(false)}
          onLaunch={({ mode, tcId, color, botId }) => {
            const bot = getChampionById(botId) ?? selectedChampion;
            resetGame({
              mode,
              kind: mode === 'bot' ? 'bot' : 'pvp',
              tcId,
              color,
              champion: bot,
              label: mode === 'bot' ? `Personalizada vs ${bot.name}` : 'Personalizada 2J',
              enterBoard: true,
            });
          }}
        />
      </div>
    );
  }

  // TABLERO ACTIVO (COMPACTO Y CERO SCROLL EN MÓVIL)
  return (
    <div className="w-full max-w-6xl mx-auto px-1.5 sm:px-5 pt-1.5 pb-2 animate-view-enter">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,540px)_1fr] gap-2 sm:gap-5 items-start justify-center">
        {/* Columna principal del tablero */}
        <div className="flex flex-col gap-1.5 w-full max-w-[540px] mx-auto">
          {/* Barra superior compacta */}
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setShowHub(true)}
                className="h-8 px-2.5 rounded-xl glass-card text-[11px] font-semibold text-[#CBD5E1] hover:text-white flex items-center gap-1 btn-micro shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Modos</span>
              </button>

              {sessionLabel && (
                <span className="text-[11px] font-medium text-[#D4AF37] truncate">
                  {sessionLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {matchKind === 'online' ? (
                <button
                  type="button"
                  onClick={() => setSpectatorView((v) => !v)}
                  className={`h-8 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 btn-micro whitespace-nowrap ${
                    spectatorView
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#FDE68A]'
                      : 'glass-card text-[#10B981] border-[#10B981]/50'
                  }`}
                >
                  {spectatorView ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>
                    {spectatorView ? 'Salir Espectador' : 'Modo Espectador'}
                  </span>
                </button>
              ) : (
                <>
                  {gameMode === 'bot' && (
                    <button
                      type="button"
                      onClick={() => setGalleryOpen(true)}
                      className="h-8 px-2 rounded-xl glass-card text-[11px] font-medium text-[#D4AF37] hover:border-[#D4AF37]/60 transition-colors whitespace-nowrap"
                    >
                      Bots ({CHAMPIONS_LIST.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCoachEnabled((c) => !c)}
                    className={`h-8 px-2 rounded-xl border text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${
                      coachEnabled
                        ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#10B981]'
                        : 'glass-card text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">Entrenador</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Aviso de Modo Espectador (Vista de Amigo) */}
          {matchKind === 'online' && spectatorView && (
            <div className="rounded-xl px-3 py-1.5 bg-[#D4AF37]/12 border border-[#D4AF37]/40 flex items-center justify-between gap-2 text-[11px] text-[#FDE68A]">
              <span className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Vista de Amigo (Espectador): Stockfish y signos en vivo activos</span>
              </span>
            </div>
          )}

          {/* Burbuja de frase del Bot (solo en Bot/Coach offline, nunca en Online) */}
          {gameMode === 'bot' && matchKind !== 'online' && (
            <div className="glass-card rounded-xl px-2.5 py-1 flex items-center gap-2 min-h-[28px]">
              <MessageSquareQuote className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <p className="text-[11px] text-[#E2E8F0] truncate italic">
                “{botSpeech}”
              </p>
            </div>
          )}

          {/* Panel Jugador Superior */}
          <PlayerPanel
            key={`top-${matchEnteredKey}`}
            color={topColor}
            label={
              matchKind === 'online' && topColor === botColor
                ? 'Rival En Línea'
                : gameMode === 'bot' && topColor === playerColor
                  ? userProfile?.displayName ?? 'Tú'
                  : topColor === 'w'
                    ? 'Blancas'
                    : 'Negras'
            }
            champion={
              gameMode === 'bot' && matchKind !== 'online' && topColor === botColor
                ? selectedChampion
                : null
            }
            avatarDataUrl={
              gameMode === 'bot' && topColor === playerColor ? userProfile?.avatarDataUrl : null
            }
            countryCode={
              gameMode === 'bot' && topColor === playerColor
                ? userProfile?.country
                : matchKind === 'online' && topColor === botColor
                  ? selectedChampion.country
                  : undefined
            }
            playerElo={
              gameMode === 'bot' && topColor === playerColor
                ? userElo
                : matchKind === 'online' && topColor === botColor
                  ? userElo + 14
                  : undefined
            }
            fideTitle={gameMode === 'bot' && topColor === playerColor ? userProfile?.fideTitle : undefined}
            proActive={
              gameMode === 'bot' &&
              topColor === playerColor &&
              Boolean(userProfile && (userProfile.proPreview || hasActiveProPlan(userProfile)))
            }
            proCustomization={userProfile?.proCustomization}
            triumphEntrance={
              (matchKind === 'online' || matchKind === 'friend-room') &&
              Boolean(userProfile && (userProfile.proPreview || hasActiveProPlan(userProfile))) &&
              topColor === playerColor
            }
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
            hasPremove={premoves.some((pm) => pm.color === topColor)}
          />

          {/* Botón rápido Cancelar Premoves (X) cuando hay premoves encadenados */}
          {premoves.length > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 bg-amber-500/15 border border-amber-500/50 text-xs">
              <span className="text-amber-200 font-medium">
                {premoves.length} premove{premoves.length > 1 ? 's' : ''} en cola (
                {premoves.map((p, i) => `${i + 1}:${p.from}→${p.to}`).join(', ')})
              </span>
              <button
                type="button"
                onClick={handleClearPremoves}
                className="min-h-[30px] px-2.5 rounded-lg bg-red-500/20 hover:bg-red-500/35 border border-red-500/50 text-red-200 font-semibold text-[11px] flex items-center gap-1 shrink-0 btn-micro"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Cancelar Premoves ({premoves.length})</span>
              </button>
            </div>
          )}

          {/* Tablero Ancho Completo + Barra Vertical de Evaluación */}
          <div className="w-full max-w-[min(100%,calc(100dvh-318px))] sm:max-w-[540px] mx-auto">
            <div className="relative flex items-stretch gap-1 sm:gap-2">
              {effectiveEvalBarVisible && (
                <div className="self-stretch flex">
                  <EvalBar evaluation={displayedEval} flipped={flipped} visible={true} />
                </div>
              )}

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
                  premoves={premoves}
                  onMove={executeMove}
                  onQueuePremove={handleQueuePremove}
                  onClearPremoves={handleClearPremoves}
                  onToggleArrow={handleToggleArrow}
                  onToggleHighlight={handleToggleHighlight}
                  onClearDrawings={() => {
                    setArrows([]);
                    setHighlights([]);
                    setHintMessage(null);
                  }}
                />

                {terminationSummary && !victoryModalData && (
                  <div className="absolute inset-0 z-40 bg-[#0F1115]/82 backdrop-blur-sm rounded-lg flex items-center justify-center p-4">
                    <div className="premium-card rounded-2xl p-4 w-full max-w-[310px] text-center shadow-2xl space-y-3">
                      <div>
                        <p className="text-xs font-medium text-[#D4AF37] mb-1">Partida finalizada</p>
                        <h2 className="font-display text-xl font-bold text-white">
                          {terminationSummary.title}
                        </h2>
                        <p className="text-xs text-[#94A3B8] mt-1">
                          {terminationSummary.subtitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={sendCurrentMatchToAnalysis}
                        className="w-full min-h-[42px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-xs btn-micro"
                      >
                        Analizar partida actual
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => resetGame()}
                          className="min-h-[38px] rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs font-medium text-white hover:border-[#10B981]/60 btn-micro"
                        >
                          No, Revancha
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowHub(true)}
                          className="min-h-[38px] rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs font-medium text-[#94A3B8] hover:text-white btn-micro"
                        >
                          Salir a Modos
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Panel Jugador Inferior */}
          <PlayerPanel
            key={`bottom-${matchEnteredKey}`}
            color={bottomColor}
            label={
              matchKind === 'online' && bottomColor === botColor
                ? 'Rival En Línea'
                : gameMode === 'bot' && bottomColor === playerColor
                  ? userProfile?.displayName ?? (bottomColor === 'w' ? 'Tú (Blancas)' : 'Tú (Negras)')
                  : bottomColor === 'w'
                    ? 'Blancas'
                    : 'Negras'
            }
            champion={
              gameMode === 'bot' && matchKind !== 'online' && bottomColor === botColor
                ? selectedChampion
                : null
            }
            avatarDataUrl={
              gameMode === 'bot' && bottomColor === playerColor ? userProfile?.avatarDataUrl : null
            }
            countryCode={
              gameMode === 'bot' && bottomColor === playerColor
                ? userProfile?.country
                : matchKind === 'online' && bottomColor === botColor
                  ? selectedChampion.country
                  : undefined
            }
            playerElo={
              gameMode === 'bot' && bottomColor === playerColor
                ? userElo
                : matchKind === 'online' && bottomColor === botColor
                  ? userElo + 14
                  : undefined
            }
            fideTitle={gameMode === 'bot' && bottomColor === playerColor ? userProfile?.fideTitle : undefined}
            proActive={
              gameMode === 'bot' &&
              bottomColor === playerColor &&
              Boolean(userProfile && (userProfile.proPreview || hasActiveProPlan(userProfile)))
            }
            proCustomization={userProfile?.proCustomization}
            triumphEntrance={
              (matchKind === 'online' || matchKind === 'friend-room') &&
              Boolean(userProfile && (userProfile.proPreview || hasActiveProPlan(userProfile))) &&
              bottomColor === playerColor
            }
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
            hasPremove={premoves.some((pm) => pm.color === bottomColor)}
          />

          {/* Panel del Entrenador (Oculto en partida Online salvo Modo Espectador) */}
          {!strictOnlineHidden && (
            <CoachPanel
              visible={coachEnabled || spectatorView}
              entry={activeEntry}
              isReviewMode={isReviewMode || spectatorView}
              isEvaluating={isEvaluating}
            />
          )}

          {/* Herramientas de Flechas (4 colores), Voltear tablero y Pista azul del Entrenador */}
          <BoardToolsBar
            arrowMode={arrowMode}
            onToggleArrowMode={() => setArrowMode((a) => !a)}
            activeColor={activeArrowColor}
            onSelectColor={setActiveArrowColor}
            hasDrawings={arrows.length > 0 || highlights.length > 0}
            onClearDrawings={() => {
              setArrows([]);
              setHighlights([]);
              setHintMessage(null);
            }}
            onFlipBoard={() => setFlipped((f) => !f)}
            showHintButton={!strictOnlineHidden && !isGameOver}
            hintLoading={hintLoading}
            coachName={personalCoach?.shortName ?? 'Entrenador'}
            onRequestHint={handleRequestCoachHint}
            hintMessage={hintMessage}
          />

          {/* Avisos y Confirmación de Tablas / Rendición */}
          {drawNotice && (
            <div className="rounded-xl px-3 py-1.5 bg-[#0F1115]/85 border border-[#D4AF37]/45 text-[11px] text-[#FDE68A] text-center">
              {drawNotice}
            </div>
          )}

          {confirmAction && !isGameOver && (
            <div className="rounded-xl px-3 py-2 bg-[#181B22]/95 border border-[#D4AF37]/60 flex items-center justify-between gap-2 text-xs">
              <span className="text-white font-medium">
                {confirmAction === 'resign'
                  ? '¿Confirmar rendición en esta partida?'
                  : '¿Aceptar tablas mutuas ahora?'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-2.5 py-1 rounded-lg bg-[#0F1115] border border-[#2A2F3D] text-[#94A3B8] text-[11px]"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmAction === 'resign') {
                      handleConfirmResign();
                    } else {
                      playChessSound('gameEnd', soundEnabled);
                      setConfirmAction(null);
                      handleGameTermination({ type: 'draw' });
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-500/85 text-white font-bold text-[11px]"
                >
                  Sí, confirmar
                </button>
              </div>
            </div>
          )}

          {/* Barra inferior compacta de controles de partida */}
          <div className="glass-card rounded-xl px-1.5 py-1 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 overflow-x-auto thin-scrollbar">
              {!strictOnlineHidden && (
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
              )}

              {!isGameOver && (
                <>
                  <button
                    type="button"
                    onClick={handleOfferDraw}
                    className="h-8 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 bg-[#0F1115]/60 border border-[#2A2F3D] hover:border-[#D4AF37]/60 text-[#E2E8F0] whitespace-nowrap shrink-0 btn-micro"
                    title="Ofrecer tablas"
                  >
                    <Handshake className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Tablas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmAction('resign')}
                    className="h-8 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 bg-[#0F1115]/60 border border-[#2A2F3D] hover:border-red-500/60 text-red-300 whitespace-nowrap shrink-0 btn-micro"
                    title="Rendirse"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Rendirse</span>
                  </button>
                </>
              )}

              {isGameOver && (
                <button
                  type="button"
                  onClick={sendCurrentMatchToAnalysis}
                  className="h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 bg-[#10B981]/15 border border-[#10B981]/60 text-[#10B981] whitespace-nowrap shrink-0 btn-micro"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>Analizar partida</span>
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
            <div className="glass-card rounded-xl p-2.5 grid grid-cols-3 sm:grid-cols-6 gap-1.5">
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

        {/* Columna secundaria derecha */}
        <div className="flex flex-col gap-2.5 w-full max-w-[540px] mx-auto lg:max-w-none">
          <MoveHistory
            history={history}
            activePly={activePly}
            showBadges={showCoachUI}
            onSelectPly={(ply) => setViewPly(ply === history.length ? null : ply)}
          />

          {/* Acceso rápido a Bots y al Reto David 2436 */}
          <div className="glass-card rounded-xl p-2.5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="text-xs font-semibold text-white">Desafíos Rápidos</span>
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="text-[11px] font-medium text-[#10B981] hover:underline"
              >
                Ver los {CHAMPIONS_LIST.length}
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto thin-scrollbar pb-0.5">
              {CHAMPIONS_LIST.filter((c) =>
                ['david', 'morphy', 'fischer', 'kasparov', 'carlsen', 'gukesh', 'sindarov'].includes(
                  c.id
                )
              ).map((champ) => {
                const active = gameMode === 'bot' && matchKind !== 'online' && selectedChampion.id === champ.id;
                const defeated = defeatedIds.includes(champ.id);
                return (
                  <button
                    key={champ.id}
                    type="button"
                    onClick={() =>
                      resetGame({
                        mode: 'bot',
                        kind: 'bot',
                        champion: champ,
                        color: playerColor,
                        label: champ.id === 'david' ? 'Reto Especial · David' : `Desafío vs ${champ.name}`,
                        enterBoard: true,
                      })
                    }
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left transition-colors flex items-center gap-2 btn-micro ${
                      active
                        ? 'bg-[#10B981]/15 border-[#10B981]'
                        : 'bg-[#0F1115]/70 border-[#2A2F3D] hover:border-[#D4AF37]/60'
                    }`}
                  >
                    <ChampionAvatar champion={champ} size="sm" defeated={defeated} />
                    <div>
                      <p className="text-[11px] font-semibold text-white whitespace-nowrap">
                        {champ.shortName}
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

      {/* Galería completa de Bots (incluye David 2436) */}
      <ChampionsGallery
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        selectedChampionId={selectedChampion.id}
        defeatedIds={defeatedIds}
        onSelectChampion={(champ, color) =>
          resetGame({
            mode: 'bot',
            kind: 'bot',
            champion: champ,
            color,
            label: champ.id === 'david' ? 'Reto Especial · David' : `Desafío vs ${champ.name}`,
            enterBoard: true,
          })
        }
      />

      {/* Modal de Victoria con Partículas Doradas */}
      {victoryModalData && (
        <VictoryModal
          champion={victoryModalData.champion}
          reasonLabel={victoryModalData.reasonLabel}
          movesCount={Math.max(1, Math.ceil(history.length / 2))}
          newlyUnlocked={victoryModalData.newlyUnlocked}
          onAnalyze={sendCurrentMatchToAnalysis}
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
