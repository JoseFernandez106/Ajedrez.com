import type { Color } from 'chess.js';
import type { MoveBadgeType, MoveHistoryEntry } from './chess';

export type ExternalPlatform = 'chesscom' | 'lichess';

export interface PlayerRatings {
  bullet: number | null;
  blitz: number | null;
  rapid: number | null;
  classical: number | null;
}

export interface ExternalPlayerProfile {
  platform: ExternalPlatform;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  title: string | null;
  country: string | null;
  ratings: PlayerRatings;
}

export interface ImportedGameSummary {
  id: string;
  platform: ExternalPlatform;
  whiteName: string;
  whiteRating: number | null;
  blackName: string;
  blackRating: number | null;
  result: '1-0' | '0-1' | '1/2-1/2';
  userColor: Color;
  userOutcome: 'win' | 'loss' | 'draw';
  speed: string;
  playedAt: string;
  pgn: string;
}

export interface AnalysisLoadPayload {
  id: string;
  title: string;
  whiteName: string;
  whiteRating: number | null;
  blackName: string;
  blackRating: number | null;
  initialFen?: string;
  pgn?: string;
  entries?: MoveHistoryEntry[];
  sourceLabel: string;
}

export interface AccuracyBreakdown {
  whiteOverall: number;
  blackOverall: number;
  performanceElo: {
    white: number;
    black: number;
  };
  phases: {
    opening: { white: number | null; black: number | null };
    middlegame: { white: number | null; black: number | null };
    endgame: { white: number | null; black: number | null };
  };
  counts: {
    white: Record<MoveBadgeType, number>;
    black: Record<MoveBadgeType, number>;
  };
}

export interface KeyMoment {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  fenBefore: string;
  bestMoveUci: string;
  evalSwingCp: number;
  promptText: string;
  solved: boolean;
}

export interface CoachChatMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  source?: 'gemini' | 'offline';
}
