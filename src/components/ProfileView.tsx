import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ChevronRight,
  Crown,
  KeyRound,
  LogOut,
  Shield,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { auth } from '../firebase';
import { persistProfileChanges } from '../services/userService';
import type { AuthMode, SavedGameRecord, UserProfile } from '../types/profile';
import {
  getEffectiveProCustomization,
  getPlanLabel,
  hasActiveProPlan,
  isAdminEmail,
  PROFILE_CARD_BGS,
} from '../utils/proCustomization';
import { AnimatedFlag } from './AnimatedFlag';
import { AuthGateCard } from './AuthGateCard';
import { FramedAvatar, getNameEffectClass, ProBadgeIcon } from './FramedAvatar';
import { MasAdminView } from './mas/MasAdminView';
import { MasClubsView } from './mas/MasClubsView';
import { LEAGUE_DIVISIONS, MasLeaguesView } from './mas/MasLeaguesView';
import { MasProView } from './mas/MasProView';
import { MasPublicProfileView } from './mas/MasPublicProfileView';
import { MasSettingsAntiCheatView } from './mas/MasSettingsAntiCheatView';
import { MasSocialView } from './mas/MasSocialView';
import { MasStatsView } from './mas/MasStatsView';

export type MasSubWindow =
  | 'menu'
  | 'ligas'
  | 'clubes'
  | 'pro'
  | 'perfil'
  | 'estadisticas'
  | 'social'
  | 'ajustes'
  | 'admin';

interface ProfileViewProps {
  authMode: AuthMode;
  profile: UserProfile;
  defeatedIds: string[];
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  requestedSubWindow?: MasSubWindow | null;
  onClearRequestedSubWindow?: () => void;
  onToggleSound: () => void;
  onToggleHaptics: () => void;
  onUpdateProfile: (next: UserProfile) => void;
  onEnterGuestMode: () => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
  onReplayOnboarding?: () => void;
  onStartFriendChallenge?: () => void;
  onOpenGameInAnalyzer?: (rec: SavedGameRecord) => void;
}

interface MenuCardMeta {
  id: Exclude<MasSubWindow, 'menu'>;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  accentColor: string;
  badgeText?: string;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  authMode,
  profile,
  defeatedIds,
  soundEnabled,
  hapticsEnabled,
  requestedSubWindow = null,
  onClearRequestedSubWindow,
  onToggleSound,
  onToggleHaptics,
  onUpdateProfile,
  onEnterGuestMode,
  onSignOut,
  onOpenSettings,
  onReplayOnboarding,
  onStartFriendChallenge,
  onOpenGameInAnalyzer,
}) => {
  const [subWindow, setSubWindow] = useState<MasSubWindow>('menu');

  const isAdmin = authMode === 'firebase' && isAdminEmail(auth?.currentUser?.email);
  const isPaidPro = hasActiveProPlan(profile);
  const isProVisual = isPaidPro || profile.proPreview;
  const customPro = getEffectiveProCustomization(profile);
  const cardBgMeta =
    PROFILE_CARD_BGS.find((b) => b.id === customPro.cardBackground) ?? PROFILE_CARD_BGS[0];
  const isBannedOrSuspended =
    profile.antiCheat?.status === 'suspended' ||
    profile.antiCheat?.status === 'permanently_banned';

  useEffect(() => {
    if (!requestedSubWindow) return;
    if (requestedSubWindow === 'admin' && !isAdmin) {
      onClearRequestedSubWindow?.();
      return;
    }
    setSubWindow(requestedSubWindow);
    onClearRequestedSubWindow?.();
  }, [requestedSubWindow, isAdmin, onClearRequestedSubWindow]);

  if (authMode === 'signed-out') {
    return (
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-10">
        <AuthGateCard
          onContinueOfflineGuest={onEnterGuestMode}
          onFirebaseAuthenticated={() => {}}
        />
      </div>
    );
  }

  const handleToggleProPreview = async () => {
    const res = await persistProfileChanges(profile, { proPreview: !profile.proPreview });
    onUpdateProfile(res.profile);
  };

  const currentDivisionId = profile.league?.divisionId ?? 'madera';
  const currentDivision =
    LEAGUE_DIVISIONS.find((d) => d.id === currentDivisionId) ?? LEAGUE_DIVISIONS[0];
  const currentRank = profile.league?.rank ?? 18;
  const currentLeaguePts = profile.league?.points ?? 120;

  const menuCards: MenuCardMeta[] = [
    {
      id: 'ligas',
      title: 'Ligas Competitivas',
      subtitle: '8 Divisiones · Madera a Leyenda',
      icon: Trophy,
      accentColor: '#D4AF37',
    },
    {
      id: 'clubes',
      title: 'Clubes',
      subtitle: 'Buscar, crear club y chat interno',
      icon: Shield,
      accentColor: '#10B981',
    },
    {
      id: 'pro',
      title: 'Planes PRO',
      subtitle: isPaidPro
        ? `Plan ${getPlanLabel(profile.subscriptionPlan)} activo`
        : 'Nequi · Mensual $25k / Anual $150k · Canje',
      icon: Crown,
      accentColor: '#D4AF37',
      badgeText: isPaidPro ? 'Activo' : 'PRO',
    },
    {
      id: 'perfil',
      title: 'Perfil Público y Estudio PRO',
      subtitle: 'Marcos, Insignia, Bandera, QR y Vitrina',
      icon: User,
      accentColor: '#38BDF8',
    },
    {
      id: 'estadisticas',
      title: 'Estadísticas',
      subtitle: 'Bala, Blitz, Clásica, Gráficas y !!',
      icon: BarChart3,
      accentColor: '#10B981',
    },
    {
      id: 'social',
      title: 'Social y Privacidad',
      subtitle: 'Amigos, WhatsApp, Chat y Modo Anónimo',
      icon: Users,
      accentColor: '#A78BFA',
    },
    {
      id: 'ajustes',
      title: isBannedOrSuspended ? 'Ajustes y Tribunal Anti-Trampas' : 'Ajustes y Tablero',
      subtitle: isBannedOrSuspended
        ? 'Tablero, Cuenta y Apelación frente a Fischer'
        : 'Tablero, Piezas PRO, Cuenta y Entrenador',
      icon: Sliders,
      accentColor: isBannedOrSuspended ? '#EF4444' : '#F59E0B',
    },
  ];

  if (isAdmin) {
    menuCards.push({
      id: 'admin',
      title: 'Panel Admin',
      subtitle: 'Códigos Nequi, Usuarios PRO y Anti-Trampas',
      icon: KeyRound,
      accentColor: '#D4AF37',
      badgeText: 'Admin',
    });
  }

  const windowTitles: Record<Exclude<MasSubWindow, 'menu'>, string> = {
    ligas: 'Ligas Competitivas',
    clubes: 'Clubes y Comunidades',
    pro: 'Planes Ajedrez PRO y Canje',
    perfil: 'Perfil Público y Estudio PRO',
    estadisticas: 'Estadísticas Detalladas',
    social: 'Social y Privacidad',
    ajustes: isBannedOrSuspended ? 'Ajustes y Tribunal Anti-Trampas' : 'Ajustes y Tablero',
    admin: 'Panel Admin Exclusivo',
  };

  if (subWindow !== 'menu') {
    return (
      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-10 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSubWindow('menu')}
            className="min-h-[40px] px-3 rounded-xl premium-card text-xs font-semibold text-[#E2E8F0] hover:text-white flex items-center gap-2 btn-micro"
          >
            <ArrowLeft className="w-4 h-4 text-[#10B981]" />
            <span>Volver a Más</span>
          </button>

          <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
            {windowTitles[subWindow]}
          </h1>
        </div>

        <div key={subWindow} className="animate-view-enter">
          {subWindow === 'ligas' && (
            <MasLeaguesView
              profile={profile}
              onPlayForPoints={onStartFriendChallenge ?? (() => {})}
            />
          )}

          {subWindow === 'clubes' && <MasClubsView profile={profile} />}

          {subWindow === 'pro' && (
            <MasProView
              profile={profile}
              onUpdateProfile={onUpdateProfile}
              onToggleProPreview={handleToggleProPreview}
              onOpenStudio={() => setSubWindow('perfil')}
            />
          )}

          {subWindow === 'perfil' && (
            <MasPublicProfileView
              profile={profile}
              defeatedIds={defeatedIds}
              onUpdateProfile={onUpdateProfile}
              onOpenGameInAnalyzer={onOpenGameInAnalyzer}
              onOpenProPlans={() => setSubWindow('pro')}
            />
          )}

          {subWindow === 'estadisticas' && <MasStatsView profile={profile} />}

          {subWindow === 'social' && (
            <MasSocialView
              profile={profile}
              onUpdateProfile={onUpdateProfile}
              onStartFriendChallenge={onStartFriendChallenge ?? (() => {})}
            />
          )}

          {subWindow === 'ajustes' && (
            <MasSettingsAntiCheatView
              authMode={authMode}
              profile={profile}
              onUpdateProfile={onUpdateProfile}
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
              hapticsEnabled={hapticsEnabled}
              onToggleHaptics={onToggleHaptics}
              onOpenWallpaperSettings={onOpenSettings}
              onSignOut={onSignOut}
            />
          )}

          {subWindow === 'admin' && isAdmin && <MasAdminView />}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-10 space-y-4">
      {/* Alerta solo si la cuenta está realmente suspendida o baneada */}
      {isBannedOrSuspended && (
        <div className="rounded-2xl px-4 py-3 bg-red-950/45 border border-red-500/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <p className="text-xs font-medium text-red-200 truncate">
              {profile.antiCheat?.status === 'suspended'
                ? 'Cuenta suspendida por revisión Anti-Trampas · Apelación disponible'
                : 'Suspensión definitiva activa en tu cuenta'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSubWindow('ajustes')}
            className="text-[11px] font-bold text-white bg-red-500/30 border border-red-400/60 px-3 py-1.5 rounded-lg shrink-0 btn-micro"
          >
            Ir al Tribunal de Apelación
          </button>
        </div>
      )}

      {/* Banner Estado PRO / Nequi / Vista Previa */}
      <div className="rounded-2xl px-4 py-2.5 bg-gradient-to-r from-[#D4AF37]/15 via-[#181B22]/90 to-[#10B981]/15 border border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Crown className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <p className="text-xs font-medium text-[#FDE68A] truncate">
            {isPaidPro
              ? `Plan ${getPlanLabel(profile.subscriptionPlan)} activo · Estudio Visual PRO desbloqueado`
              : 'Vista Previa PRO disponible · Activa tu plan con Nequi o Código'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSubWindow(isPaidPro ? 'perfil' : 'pro')}
          className="text-[11px] font-semibold text-[#D4AF37] hover:underline flex items-center gap-1 shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isPaidPro ? 'Estudio Visual PRO' : 'Planes PRO'}</span>
        </button>
      </div>

      {/* Tarjeta Resumen del Jugador */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border transition-all ${
          isProVisual ? cardBgMeta.className : 'premium-card'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setSubWindow('perfil')}
            className="flex items-center gap-3.5 min-w-0 text-left group"
          >
            <FramedAvatar
              src={profile.avatarDataUrl}
              alt={profile.displayName}
              frame={isProVisual ? customPro.avatarFrame : 'none'}
              size="md"
            />

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {profile.fideTitle && profile.fideTitle !== 'Ninguno' && (
                  <span className="text-[11px] font-bold font-mono-tabular text-[#D4AF37]">
                    {profile.fideTitle}
                  </span>
                )}
                <h1
                  className={`font-display text-lg sm:text-xl font-bold truncate group-hover:underline ${
                    isProVisual ? getNameEffectClass(customPro.nameEffect) : 'text-white'
                  }`}
                >
                  {profile.displayName}
                </h1>
                <AnimatedFlag code={profile.country} size="sm" />
                {isProVisual && <ProBadgeIcon badge={customPro.badge} className="w-4 h-4" />}
                {isProVisual && !isPaidPro && (
                  <span className="text-[10px] font-semibold text-[#D4AF37]">
                    · Vista Previa PRO
                  </span>
                )}
              </div>

              <p className="text-xs text-[#94A3B8] font-mono-tabular truncate">
                @{profile.username} · Elo {profile.elo} · Liga {currentDivision.name} #{currentRank} ·{' '}
                {currentLeaguePts} pts
              </p>

              <p className="text-[11px] text-[#10B981] font-medium">
                Toca para abrir Estudio PRO, Tarjeta Pública, QR y Vitrina →
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onReplayOnboarding && (
              <button
                type="button"
                onClick={onReplayOnboarding}
                className="min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] hover:border-[#D4AF37]/60 text-xs font-medium text-[#E2E8F0] btn-micro"
              >
                Ver bienvenida inicial
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] hover:border-[#475569] text-xs font-medium text-[#94A3B8] hover:text-white flex items-center gap-1.5 btn-micro"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cambiar sesión</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cuadrícula de Ventanas Dedicadas de Más */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-sm font-semibold text-[#CBD5E1]">
            Ecosistema del Jugador
          </h2>
          <span className="text-[11px] text-[#64748B]">
            {authMode === 'guest' ? 'Modo Invitado Offline' : 'Cuenta sincronizada'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {menuCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setSubWindow(card.id)}
                className="min-h-[76px] w-full text-left rounded-2xl p-4 premium-card hover:border-[#475569] flex items-center justify-between gap-3 transition-all btn-micro group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border border-white/10"
                    style={{
                      backgroundColor: `${card.accentColor}18`,
                      color: card.accentColor,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold text-white truncate">
                        {card.title}
                      </span>
                      {card.badgeText && (
                        <span className="text-[10px] font-semibold text-[#D4AF37]">
                          · {card.badgeText}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">{card.subtitle}</p>
                  </div>
                </div>

                <ChevronRight className="w-4 h-4 text-[#64748B] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
