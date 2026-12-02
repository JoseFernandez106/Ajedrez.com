export type PlayerLevel = 'Principiante' | 'Intermedio' | 'Avanzado' | 'Maestro';

export type AuthMode = 'signed-out' | 'guest' | 'firebase';

export interface PlayerSkills {
  apertura: number;
  tactica: number;
  posicional: number;
  finales: number;
  tiempo: number;
}

export interface PlayerStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  puzzlesSolved: number;
  openingsPracticed: number;
}

export interface UserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  avatarDataUrl: string | null;
  country: string;
  bio: string;
  level: PlayerLevel;
  elo: number;
  proPreview: boolean;
  defeatedChampions: string[];
  skills: PlayerSkills;
  stats: PlayerStats;
}

export interface MistakePuzzleItem {
  id: string;
  sourceGameTitle: string;
  fenBefore: string;
  playedSan: string;
  bestMoveUci: string;
  badgeType: 'mistake' | 'blunder' | 'miss' | 'missed-win';
  moveNumber: number;
  color: 'w' | 'b';
  hintText: string;
  createdAt: string;
}

export interface SavedGameRecord {
  id: string;
  uid: string;
  title: string;
  pgn: string;
  result: string;
  accuracyWhite?: number;
  accuracyBlack?: number;
  mistakes: MistakePuzzleItem[];
  createdAt: string;
}

export type FriendRequestType = 'friend' | 'challenge';
export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  fromUsername: string;
  fromDisplayName: string;
  toUid: string;
  toUsername: string;
  toDisplayName: string;
  type: FriendRequestType;
  status: FriendRequestStatus;
  timeControl?: string;
  createdAt: string;
  updatedAt: string;
}
