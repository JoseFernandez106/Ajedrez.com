export type PlayerLevel = 'Principiante' | 'Intermedio' | 'Avanzado' | 'Maestro';

export type AuthMode = 'signed-out' | 'guest' | 'firebase';

export type FideTitle =
  | 'Ninguno'
  | 'CM'
  | 'FM'
  | 'IM'
  | 'GM'
  | 'WCM'
  | 'WFM'
  | 'WIM'
  | 'WGM';

export type LeagueDivisionId =
  | 'madera'
  | 'bronce'
  | 'plata'
  | 'oro'
  | 'cristal'
  | 'elite'
  | 'campeon'
  | 'leyenda';

export type PrivacyScope = 'everyone' | 'friends' | 'nobody';

export interface PrivacySettings {
  anonymousMode: boolean;
  discoverableBy: PrivacyScope;
  friendRequestsFrom: PrivacyScope;
  clubInvitesFrom: PrivacyScope;
  showFriendsListTo: PrivacyScope;
  showActivityTo: PrivacyScope;
  allowCommentsFrom: PrivacyScope;
}

export type AntiCheatStatus =
  | 'clean'
  | 'monitoring'
  | 'suspended'
  | 'permanently_banned';

export interface AntiCheatState {
  status: AntiCheatStatus;
  suspiciousWinStreak: number;
  lastHighAccuracyPct: number;
  appealVerdict?: string;
  appealCoachName?: string;
  updatedAt?: string;
}

export interface PlayerRatings {
  bullet: number;
  blitz: number;
  rapid: number;
  classical: number;
  puzzles: number;
}

export interface PlayerLeagueState {
  divisionId: LeagueDivisionId;
  points: number;
  rank: number;
}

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

export type SubscriptionPlanId = 'none' | 'solo_insignia' | 'pro_mensual' | 'pro_anual';

export type AvatarFrameId =
  | 'none'
  | 'corona-dorada'
  | 'fuego-esmeralda'
  | 'maestro-clasico'
  | 'cristal-real'
  | 'relampago-tactico'
  | 'leyenda-anual';

export type ProfileBadgeId =
  | 'none'
  | 'corona-pro'
  | 'estrella-diamante'
  | 'rey-dorado'
  | 'llama-tactica';

export type NameEffectId =
  | 'none'
  | 'dorado-metalico'
  | 'brillo-esmeralda'
  | 'aura-elegante';

export type ProfileCardBgId =
  | 'default'
  | 'oro-imperial'
  | 'esmeralda-nocturna'
  | 'cristal-abismo'
  | 'ebano-torneo';

export interface ProCustomization {
  avatarFrame: AvatarFrameId;
  badge: ProfileBadgeId;
  nameEffect: NameEffectId;
  cardBackground: ProfileCardBgId;
}

export interface UserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  avatarDataUrl: string | null;
  country: string;
  department?: string;
  municipality?: string;
  fideTitle?: FideTitle;
  bio: string;
  level: PlayerLevel;
  elo: number;
  coachId?: string;
  onboardingCompleted?: boolean;
  proPreview: boolean;
  subscriptionPlan?: SubscriptionPlanId;
  subscriptionExpiresAt?: string | null;
  lastRedeemedCode?: string | null;
  proCustomization?: ProCustomization;
  accountCreatedAt?: string;
  profileViews?: number;
  friendsCount?: number;
  dailyStreak?: number;
  brilliantMovesCount?: number;
  ratings?: PlayerRatings;
  league?: PlayerLeagueState;
  privacy?: PrivacySettings;
  antiCheat?: AntiCheatState;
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

export interface ClubItem {
  id: string;
  name: string;
  description: string;
  emblem: 'crown' | 'shield' | 'knight' | 'flame' | 'trophy';
  accentHex: string;
  country: string;
  membersCount: number;
  avgElo: number;
  joined: boolean;
}

export interface ClubMessage {
  id: string;
  clubId: string;
  senderName: string;
  senderUsername: string;
  text: string;
  createdAt: string;
}

export interface DirectChatMessage {
  id: string;
  peerUid: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface RedeemCodeRecord {
  code: string;
  plan: Exclude<SubscriptionPlanId, 'none'>;
  used: boolean;
  usedBy: string | null;
  usedByUsername?: string | null;
  createdByEmail: string;
  createdAt: string;
  usedAt?: string | null;
}

export interface AdminUserIndexRecord {
  uid: string;
  usernameLower: string;
  displayName: string;
  emailLower: string;
  updatedAt: string;
}
