import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase';
import type {
  AuthMode,
  ClubItem,
  ClubMessage,
  DirectChatMessage,
  FriendRequestRecord,
  FriendRequestType,
  LeagueDivisionId,
  PlayerLevel,
  PlayerSkills,
  PrivacySettings,
  UserProfile,
} from '../types/profile';
import { DEFAULT_PRO_CUSTOMIZATION } from '../utils/proCustomization';

const LOCAL_PROFILE_KEY = 'ajedrez_user_profile_v1';
const LOCAL_AUTH_MODE_KEY = 'ajedrez_auth_mode_v1';
const LOCAL_REQUESTS_KEY = 'ajedrez_friend_requests_v1';
const LOCAL_CLUBS_KEY = 'ajedrez_clubs_v1';
const LOCAL_CLUB_MSGS_KEY = 'ajedrez_club_messages_v1';
const LOCAL_DIRECT_CHATS_KEY = 'ajedrez_direct_chats_v1';

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: 'ES', name: 'España', flag: '🇪🇸' },
  { code: 'CO', name: 'Colombia', flag: '🇨🇴' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'MX', name: 'México', flag: '🇲🇽' },
  { code: 'CL', name: 'Chile', flag: '🇨🇱' },
  { code: 'PE', name: 'Perú', flag: '🇵🇪' },
  { code: 'VE', name: 'Venezuela', flag: '🇻🇪' },
  { code: 'EC', name: 'Ecuador', flag: '🇪🇨' },
  { code: 'UY', name: 'Uruguay', flag: '🇺🇾' },
  { code: 'PY', name: 'Paraguay', flag: '🇵🇾' },
  { code: 'BO', name: 'Bolivia', flag: '🇧🇴' },
  { code: 'BR', name: 'Brasil', flag: '🇧🇷' },
  { code: 'CR', name: 'Costa Rica', flag: '🇨🇷' },
  { code: 'PA', name: 'Panamá', flag: '🇵🇦' },
  { code: 'CU', name: 'Cuba', flag: '🇨🇺' },
  { code: 'DO', name: 'República Dominicana', flag: '🇩🇴' },
  { code: 'PR', name: 'Puerto Rico', flag: '🇵🇷' },
  { code: 'GT', name: 'Guatemala', flag: '🇬🇹' },
  { code: 'HN', name: 'Honduras', flag: '🇭🇳' },
  { code: 'SV', name: 'El Salvador', flag: '🇸🇻' },
  { code: 'NI', name: 'Nicaragua', flag: '🇳🇮' },
  { code: 'US', name: 'Estados Unidos', flag: '🇺🇸' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'NO', name: 'Noruega', flag: '🇳🇴' },
  { code: 'UZ', name: 'Uzbekistán', flag: '🇺🇿' },
  { code: 'INTL', name: 'Internacional', flag: '🌐' },
];

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  anonymousMode: false,
  discoverableBy: 'everyone',
  friendRequestsFrom: 'everyone',
  clubInvitesFrom: 'everyone',
  showFriendsListTo: 'friends',
  showActivityTo: 'everyone',
  allowCommentsFrom: 'friends',
};

export function getCountryDisplay(code: string): CountryOption {
  return COUNTRY_OPTIONS.find((c) => c.code === code) ?? COUNTRY_OPTIONS[COUNTRY_OPTIONS.length - 1];
}

export function sanitizeUsername(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 20);
  return cleaned.length >= 3 ? cleaned : `jugador_${Math.floor(100 + Math.random() * 899)}`;
}

export function createDefaultProfile(uid = 'guest_local', defeated: string[] = []): UserProfile {
  return {
    uid,
    username: uid === 'guest_local' ? 'invitado_pro' : `maestro_${uid.slice(0, 6).toLowerCase()}`,
    usernameLower:
      uid === 'guest_local' ? 'invitado_pro' : `maestro_${uid.slice(0, 6).toLowerCase()}`,
    displayName: uid === 'guest_local' ? 'Jugador Invitado' : 'Ajedrecista',
    avatarDataUrl: null,
    country: 'CO',
    department: '',
    municipality: '',
    fideTitle: 'Ninguno',
    bio: 'Estudiando aperturas clásicas, cálculo táctico y finales teóricos.',
    level: 'Intermedio',
    elo: 1350,
    coachId: 'fischer',
    onboardingCompleted: false,
    // Modo Full Premium temporal para pruebas: todas las funciones desbloqueadas
    proPreview: true,
    subscriptionPlan: 'none',
    subscriptionExpiresAt: null,
    lastRedeemedCode: null,
    proCustomization: { ...DEFAULT_PRO_CUSTOMIZATION },
    accountCreatedAt: new Date().toISOString(),
    profileViews: 28,
    friendsCount: 3,
    dailyStreak: 5,
    brilliantMovesCount: 4,
    ratings: {
      bullet: 1290,
      blitz: 1350,
      rapid: 1410,
      classical: 1380,
      puzzles: 1520,
    },
    league: {
      divisionId: 'madera',
      points: 185,
      rank: 9,
    },
    privacy: { ...DEFAULT_PRIVACY_SETTINGS },
    antiCheat: {
      status: 'clean',
      suspiciousWinStreak: 0,
      lastHighAccuracyPct: 0,
    },
    defeatedChampions: defeated,
    skills: {
      apertura: 62,
      tactica: 58,
      posicional: 55,
      finales: 50,
      tiempo: 64,
    },
    stats: {
      gamesPlayed: 12,
      wins: 7,
      losses: 3,
      draws: 2,
      puzzlesSolved: 18,
      openingsPracticed: 6,
    },
  };
}

// Directorio base para modo Invitado Offline / pruebas sin nube
const OFFLINE_SAMPLE_PLAYERS: UserProfile[] = [
  {
    ...createDefaultProfile('club_valeria', ['steinitz', 'lasker', 'capablanca', 'morphy']),
    username: 'valeria_tactica',
    usernameLower: 'valeria_tactica',
    displayName: 'Valeria Mendoza',
    country: 'AR',
    bio: 'Especialista en Siciliana Najdorf y finales de torres.',
    level: 'Avanzado',
    elo: 1940,
    proPreview: true,
    skills: { apertura: 84, tactica: 88, posicional: 76, finales: 81, tiempo: 79 },
    stats: { gamesPlayed: 64, wins: 39, losses: 17, draws: 8, puzzlesSolved: 145, openingsPracticed: 22 },
  },
  {
    ...createDefaultProfile('club_mateo', ['steinitz', 'tal', 'anderssen']),
    username: 'mateo_gambito',
    usernameLower: 'mateo_gambito',
    displayName: 'Mateo Rojas',
    country: 'MX',
    bio: 'Amante de los sacrificios románticos en f7 y blitz 3+2.',
    level: 'Intermedio',
    elo: 1580,
    proPreview: false,
    skills: { apertura: 72, tactica: 79, posicional: 61, finales: 58, tiempo: 82 },
    stats: { gamesPlayed: 41, wins: 22, losses: 15, draws: 4, puzzlesSolved: 73, openingsPracticed: 14 },
  },
  {
    ...createDefaultProfile('club_sofia', ['fischer', 'karpov', 'kasparov', 'carlsen', 'judit']),
    username: 'sofia_gm_lab',
    usernameLower: 'sofia_gm_lab',
    displayName: 'Sofía Castillo',
    country: 'ES',
    bio: 'Preparación de repertorio ECO y técnica de Lucena/Philidor.',
    level: 'Maestro',
    elo: 2265,
    proPreview: true,
    skills: { apertura: 92, tactica: 89, posicional: 94, finales: 91, tiempo: 86 },
    stats: { gamesPlayed: 118, wins: 82, losses: 19, draws: 17, puzzlesSolved: 310, openingsPracticed: 46 },
  },
];

export function loadLocalProfile(fallbackDefeated: string[] = []): UserProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      const base = createDefaultProfile(parsed.uid ?? 'guest_local', fallbackDefeated);
      return {
        ...base,
        ...parsed,
        proPreview: parsed.proPreview ?? true,
        subscriptionPlan: parsed.subscriptionPlan ?? 'none',
        subscriptionExpiresAt: parsed.subscriptionExpiresAt ?? null,
        lastRedeemedCode: parsed.lastRedeemedCode ?? null,
        proCustomization: { ...DEFAULT_PRO_CUSTOMIZATION, ...(parsed.proCustomization ?? {}) },
        ratings: { ...base.ratings!, ...(parsed.ratings ?? {}) },
        league: { ...base.league!, ...(parsed.league ?? {}) },
        privacy: { ...DEFAULT_PRIVACY_SETTINGS, ...(parsed.privacy ?? {}) },
        antiCheat: { ...base.antiCheat!, ...(parsed.antiCheat ?? {}) },
        skills: { ...base.skills, ...(parsed.skills ?? {}) },
        stats: { ...base.stats, ...(parsed.stats ?? {}) },
        defeatedChampions: Array.from(
          new Set([...(parsed.defeatedChampions ?? []), ...fallbackDefeated])
        ),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return createDefaultProfile('guest_local', fallbackDefeated);
}

export function saveLocalProfile(profile: UserProfile) {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

export function getSavedAuthMode(): AuthMode {
  try {
    const mode = localStorage.getItem(LOCAL_AUTH_MODE_KEY);
    if (mode === 'guest' || mode === 'firebase') return mode;
  } catch {
    // Ignore
  }
  return 'signed-out';
}

export function setSavedAuthMode(mode: AuthMode) {
  try {
    localStorage.setItem(LOCAL_AUTH_MODE_KEY, mode);
  } catch {
    // Ignore
  }
}

export async function cropCircularAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el lienzo de recorte.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        ctx.restore();

        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Imagen no válida.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export function formatFirebaseAuthError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'El acceso con correo/contraseña aún no está habilitado en tu consola de Firebase (Authentication → Sign-in method). Usa Google o "Invitado Offline".';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'No existe una cuenta registrada con ese correo.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Ese correo ya está registrado. Prueba iniciar sesión.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Se cerró la ventana emergente antes de completar el inicio con Google.';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'Sin conexión a internet. Puedes usar el modo "Invitado Offline".';
  }
  return 'No se pudo completar la autenticación. Verifica tus datos o usa Invitado Offline.';
}

export async function loginWithGoogle(): Promise<User> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Firebase aún no está configurado en este proyecto. Usa "Invitado Offline" mientras se completan los permisos.'
    );
  }
  const cred = await signInWithPopup(auth, googleProvider);
  setSavedAuthMode('firebase');
  return cred.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Firebase aún no está configurado en este proyecto. Usa "Invitado Offline".'
    );
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  setSavedAuthMode('firebase');
  return cred.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Firebase aún no está configurado en este proyecto. Usa "Invitado Offline".'
    );
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 40) });
  }
  setSavedAuthMode('firebase');
  return cred.user;
}

export async function resetPasswordWithEmail(email: string): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase aún no está configurado.');
  }
  const clean = email.trim();
  if (!clean) {
    throw new Error('Escribe primero tu correo electrónico para recuperar tu contraseña.');
  }
  await sendPasswordResetEmail(auth, clean);
}

export async function logoutSession(): Promise<void> {
  setSavedAuthMode('signed-out');
  if (isFirebaseConfigured && auth?.currentUser) {
    await signOut(auth);
  }
}

export function subscribeFirebaseUser(callback: (user: User | null) => void): () => void {
  if (!isFirebaseConfigured || !auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function loadOrCreateCloudProfile(
  fbUser: User,
  localDefeated: string[]
): Promise<UserProfile> {
  const localFallback = loadLocalProfile(localDefeated);
  if (!isFirebaseConfigured || !db) return localFallback;

  const userPath = `users/${fbUser.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfile>;
      const base = createDefaultProfile(fbUser.uid, localDefeated);
      const merged: UserProfile = {
        ...base,
        ...data,
        uid: fbUser.uid,
        proPreview: data.proPreview ?? true,
        subscriptionPlan: data.subscriptionPlan ?? 'none',
        subscriptionExpiresAt: data.subscriptionExpiresAt ?? null,
        lastRedeemedCode: data.lastRedeemedCode ?? null,
        proCustomization: { ...DEFAULT_PRO_CUSTOMIZATION, ...(data.proCustomization ?? {}) },
        ratings: { ...base.ratings!, ...(data.ratings ?? {}) },
        league: { ...base.league!, ...(data.league ?? {}) },
        privacy: { ...DEFAULT_PRIVACY_SETTINGS, ...(data.privacy ?? {}) },
        antiCheat: { ...base.antiCheat!, ...(data.antiCheat ?? {}) },
        defeatedChampions: Array.from(
          new Set([...(data.defeatedChampions ?? []), ...localDefeated])
        ),
        skills: { ...base.skills, ...(data.skills ?? {}) },
        stats: { ...base.stats, ...(data.stats ?? {}) },
      };
      if (fbUser.emailVerified && fbUser.email) {
        setDoc(doc(db, 'adminUserIndex', fbUser.uid), {
          uid: fbUser.uid,
          usernameLower: merged.usernameLower,
          displayName: merged.displayName,
          emailLower: fbUser.email.toLowerCase(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      saveLocalProfile(merged);
      return merged;
    }

    const base = createDefaultProfile(fbUser.uid, localDefeated);
    const desiredName = fbUser.displayName?.trim() || localFallback.displayName || 'Ajedrecista';
    const rawUsername = sanitizeUsername(desiredName.replace(/\s+/g, '_'));
    const uniqueUsername = `${rawUsername.slice(0, 15)}_${fbUser.uid.slice(0, 4).toLowerCase()}`;

    const newProfile: UserProfile = {
      ...base,
      username: uniqueUsername,
      usernameLower: uniqueUsername.toLowerCase(),
      displayName: desiredName.slice(0, 40),
      avatarDataUrl: localFallback.avatarDataUrl ?? null,
      defeatedChampions: Array.from(new Set(localDefeated)),
    };

    if (fbUser.emailVerified) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', fbUser.uid), {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'usernames', newProfile.usernameLower), {
        uid: fbUser.uid,
        username: newProfile.username,
        createdAt: serverTimestamp(),
      });
      if (fbUser.email) {
        batch.set(doc(db, 'adminUserIndex', fbUser.uid), {
          uid: fbUser.uid,
          usernameLower: newProfile.usernameLower,
          displayName: newProfile.displayName,
          emailLower: fbUser.email.toLowerCase(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    saveLocalProfile(newProfile);
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function persistProfileChanges(
  current: UserProfile,
  patch: Partial<UserProfile>
): Promise<{ profile: UserProfile; error?: string }> {
  const cleanUsername =
    patch.username !== undefined ? sanitizeUsername(patch.username) : current.username;

  const updated: UserProfile = {
    ...current,
    ...patch,
    username: cleanUsername,
    usernameLower: cleanUsername.toLowerCase(),
    displayName: (patch.displayName ?? current.displayName).trim().slice(0, 44) || 'Jugador',
    bio: (patch.bio ?? current.bio).slice(0, 220),
    elo: Math.max(100, Math.min(3500, Math.round(patch.elo ?? current.elo))),
    defeatedChampions: (patch.defeatedChampions ?? current.defeatedChampions).slice(0, 30),
  };

  saveLocalProfile(updated);

  if (
    !isFirebaseConfigured ||
    !db ||
    !auth?.currentUser ||
    auth.currentUser.uid !== updated.uid ||
    !auth.currentUser.emailVerified
  ) {
    return { profile: updated };
  }

  const usernameChanged = updated.usernameLower !== current.usernameLower;
  const path = `users/${updated.uid}`;

  try {
      const firestorePayload = {
        username: updated.username,
        usernameLower: updated.usernameLower,
        displayName: updated.displayName,
        avatarDataUrl: updated.avatarDataUrl ?? null,
        country: updated.country,
        department: updated.department ?? '',
        municipality: updated.municipality ?? '',
        fideTitle: updated.fideTitle ?? 'Ninguno',
        bio: updated.bio,
        level: updated.level,
        elo: updated.elo,
        coachId: updated.coachId ?? 'fischer',
        onboardingCompleted: Boolean(updated.onboardingCompleted),
        proPreview: updated.proPreview,
        subscriptionPlan: updated.subscriptionPlan ?? 'none',
        subscriptionExpiresAt: updated.subscriptionExpiresAt ?? null,
        lastRedeemedCode: updated.lastRedeemedCode ?? null,
        proCustomization: updated.proCustomization ?? DEFAULT_PRO_CUSTOMIZATION,
        accountCreatedAt: updated.accountCreatedAt ?? new Date().toISOString(),
        profileViews: updated.profileViews ?? 0,
        friendsCount: updated.friendsCount ?? 0,
        dailyStreak: updated.dailyStreak ?? 1,
        brilliantMovesCount: updated.brilliantMovesCount ?? 0,
        ratings: updated.ratings ?? {
          bullet: updated.elo,
          blitz: updated.elo,
          rapid: updated.elo,
          classical: updated.elo,
          puzzles: updated.elo + 120,
        },
        league: updated.league ?? { divisionId: 'madera', points: 0, rank: 20 },
        privacy: updated.privacy ?? DEFAULT_PRIVACY_SETTINGS,
        antiCheat: updated.antiCheat ?? {
          status: 'clean',
          suspiciousWinStreak: 0,
          lastHighAccuracyPct: 0,
        },
        defeatedChampions: updated.defeatedChampions,
        skills: updated.skills,
        stats: updated.stats,
        updatedAt: serverTimestamp(),
      };

      if (usernameChanged) {
        const claimRef = doc(db, 'usernames', updated.usernameLower);
        const claimSnap = await getDoc(claimRef);
        if (claimSnap.exists() && claimSnap.data()?.uid !== updated.uid) {
          return {
            profile: current,
            error: `El nombre @${updated.username} ya está ocupado por otro jugador.`,
          };
        }
        const batch = writeBatch(db);
        batch.set(claimRef, {
          uid: updated.uid,
          username: updated.username,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', updated.uid), firestorePayload);
        if (auth.currentUser.email) {
          batch.set(doc(db, 'adminUserIndex', updated.uid), {
            uid: updated.uid,
            usernameLower: updated.usernameLower,
            displayName: updated.displayName,
            emailLower: auth.currentUser.email.toLowerCase(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        await updateDoc(doc(db, 'users', updated.uid), firestorePayload);
        if (auth.currentUser.email) {
          setDoc(doc(db, 'adminUserIndex', updated.uid), {
            uid: updated.uid,
            usernameLower: updated.usernameLower,
            displayName: updated.displayName,
            emailLower: auth.currentUser.email.toLowerCase(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }

      return { profile: updated };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

export function computeNextLevelFromElo(elo: number): PlayerLevel {
  if (elo >= 2100) return 'Maestro';
  if (elo >= 1650) return 'Avanzado';
  if (elo >= 1200) return 'Intermedio';
  return 'Principiante';
}

export function applyMatchMetricsToProfile(
  profile: UserProfile,
  params: {
    outcome: 'win' | 'loss' | 'draw';
    opponentElo?: number;
    openingSkillDelta?: number;
    tacticsDelta?: number;
    endgameDelta?: number;
  }
): Partial<UserProfile> {
  const oppElo = params.opponentElo ?? profile.elo;
  const expected = 1 / (1 + Math.pow(10, (oppElo - profile.elo) / 400));
  const score = params.outcome === 'win' ? 1 : params.outcome === 'draw' ? 0.5 : 0;
  const nextElo = Math.max(400, Math.min(3100, Math.round(profile.elo + 28 * (score - expected))));

  const clampSkill = (val: number) => Math.max(20, Math.min(99, Math.round(val)));
  const bonus = params.outcome === 'win' ? 2 : params.outcome === 'draw' ? 1 : -1;

  const nextSkills: PlayerSkills = {
    apertura: clampSkill(profile.skills.apertura + (params.openingSkillDelta ?? bonus)),
    tactica: clampSkill(profile.skills.tactica + (params.tacticsDelta ?? bonus)),
    posicional: clampSkill(profile.skills.posicional + bonus),
    finales: clampSkill(profile.skills.finales + (params.endgameDelta ?? bonus)),
    tiempo: clampSkill(profile.skills.tiempo + (params.outcome === 'win' ? 2 : 0)),
  };

  const leaguePointsGain = params.outcome === 'win' ? 18 : params.outcome === 'draw' ? 7 : 3;
  const currentLeague = profile.league ?? { divisionId: 'madera' as LeagueDivisionId, points: 100, rank: 10 };
  const currentRatings = profile.ratings ?? {
    bullet: profile.elo - 40,
    blitz: profile.elo,
    rapid: profile.elo + 50,
    classical: profile.elo + 20,
    puzzles: profile.elo + 150,
  };

  return {
    elo: nextElo,
    level: computeNextLevelFromElo(nextElo),
    ratings: {
      ...currentRatings,
      blitz: nextElo,
      rapid: Math.max(400, currentRatings.rapid + (params.outcome === 'win' ? 10 : params.outcome === 'loss' ? -8 : 1)),
    },
    league: {
      ...currentLeague,
      points: currentLeague.points + leaguePointsGain,
      rank: Math.max(1, currentLeague.rank - (params.outcome === 'win' ? 1 : 0)),
    },
    skills: nextSkills,
    stats: {
      ...profile.stats,
      gamesPlayed: profile.stats.gamesPlayed + 1,
      wins: profile.stats.wins + (params.outcome === 'win' ? 1 : 0),
      losses: profile.stats.losses + (params.outcome === 'loss' ? 1 : 0),
      draws: profile.stats.draws + (params.outcome === 'draw' ? 1 : 0),
    },
  };
}

export async function searchCommunityPlayers(
  rawTerm: string,
  currentUid: string
): Promise<UserProfile[]> {
  const term = rawTerm.trim().toLowerCase().replace(/^@+/, '');

  if (isFirebaseConfigured && db && auth?.currentUser) {
    const path = 'users';
    try {
      const q = query(
        collection(db, 'users'),
        where('uid', '!=', currentUid),
        limit(25)
      );
      const snap = await getDocs(q);
      const cloudUsers = snap.docs.map((d) => d.data() as UserProfile);
      const filtered = term
        ? cloudUsers.filter(
            (u) =>
              u.usernameLower.includes(term) ||
              u.displayName.toLowerCase().includes(term)
          )
        : cloudUsers;
      if (filtered.length > 0) return filtered;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  return OFFLINE_SAMPLE_PLAYERS.filter((u) => {
    if (u.uid === currentUid) return false;
    if (!term) return true;
    return u.usernameLower.includes(term) || u.displayName.toLowerCase().includes(term);
  });
}

function loadLocalRequests(): FriendRequestRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_REQUESTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore
  }
  return [];
}

function saveLocalRequests(items: FriendRequestRecord[]) {
  try {
    localStorage.setItem(LOCAL_REQUESTS_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // Ignore
  }
}

export async function getFriendAndChallengeRequests(
  uid: string
): Promise<FriendRequestRecord[]> {
  const local = loadLocalRequests().filter((r) => r.fromUid === uid || r.toUid === uid);

  if (!isFirebaseConfigured || !db || !auth?.currentUser || auth.currentUser.uid !== uid) {
    return local;
  }

  const path = 'friendRequests';
  try {
    const sentSnap = await getDocs(
      query(collection(db, 'friendRequests'), where('fromUid', '==', uid), limit(25))
    );
    const recvSnap = await getDocs(
      query(collection(db, 'friendRequests'), where('toUid', '==', uid), limit(25))
    );
    const map = new Map<string, FriendRequestRecord>();
    for (const d of [...sentSnap.docs, ...recvSnap.docs]) {
      const data = d.data();
      map.set(d.id, {
        id: d.id,
        fromUid: data.fromUid,
        fromUsername: data.fromUsername,
        fromDisplayName: data.fromDisplayName,
        toUid: data.toUid,
        toUsername: data.toUsername,
        toDisplayName: data.toDisplayName,
        type: data.type,
        status: data.status,
        timeControl: data.timeControl,
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
        updatedAt:
          typeof data.updatedAt?.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : new Date().toISOString(),
      });
    }
    return Array.from(map.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendFriendOrChallengeRequest(params: {
  from: UserProfile;
  to: UserProfile;
  type: FriendRequestType;
  timeControl?: string;
}): Promise<FriendRequestRecord> {
  const reqId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();

  const item: FriendRequestRecord = {
    id: reqId,
    fromUid: params.from.uid,
    fromUsername: params.from.username,
    fromDisplayName: params.from.displayName,
    toUid: params.to.uid,
    toUsername: params.to.username,
    toDisplayName: params.to.displayName,
    type: params.type,
    status: 'pending',
    ...(params.timeControl ? { timeControl: params.timeControl } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const local = loadLocalRequests();
  saveLocalRequests([item, ...local]);

  if (
    isFirebaseConfigured &&
    db &&
    auth?.currentUser &&
    auth.currentUser.uid === params.from.uid &&
    auth.currentUser.emailVerified &&
    !params.to.uid.startsWith('club_')
  ) {
    const path = `friendRequests/${reqId}`;
    try {
      await setDoc(doc(db, 'friendRequests', reqId), {
        fromUid: item.fromUid,
        fromUsername: item.fromUsername,
        fromDisplayName: item.fromDisplayName,
        toUid: item.toUid,
        toUsername: item.toUsername,
        toDisplayName: item.toDisplayName,
        type: item.type,
        status: 'pending',
        ...(item.timeControl ? { timeControl: item.timeControl } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return item;
}

export async function respondToFriendRequest(
  requestId: string,
  status: 'accepted' | 'rejected'
): Promise<void> {
  const local = loadLocalRequests().map((r) =>
    r.id === requestId ? { ...r, status, updatedAt: new Date().toISOString() } : r
  );
  saveLocalRequests(local);

  if (isFirebaseConfigured && db && auth?.currentUser?.emailVerified) {
    const path = `friendRequests/${requestId}`;
    try {
      await updateDoc(doc(db, 'friendRequests', requestId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function updateAccountEmail(newEmail: string): Promise<string> {
  const clean = newEmail.trim();
  if (!clean || !clean.includes('@')) {
    throw new Error('Ingresa un correo electrónico válido.');
  }
  if (!isFirebaseConfigured || !auth?.currentUser) {
    throw new Error('Inicia sesión con correo o Google para cambiar el correo vinculado.');
  }
  await verifyBeforeUpdateEmail(auth.currentUser, clean);
  return `Se envió un enlace de verificación a ${clean}. Confírmalo para completar el cambio.`;
}

export async function updateAccountPassword(newPass: string): Promise<string> {
  if (newPass.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }
  if (!isFirebaseConfigured || !auth?.currentUser) {
    throw new Error('Inicia sesión con correo o Google para actualizar tu contraseña.');
  }
  await updatePassword(auth.currentUser, newPass);
  return 'Contraseña actualizada correctamente.';
}

const DEFAULT_CLUBS: ClubItem[] = [
  {
    id: 'club-hispano',
    name: 'Maestros de Hispanoamérica',
    description: 'Torneos semanales Blitz 3+2, análisis de partidas clásicas y preparación ECO.',
    emblem: 'crown',
    accentHex: '#D4AF37',
    country: 'ES',
    membersCount: 428,
    avgElo: 1640,
    joined: true,
  },
  {
    id: 'club-caribe',
    name: 'Táctica Caribeña & Gambitos',
    description: 'Para jugadores agresivos amantes de la Siciliana, Gambito de Rey y sacrificios.',
    emblem: 'flame',
    accentHex: '#10B981',
    country: 'CO',
    membersCount: 312,
    avgElo: 1510,
    joined: false,
  },
  {
    id: 'club-andino',
    name: 'Academia Finales Andina',
    description: 'Estudio profundo de finales de torres, oposición y teoría de maestros.',
    emblem: 'shield',
    accentHex: '#60A5FA',
    country: 'AR',
    membersCount: 189,
    avgElo: 1790,
    joined: false,
  },
  {
    id: 'club-mx',
    name: 'Caballeros de México',
    description: 'Comunidad abierta para partidas amistosas, match por equipos y estudio.',
    emblem: 'knight',
    accentHex: '#F59E0B',
    country: 'MX',
    membersCount: 274,
    avgElo: 1460,
    joined: false,
  },
];

export function loadClubs(): ClubItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CLUBS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore
  }
  return DEFAULT_CLUBS;
}

export function saveClubs(clubs: ClubItem[]): void {
  try {
    localStorage.setItem(LOCAL_CLUBS_KEY, JSON.stringify(clubs));
  } catch {
    // Ignore
  }
}

export function loadClubMessages(clubId: string): ClubMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_CLUB_MSGS_KEY);
    const all: ClubMessage[] = raw ? JSON.parse(raw) : [];
    const filtered = all.filter((m) => m.clubId === clubId);
    if (filtered.length > 0) return filtered;
  } catch {
    // Ignore
  }
  return [
    {
      id: `seed-${clubId}`,
      clubId,
      senderName: 'Capitana Sofía',
      senderUsername: 'sofia_gm_lab',
      text: 'Bienvenidos al chat del club. Hoy a las 20:00 tenemos arena Blitz 3+2.',
      createdAt: new Date(Date.now() - 3600_000).toISOString(),
    },
  ];
}

export function addClubMessage(msg: ClubMessage): ClubMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_CLUB_MSGS_KEY);
    const all: ClubMessage[] = raw ? JSON.parse(raw) : [];
    const next = [...all, msg].slice(-120);
    localStorage.setItem(LOCAL_CLUB_MSGS_KEY, JSON.stringify(next));
    return next.filter((m) => m.clubId === msg.clubId);
  } catch {
    return [msg];
  }
}

export function loadDirectChats(peerUid: string): DirectChatMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_DIRECT_CHATS_KEY);
    const all: DirectChatMessage[] = raw ? JSON.parse(raw) : [];
    return all.filter((m) => m.peerUid === peerUid);
  } catch {
    return [];
  }
}

export function sendDirectChatMessage(msg: DirectChatMessage): DirectChatMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_DIRECT_CHATS_KEY);
    const all: DirectChatMessage[] = raw ? JSON.parse(raw) : [];
    const next = [...all, msg].slice(-150);
    localStorage.setItem(LOCAL_DIRECT_CHATS_KEY, JSON.stringify(next));
    return next.filter((m) => m.peerUid === msg.peerUid);
  } catch {
    return [msg];
  }
}

