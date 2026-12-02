import type { Color, PieceSymbol, Square } from 'chess.js';

export type NavTab = 'jugar' | 'aprender' | 'analizar' | 'perfil';

export type WallpaperPresetId = 'carbon-mate' | 'pizarra-oscura' | 'madera-ebano' | 'custom';

export interface WallpaperConfig {
  preset: WallpaperPresetId;
  customUrl: string | null;
  overlayOpacity: number;
}

export type TimeControlId = '1+0' | '3+2' | '5+0' | '10+0' | 'unlimited';

export interface TimeControlOption {
  id: TimeControlId;
  label: string;
  initialMs: number;
  incrementMs: number;
  category: string;
}

export type ArrowColor = 'green' | 'red' | 'yellow';

export interface TacticalArrow {
  from: Square;
  to: Square;
  color: ArrowColor;
}

export interface SquareHighlight {
  square: Square;
  color: ArrowColor;
}

export interface PremoveData {
  from: Square;
  to: Square;
  promotion?: Exclude<PieceSymbol, 'k' | 'p'>;
  color: Color;
}

export type MoveBadgeType =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'missed-win'
  | 'blunder';

export interface MoveClassification {
  type: MoveBadgeType;
  symbol: string;
  label: string;
  explanation: string;
  cpLoss: number;
}

export interface MoveHistoryEntry {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  fen: string;
  captured?: PieceSymbol;
  isCheck: boolean;
  isCheckmate: boolean;
  evalScore: number; // centipawns from White's perspective
  mateIn: number | null;
  bestMoveBefore?: string;
  classification?: MoveClassification;
}

export interface CapturedState {
  byWhite: PieceSymbol[];
  byBlack: PieceSymbol[];
  whiteAdvantage: number;
}

export interface EvaluationResult {
  centipawns: number;
  mateIn: number | null;
  displayText: string;
  whitePercent: number;
  depth?: number;
  source?: 'stockfish' | 'alphabeta' | 'heuristic';
}

export type GameTermination =
  | { type: 'ongoing' }
  | { type: 'checkmate'; winner: Color }
  | { type: 'timeout'; winner: Color }
  | { type: 'stalemate' }
  | { type: 'insufficient' }
  | { type: 'threefold' }
  | { type: 'fifty-move' }
  | { type: 'draw' };

export type ChampionCategory = 'champion' | 'legend';

export type PlayStyleTrait = 'tactical' | 'positional' | 'balanced' | 'romantic';

export type OpeningRepertoireId =
  | 'classical-e4'
  | 'open-romantic'
  | 'sicilian-sharp'
  | 'positional-d4'
  | 'universal-modern'
  | 'hypermodern-solid';

export interface ChampionBot {
  id: string;
  order: number;
  category: ChampionCategory;
  name: string;
  shortName: string;
  titleBadge: string; // e.g. "Campeón #11" or "Leyenda"
  era: string;
  country: string;
  peakElo: number;
  styleLabel: string;
  trait: PlayStyleTrait;
  repertoire: OpeningRepertoireId;
  searchDepth: number; // Stockfish depth target
  skillLevel: number; // 0..20 UCI Skill Level
  thinkMinMs: number;
  thinkMaxMs: number;
  frameTier: 'gold' | 'silver' | 'platinum';
  monogram: string;
  accentHex: string;
  quotes: {
    start: string[];
    capture: string[];
    playerBlunder: string[];
    playerBrilliant: string[];
    win: string[];
    lose: string[];
  };
}
