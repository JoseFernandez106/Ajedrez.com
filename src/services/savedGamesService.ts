import { Chess } from 'chess.js';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { chessEngine } from '../engine/chessEngine';
import { auth, db, handleFirestoreError, isFirebaseConfigured, OperationType } from '../firebase';
import type { MoveHistoryEntry } from '../types/chess';
import type { MistakePuzzleItem, SavedGameRecord } from '../types/profile';

const SAVED_GAMES_KEY = 'ajedrez_saved_games_v1';
const INITIAL_FEN = new Chess().fen();

function loadLocalGames(): SavedGameRecord[] {
  try {
    const raw = localStorage.getItem(SAVED_GAMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function saveLocalGames(games: SavedGameRecord[]) {
  try {
    localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(games.slice(0, 30)));
  } catch {
    // Ignore quota errors
  }
}

export async function buildMistakesFromEntries(
  title: string,
  initialFen: string,
  entries: MoveHistoryEntry[]
): Promise<MistakePuzzleItem[]> {
  const mistakes: MistakePuzzleItem[] = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const badge = entry.classification?.type;
    if (
      badge !== 'mistake' &&
      badge !== 'blunder' &&
      badge !== 'miss' &&
      badge !== 'missed-win'
    ) {
      continue;
    }

    const fenBefore = i === 0 ? initialFen : entries[i - 1]?.fen ?? initialFen;
    let bestMoveUci = entry.bestMoveBefore ?? '';

    if (!bestMoveUci) {
      try {
        const analysis = await chessEngine.analyzePosition(fenBefore, {
          depth: 8,
          movetimeMs: 280,
          skillLevel: 20,
        });
        bestMoveUci = analysis.bestMove;
      } catch {
        bestMoveUci = '';
      }
    }

    if (!bestMoveUci || bestMoveUci.length < 4) continue;
    if (bestMoveUci.slice(0, 4) === entry.uci.slice(0, 4)) continue;

    const sideLabel = entry.color === 'w' ? 'Blancas' : 'Negras';
    const typeLabel =
      badge === 'blunder'
        ? 'Error grave (??)'
        : badge === 'missed-win'
          ? 'Victoria desaprovechada'
          : 'Error táctico (?)';

    mistakes.push({
      id: `err-${Date.now()}-${entry.ply}-${Math.random().toString(36).slice(2, 6)}`,
      sourceGameTitle: title,
      fenBefore,
      playedSan: entry.san,
      bestMoveUci,
      badgeType: badge,
      moveNumber: entry.moveNumber,
      color: entry.color,
      hintText: `${typeLabel} en jugada ${entry.moveNumber} (${sideLabel} jugaron ${entry.san}). Busca una respuesta mucho más precisa con ${bestMoveUci.slice(0, 2).toUpperCase()}.`,
      createdAt: new Date().toISOString(),
    });
  }

  return mistakes.slice(0, 12);
}

export function entriesToSimplePgn(initialFen: string, entries: MoveHistoryEntry[]): string {
  const chess = new Chess(initialFen === INITIAL_FEN ? undefined : initialFen);
  for (const e of entries) {
    try {
      chess.move(e.san);
    } catch {
      break;
    }
  }
  return chess.pgn();
}

export async function saveAnalyzedOrPlayedGame(params: {
  id?: string;
  uid: string;
  title: string;
  initialFen?: string;
  entries: MoveHistoryEntry[];
  pgn?: string;
  result: string;
  accuracyWhite?: number;
  accuracyBlack?: number;
}): Promise<SavedGameRecord> {
  const startFen = params.initialFen || INITIAL_FEN;
  const pgn = (params.pgn || entriesToSimplePgn(startFen, params.entries)).slice(0, 19500);
  const mistakes = await buildMistakesFromEntries(params.title, startFen, params.entries);

  const recordId = (params.id || `game_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);

  const record: SavedGameRecord = {
    id: recordId,
    uid: params.uid,
    title: params.title.slice(0, 115),
    pgn,
    result: params.result.slice(0, 14),
    accuracyWhite: params.accuracyWhite,
    accuracyBlack: params.accuracyBlack,
    mistakes,
    createdAt: new Date().toISOString(),
  };

  const local = loadLocalGames();
  const deduped = [record, ...local.filter((g) => g.id !== record.id)].slice(0, 30);
  saveLocalGames(deduped);

  if (
    isFirebaseConfigured &&
    db &&
    auth?.currentUser &&
    auth.currentUser.uid === params.uid &&
    auth.currentUser.emailVerified
  ) {
    const path = `users/${params.uid}/savedGames/${recordId}`;
    try {
      await setDoc(doc(db, 'users', params.uid, 'savedGames', recordId), {
        uid: params.uid,
        title: record.title,
        pgn: record.pgn,
        result: record.result,
        ...(typeof record.accuracyWhite === 'number' ? { accuracyWhite: record.accuracyWhite } : {}),
        ...(typeof record.accuracyBlack === 'number' ? { accuracyBlack: record.accuracyBlack } : {}),
        mistakes: record.mistakes,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return record;
}

export async function getSavedGames(uid?: string): Promise<SavedGameRecord[]> {
  const local = loadLocalGames();
  if (!isFirebaseConfigured || !db || !auth?.currentUser || !uid || auth.currentUser.uid !== uid) {
    return local;
  }

  const colPath = `users/${uid}/savedGames`;
  try {
    const q = query(
      collection(db, 'users', uid, 'savedGames'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    const cloud: SavedGameRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: data.uid,
        title: data.title,
        pgn: data.pgn,
        result: data.result,
        accuracyWhite: data.accuracyWhite,
        accuracyBlack: data.accuracyBlack,
        mistakes: Array.isArray(data.mistakes) ? data.mistakes : [],
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    });

    const mergedMap = new Map<string, SavedGameRecord>();
    for (const item of [...cloud, ...local]) {
      if (!mergedMap.has(item.id)) mergedMap.set(item.id, item);
    }
    const merged = Array.from(mergedMap.values()).slice(0, 30);
    saveLocalGames(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function extractMistakePuzzlesFromSavedGames(
  uid?: string
): Promise<MistakePuzzleItem[]> {
  const games = await getSavedGames(uid);
  const extracted: MistakePuzzleItem[] = [];
  for (const game of games) {
    for (const m of game.mistakes) {
      extracted.push(m);
    }
  }
  return extracted.slice(0, 24);
}
