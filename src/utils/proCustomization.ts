import type {
  AvatarFrameId,
  NameEffectId,
  ProfileBadgeId,
  ProfileCardBgId,
  ProCustomization,
  SubscriptionPlanId,
  UserProfile,
} from '../types/profile';

export const ADMIN_EMAIL = 'josealbertofernandezpushaina97@gmail.com';
export const NEQUI_NUMBER = '3247989252';
export const WHATSAPP_PAYMENT_URL = 'https://wa.me/573247989252';
export const TELEGRAM_PAYMENT_URL = 'https://t.me/FernanyelisJo';

export const DEFAULT_PRO_CUSTOMIZATION: ProCustomization = {
  avatarFrame: 'corona-dorada',
  badge: 'corona-pro',
  nameEffect: 'dorado-metalico',
  cardBackground: 'oro-imperial',
};

export interface AvatarFrameOption {
  id: AvatarFrameId;
  name: string;
  description: string;
  previewRingClass: string;
  annualExclusive?: boolean;
}

export const AVATAR_FRAMES: AvatarFrameOption[] = [
  {
    id: 'none',
    name: 'Sin marco',
    description: 'Borde limpio estándar',
    previewRingClass: 'border border-[#2A2F3D]',
  },
  {
    id: 'corona-dorada',
    name: 'Corona Dorada',
    description: 'Anillo áureo giratorio de campeón',
    previewRingClass: 'frame-corona-dorada',
  },
  {
    id: 'fuego-esmeralda',
    name: 'Fuego Esmeralda',
    description: 'Pulso de energía esmeralda viva',
    previewRingClass: 'frame-fuego-esmeralda',
  },
  {
    id: 'maestro-clasico',
    name: 'Maestro Clásico',
    description: 'Doble aro platino y oro de torneo',
    previewRingClass: 'frame-maestro-clasico',
  },
  {
    id: 'cristal-real',
    name: 'Cristal Real',
    description: 'Reflejo diamante azul-hielo',
    previewRingClass: 'frame-cristal-real',
  },
  {
    id: 'relampago-tactico',
    name: 'Relámpago Táctico',
    description: 'Destello eléctrico ámbar-cian',
    previewRingClass: 'frame-relampago-tactico',
  },
  {
    id: 'leyenda-anual',
    name: 'Leyenda Anual',
    description: 'Exclusivo Plan PRO Anual',
    previewRingClass: 'frame-leyenda-anual',
    annualExclusive: true,
  },
];

export interface ProfileBadgeOption {
  id: ProfileBadgeId;
  name: string;
  color: string;
}

export const PROFILE_BADGES: ProfileBadgeOption[] = [
  { id: 'none', name: 'Sin insignia', color: '#64748B' },
  { id: 'corona-pro', name: 'Corona PRO', color: '#D4AF37' },
  { id: 'estrella-diamante', name: 'Estrella Diamante', color: '#38BDF8' },
  { id: 'rey-dorado', name: 'Rey Dorado', color: '#F59E0B' },
  { id: 'llama-tactica', name: 'Llama Táctica', color: '#10B981' },
];

export interface NameEffectOption {
  id: NameEffectId;
  name: string;
  className: string;
}

export const NAME_EFFECTS: NameEffectOption[] = [
  { id: 'none', name: 'Clásico Nítido', className: 'text-white' },
  { id: 'dorado-metalico', name: 'Dorado Metálico', className: 'name-effect-gold' },
  { id: 'brillo-esmeralda', name: 'Brillo Esmeralda', className: 'name-effect-emerald' },
  { id: 'aura-elegante', name: 'Aura Elegante', className: 'name-effect-aura' },
];

export interface CardBgOption {
  id: ProfileCardBgId;
  name: string;
  className: string;
}

export const PROFILE_CARD_BGS: CardBgOption[] = [
  {
    id: 'default',
    name: 'Carbón Clásico',
    className: 'bg-[#141820]/95 border-[#2A2F3D]',
  },
  {
    id: 'oro-imperial',
    name: 'Oro Imperial',
    className:
      'bg-gradient-to-br from-[#181B22]/95 via-[#1E1C14]/95 to-[#12151C]/95 border-[#D4AF37]/60 shadow-[0_0_28px_rgba(212,175,55,0.13)]',
  },
  {
    id: 'esmeralda-nocturna',
    name: 'Esmeralda Nocturna',
    className:
      'bg-gradient-to-br from-[#111B18]/95 via-[#162320]/95 to-[#0F1317]/95 border-[#10B981]/55 shadow-[0_0_28px_rgba(16,185,129,0.12)]',
  },
  {
    id: 'cristal-abismo',
    name: 'Cristal Abismo',
    className:
      'bg-gradient-to-br from-[#121927]/95 via-[#172133]/95 to-[#0E131D]/95 border-[#38BDF8]/50 shadow-[0_0_28px_rgba(56,189,248,0.12)]',
  },
  {
    id: 'ebano-torneo',
    name: 'Ébano Torneo',
    className:
      'bg-gradient-to-br from-[#1D1612]/95 via-[#241A14]/95 to-[#121011]/95 border-[#C59B5F]/55 shadow-[0_0_24px_rgba(197,155,95,0.12)]',
  },
];

export function hasActiveProPlan(profile: UserProfile): boolean {
  const plan = profile.subscriptionPlan ?? 'none';
  if (plan === 'pro_mensual' || plan === 'pro_anual' || plan === 'solo_insignia') {
    if (!profile.subscriptionExpiresAt) return true;
    const exp = Date.parse(profile.subscriptionExpiresAt);
    if (Number.isNaN(exp)) return true;
    return exp > Date.now();
  }
  return false;
}

export function getPlanLabel(plan: SubscriptionPlanId | undefined): string {
  switch (plan) {
    case 'pro_anual':
      return 'PRO Anual';
    case 'pro_mensual':
      return 'PRO Mensual';
    case 'solo_insignia':
      return 'Solo Insignia';
    default:
      return 'Gratis';
  }
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export function getEffectiveProCustomization(profile: UserProfile): ProCustomization {
  return {
    ...DEFAULT_PRO_CUSTOMIZATION,
    ...(profile.proCustomization ?? {}),
  };
}

export function buildPaymentMessage(username: string, planName: string): string {
  return `Hola, envío captura de mi pago en Nequi para activar mi plan (${planName}) en Ajedrez, mi usuario es @${username}`;
}
