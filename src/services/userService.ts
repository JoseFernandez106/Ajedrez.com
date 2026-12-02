import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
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
  FriendRequestRecord,
  FriendRequestType,
  PlayerLevel,
  PlayerSkills,
  UserProfile,
} from '../types/profile';

const LOCAL_PROFILE_KEY = 'ajedrez_user_profile_v1';
const LOCAL_AUTH_MODE_KEY = 'ajedrez_auth_mode_v1';
const LOCAL_REQUESTS_KEY = 'ajedrez_friend_requests_v1';

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: 'ES', name: 'España', flag: '🇪🇸' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'MX', name: 'México', flag: '🇲🇽' },
  { code: 'CO', name: 'Colombia', flag: '🇨🇴' },
  { code: 'CL', name: 'Chile', flag: '🇨🇱' },
  { code: 'PE', name: 'Perú', flag: '🇵🇪' },
  { code: 'VE', name: 'Venezuela', flag: '🇻🇪' },
  { code: 'UY', name: 'Uruguay', flag: '🇺🇾' },
  { code: 'US', name: 'Estados Unidos', flag: '🇺🇸' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'NO', name: 'Noruega', flag: '🇳🇴' },
  { code: 'UZ', name: 'Uzbekistán', flag: '🇺🇿' },
  { code: 'INTL', name: 'Internacional', flag: '🌐' },
];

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
    country: 'ES',
    bio: 'Estudiando aperturas clásicas, cálculo táctico y finales teóricos.',
    level: 'Intermedio',
    elo: 1200,
    proPreview: false,
    defeatedChampions: defeated,
    skills: {
      apertura: 62,
      tactica: 58,
      posicional: 55,
      finales: 50,
      tiempo: 64,
    },
    stats: {
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      puzzlesSolved: 0,
      openingsPracticed: 0,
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
        defeatedChampions: Array.from(
          new Set([...(data.defeatedChampions ?? []), ...localDefeated])
        ),
        skills: { ...base.skills, ...(data.skills ?? {}) },
        stats: { ...base.stats, ...(data.stats ?? {}) },
      };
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
      batch.update(doc(db, 'users', updated.uid), {
        username: updated.username,
        usernameLower: updated.usernameLower,
        displayName: updated.displayName,
        avatarDataUrl: updated.avatarDataUrl ?? null,
        country: updated.country,
        bio: updated.bio,
        level: updated.level,
        elo: updated.elo,
        proPreview: updated.proPreview,
        defeatedChampions: updated.defeatedChampions,
        skills: updated.skills,
        stats: updated.stats,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'users', updated.uid), {
        username: updated.username,
        usernameLower: updated.usernameLower,
        displayName: updated.displayName,
        avatarDataUrl: updated.avatarDataUrl ?? null,
        country: updated.country,
        bio: updated.bio,
        level: updated.level,
        elo: updated.elo,
        proPreview: updated.proPreview,
        defeatedChampions: updated.defeatedChampions,
        skills: updated.skills,
        stats: updated.stats,
        updatedAt: serverTimestamp(),
      });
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

  return {
    elo: nextElo,
    level: computeNextLevelFromElo(nextElo),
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
