import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase';
import type {
  AdminUserIndexRecord,
  AntiCheatState,
  FideTitle,
  RedeemCodeRecord,
  SubscriptionPlanId,
  UserProfile,
} from '../types/profile';
import {
  DEFAULT_PRO_CUSTOMIZATION,
  isAdminEmail,
} from '../utils/proCustomization';
import { saveLocalProfile } from './userService';

export interface AdminManagedUser {
  profile: UserProfile;
  emailLower?: string;
}

function assertAdminSession(): string {
  const email = auth?.currentUser?.email ?? '';
  if (!isFirebaseConfigured || !db || !auth?.currentUser?.emailVerified || !isAdminEmail(email)) {
    throw new Error('Acceso restringido únicamente al administrador autorizado.');
  }
  return email;
}

export function buildRandomCode(plan: Exclude<SubscriptionPlanId, 'none'>): string {
  const prefix =
    plan === 'pro_anual'
      ? 'AJEDREZ-ANUAL'
      : plan === 'pro_mensual'
        ? 'AJEDREZ-PRO'
        : 'AJEDREZ-INS';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export async function generateAndSaveRedeemCode(
  plan: Exclude<SubscriptionPlanId, 'none'>
): Promise<RedeemCodeRecord> {
  const adminEmail = assertAdminSession();
  const code = buildRandomCode(plan);
  const path = `redeem_codes/${code}`;

  try {
    await setDoc(doc(db!, 'redeem_codes', code), {
      code,
      plan,
      used: false,
      usedBy: null,
      usedByUsername: null,
      createdByEmail: adminEmail,
      createdAt: serverTimestamp(),
      usedAt: null,
    });
    return {
      code,
      plan,
      used: false,
      usedBy: null,
      usedByUsername: null,
      createdByEmail: adminEmail,
      createdAt: new Date().toISOString(),
      usedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listRedeemCodes(): Promise<RedeemCodeRecord[]> {
  assertAdminSession();
  const path = 'redeem_codes';
  try {
    const q = query(
      collection(db!, 'redeem_codes'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        code: String(data.code ?? d.id),
        plan: data.plan as Exclude<SubscriptionPlanId, 'none'>,
        used: Boolean(data.used),
        usedBy: data.usedBy ?? null,
        usedByUsername: data.usedByUsername ?? null,
        createdByEmail: String(data.createdByEmail ?? ''),
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
        usedAt:
          typeof data.usedAt?.toDate === 'function'
            ? data.usedAt.toDate().toISOString()
            : null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function computeExpirationDate(
  plan: Exclude<SubscriptionPlanId, 'none'>
): string | null {
  const now = new Date();
  if (plan === 'pro_mensual') {
    now.setDate(now.getDate() + 30);
    return now.toISOString();
  }
  if (plan === 'pro_anual') {
    now.setDate(now.getDate() + 365);
    return now.toISOString();
  }
  return null;
}

export async function redeemActivationCode(
  rawCode: string,
  profile: UserProfile
): Promise<{
  updatedProfile: UserProfile;
  plan: Exclude<SubscriptionPlanId, 'none'>;
  code: string;
}> {
  const cleanCode = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,40}$/.test(cleanCode)) {
    throw new Error('Formato de código inválido. Ejemplo: AJEDREZ-PRO-8492');
  }
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error(
      'Inicia sesión con Google o Correo para validar y canjear tu código en Firebase.'
    );
  }
  if (!auth.currentUser.emailVerified) {
    throw new Error('Verifica tu correo electrónico para poder canjear un código.');
  }

  const uid = auth.currentUser.uid;
  const codeRef = doc(db, 'redeem_codes', cleanCode);
  const userRef = doc(db, 'users', uid);

  // Asegura que el documento de usuario exista antes de ejecutar la transacción atómica
  const existingUserSnap = await getDoc(userRef);
  if (!existingUserSnap.exists()) {
    await setDoc(userRef, {
      ...profile,
      uid,
      subscriptionPlan: 'none',
      subscriptionExpiresAt: null,
      lastRedeemedCode: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  let txResult: {
    activatedPlan: Exclude<SubscriptionPlanId, 'none'>;
    expiresAt: string | null;
    nextCustomization: UserProfile['proCustomization'];
  };

  try {
    txResult = await runTransaction(db, async (tx) => {
      const codeSnap = await tx.get(codeRef);
      if (!codeSnap.exists()) {
        throw new Error('El código ingresado no existe. Verifica letras y guiones.');
      }
      const data = codeSnap.data();
      if (data.used === true) {
        throw new Error('Este código ya fue canjeado anteriormente.');
      }

      const plan = data.plan as Exclude<SubscriptionPlanId, 'none'>;
      if (!['solo_insignia', 'pro_mensual', 'pro_anual'].includes(plan)) {
        throw new Error('Tipo de plan inválido en el código.');
      }

      const planExpiresAt = computeExpirationDate(plan);

      const nextCustomization = {
        ...DEFAULT_PRO_CUSTOMIZATION,
        ...(profile.proCustomization ?? {}),
        ...(plan === 'pro_anual' ? { avatarFrame: 'leyenda-anual' as const } : {}),
      };

      tx.update(codeRef, {
        used: true,
        usedBy: uid,
        usedByUsername: profile.username,
        usedAt: serverTimestamp(),
      });

      tx.update(userRef, {
        subscriptionPlan: plan,
        subscriptionExpiresAt: planExpiresAt,
        lastRedeemedCode: cleanCode,
        proPreview: true,
        proCustomization: nextCustomization,
        updatedAt: serverTimestamp(),
      });

      return {
        activatedPlan: plan,
        expiresAt: planExpiresAt,
        nextCustomization,
      };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('no existe') ||
        err.message.includes('canjeado') ||
        err.message.includes('inválido'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `redeem_codes/${cleanCode}`);
  }

  const nextProfile: UserProfile = {
    ...profile,
    subscriptionPlan: txResult.activatedPlan,
    subscriptionExpiresAt: txResult.expiresAt,
    lastRedeemedCode: cleanCode,
    proPreview: true,
    proCustomization: txResult.nextCustomization,
  };
  saveLocalProfile(nextProfile);

  return {
    updatedProfile: nextProfile,
    plan: txResult.activatedPlan,
    code: cleanCode,
  };
}

export async function adminFetchUsers(searchTerm: string): Promise<AdminManagedUser[]> {
  assertAdminSession();
  const term = searchTerm.trim().toLowerCase().replace(/^@+/, '');

  try {
    const [usersSnap, indexSnap] = await Promise.all([
      getDocs(query(collection(db!, 'users'), limit(80))),
      getDocs(query(collection(db!, 'adminUserIndex'), limit(80))).catch(() => null),
    ]);

    const emailMap = new Map<string, AdminUserIndexRecord>();
    if (indexSnap) {
      for (const d of indexSnap.docs) {
        const rec = d.data() as AdminUserIndexRecord;
        emailMap.set(rec.uid || d.id, rec);
      }
    }

    const combined: AdminManagedUser[] = usersSnap.docs.map((d) => {
      const p = d.data() as UserProfile;
      const idx = emailMap.get(p.uid);
      return {
        profile: p,
        emailLower: idx?.emailLower,
      };
    });

    if (!term) return combined;
    return combined.filter(
      ({ profile, emailLower }) =>
        profile.usernameLower.includes(term) ||
        profile.displayName.toLowerCase().includes(term) ||
        (emailLower ?? '').includes(term)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserAccount(
  targetUid: string,
  patch: {
    proPreview?: boolean;
    subscriptionPlan?: SubscriptionPlanId;
    subscriptionExpiresAt?: string | null;
    fideTitle?: FideTitle;
    antiCheat?: AntiCheatState;
  }
): Promise<void> {
  assertAdminSession();
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db!, 'users', targetUid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
