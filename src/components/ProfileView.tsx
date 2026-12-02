import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  Crown,
  Edit3,
  LogOut,
  Search,
  Sliders,
  Sparkles,
  Swords,
  Trophy,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CHAMPIONS_LIST } from '../data/champions';
import {
  COUNTRY_OPTIONS,
  cropCircularAvatar,
  getCountryDisplay,
  getFriendAndChallengeRequests,
  persistProfileChanges,
  respondToFriendRequest,
  searchCommunityPlayers,
  sendFriendOrChallengeRequest,
} from '../services/userService';
import type {
  AuthMode,
  FriendRequestRecord,
  PlayerLevel,
  UserProfile,
} from '../types/profile';
import { AuthGateCard } from './AuthGateCard';
import { ChampionAvatar } from './ChampionAvatar';
import { SkillsRadarChart } from './SkillsRadarChart';

interface ProfileViewProps {
  authMode: AuthMode;
  profile: UserProfile;
  defeatedIds: string[];
  onUpdateProfile: (next: UserProfile) => void;
  onEnterGuestMode: () => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
  onStartFriendChallenge?: () => void;
}

const LEVELS: PlayerLevel[] = ['Principiante', 'Intermedio', 'Avanzado', 'Maestro'];

export const ProfileView: React.FC<ProfileViewProps> = ({
  authMode,
  profile,
  defeatedIds,
  onUpdateProfile,
  onEnterGuestMode,
  onSignOut,
  onOpenSettings,
  onStartFriendChallenge,
}) => {
  const [editing, setEditing] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>(profile.displayName);
  const [draftUsername, setDraftUsername] = useState<string>(profile.username);
  const [draftCountry, setDraftCountry] = useState<string>(profile.country);
  const [draftBio, setDraftBio] = useState<string>(profile.bio);
  const [draftLevel, setDraftLevel] = useState<PlayerLevel>(profile.level);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Amigos y Comunidad
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [communityResults, setCommunityResults] = useState<UserProfile[]>([]);
  const [searchingUsers, setSearchingUsers] = useState<boolean>(false);
  const [requests, setRequests] = useState<FriendRequestRecord[]>([]);
  const [inspectedUser, setInspectedUser] = useState<UserProfile | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  useEffect(() => {
    setDraftName(profile.displayName);
    setDraftUsername(profile.username);
    setDraftCountry(profile.country);
    setDraftBio(profile.bio);
    setDraftLevel(profile.level);
  }, [profile]);

  const refreshSocial = useCallback(async () => {
    setSearchingUsers(true);
    try {
      const [users, reqs] = await Promise.all([
        searchCommunityPlayers(searchTerm, profile.uid),
        getFriendAndChallengeRequests(profile.uid),
      ]);
      setCommunityResults(users);
      setRequests(reqs);
    } finally {
      setSearchingUsers(false);
    }
  }, [searchTerm, profile.uid]);

  useEffect(() => {
    if (authMode !== 'signed-out') {
      refreshSocial().catch(() => {});
    }
  }, [authMode, refreshSocial]);

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const croppedDataUrl = await cropCircularAvatar(file);
      const res = await persistProfileChanges(profile, { avatarDataUrl: croppedDataUrl });
      onUpdateProfile(res.profile);
      setSaveMessage('Foto circular actualizada.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Error al recortar imagen.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await persistProfileChanges(profile, {
        displayName: draftName,
        username: draftUsername,
        country: draftCountry,
        bio: draftBio,
        level: draftLevel,
      });
      if (res.error) {
        setSaveMessage(res.error);
      } else {
        onUpdateProfile(res.profile);
        setEditing(false);
        setSaveMessage('Perfil actualizado correctamente.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProPreview = async () => {
    const nextPro = !profile.proPreview;
    const res = await persistProfileChanges(profile, { proPreview: nextPro });
    onUpdateProfile(res.profile);
  };

  const handleSendSocial = async (
    target: UserProfile,
    type: 'friend' | 'challenge'
  ) => {
    await sendFriendOrChallengeRequest({
      from: profile,
      to: target,
      type,
      timeControl: type === 'challenge' ? '5+0' : undefined,
    });
    setActionToast(
      type === 'friend'
        ? `Solicitud de amistad enviada a @${target.username}`
        : `Reto de partida (5+0) enviado a @${target.username}`
    );
    window.setTimeout(() => setActionToast(null), 3200);
    refreshSocial().catch(() => {});
  };

  const handleRespondRequest = async (id: string, status: 'accepted' | 'rejected') => {
    await respondToFriendRequest(id, status);
    refreshSocial().catch(() => {});
  };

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

  const countryInfo = getCountryDisplay(profile.country);
  const isPro = profile.proPreview;

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-10 space-y-4">
      {/* Cabecera superior de Perfil */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Perfil</h1>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            {authMode === 'guest'
              ? 'Modo Invitado Offline · Respaldo local activo'
              : 'Cuenta sincronizada en la nube'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Interruptor Vista Previa Modo PRO */}
          <button
            type="button"
            onClick={handleToggleProPreview}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isPro
                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#FDE68A]'
                : 'glass-card text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${isPro ? 'text-[#D4AF37]' : 'text-[#94A3B8]'}`} />
            <span>Vista previa Modo PRO</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[38px] px-3 rounded-xl glass-card text-xs font-medium text-[#94A3B8] hover:text-white flex items-center gap-1.5"
            title="Cambiar cuenta o modo de acceso"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cambiar sesión</span>
          </button>
        </div>
      </div>

      {/* Tarjeta Principal de Perfil Editable */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border transition-all ${
          isPro
            ? 'bg-gradient-to-br from-[#181B22]/95 via-[#1C1F2A]/95 to-[#1D1B14]/95 border-[#D4AF37]/60 shadow-[0_0_28px_rgba(212,175,55,0.12)]'
            : 'glass-card'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            {/* Avatar Circular con recorte desde galería */}
            <div className="relative shrink-0">
              <div
                className={`w-20 h-20 rounded-full overflow-hidden flex items-center justify-center bg-[#0F1115] ${
                  isPro
                    ? 'ring-2 ring-[#D4AF37] ring-offset-2 ring-offset-[#0F1115]'
                    : 'border border-[#2A2F3D]'
                }`}
              >
                {profile.avatarDataUrl ? (
                  <img
                    src={profile.avatarDataUrl}
                    alt={profile.displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-9 h-9 text-[#10B981]" />
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] flex items-center justify-center border-2 border-[#0F1115] shadow"
                title="Subir foto circular desde galería"
                aria-label="Subir foto circular desde galería"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarSelected}
                className="hidden"
              />
            </div>

            {/* Identidad y metadatos */}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  className={`font-display text-lg sm:text-xl font-bold truncate ${
                    isPro ? 'pro-name-shimmer' : 'text-white'
                  }`}
                >
                  {profile.displayName}
                </h2>
                {isPro && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D4AF37]">
                    <Crown className="w-3.5 h-3.5" />
                    PRO
                  </span>
                )}
              </div>

              <p className="text-xs text-[#94A3B8] font-mono-tabular">
                @{profile.username} · {countryInfo.flag} {countryInfo.name} · {profile.level}
              </p>

              <p className="text-xs text-[#CBD5E1] leading-relaxed max-w-xl pt-0.5">
                {profile.bio || 'Sin biografía.'}
              </p>
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
            <div className="text-left sm:text-right">
              <p className="text-[11px] text-[#94A3B8]">Elo Dinámico</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#10B981]">
                {profile.elo}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="min-h-[36px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? 'Cerrar edición' : 'Editar perfil'}</span>
            </button>
          </div>
        </div>

        {saveMessage && (
          <p className="mt-3 text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 rounded-xl px-3 py-2">
            {saveMessage}
          </p>
        )}

        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-4 pt-4 border-t border-[#2A2F3D] grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Nombre público</label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                required
                maxLength={44}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                Nombre de usuario (@único)
              </label>
              <input
                type="text"
                value={draftUsername}
                onChange={(e) => setDraftUsername(e.target.value)}
                required
                maxLength={20}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white font-mono-tabular focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">País</label>
              <select
                value={draftCountry}
                onChange={(e) => setDraftCountry(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Nivel</label>
              <select
                value={draftLevel}
                onChange={(e) => setDraftLevel(e.target.value as PlayerLevel)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] text-[#94A3B8] mb-1">Biografía</label>
              <textarea
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                rows={2}
                maxLength={220}
                className="w-full p-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs text-[#CBD5E1]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[38px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs"
              >
                {saving ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Radar de Habilidades + Estadísticas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-base font-semibold text-white">
              Radar de Habilidades
            </h3>
            <span className="text-[11px] text-[#94A3B8]">Calculado por desempeño</span>
          </div>
          <SkillsRadarChart skills={profile.skills} proAccent={isPro} />
        </div>

        <div className="lg:col-span-7 glass-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-display text-base font-semibold text-white">
                  Vitrina de Campeones Derrotados
                </h3>
              </div>
              <span className="font-mono-tabular text-xs text-[#D4AF37]">
                {defeatedIds.length} / {CHAMPIONS_LIST.length}
              </span>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
              {CHAMPIONS_LIST.map((champ) => {
                const unlocked = defeatedIds.includes(champ.id);
                return (
                  <div
                    key={champ.id}
                    className={`rounded-xl p-1.5 border flex flex-col items-center text-center gap-1 transition-all ${
                      unlocked
                        ? `bg-[#0F1115]/85 border-[#D4AF37]/60 opacity-100 ${
                            isPro ? 'pro-medal-glow' : ''
                          }`
                        : 'bg-[#0F1115]/35 border-[#2A2F3D]/60 opacity-35 grayscale'
                    }`}
                    title={`${champ.name} (${champ.peakElo})`}
                  >
                    <ChampionAvatar champion={champ} size="sm" defeated={unlocked} />
                    <span className="text-[9px] font-medium text-[#E2E8F0] truncate w-full">
                      {champ.shortName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#2A2F3D]/80 text-center">
            <div>
              <p className="text-[10px] text-[#94A3B8]">Partidas</p>
              <p className="font-mono-tabular text-sm font-bold text-white">
                {profile.stats.gamesPlayed}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#94A3B8]">Victorias</p>
              <p className="font-mono-tabular text-sm font-bold text-[#10B981]">
                {profile.stats.wins}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#94A3B8]">Puzzles</p>
              <p className="font-mono-tabular text-sm font-bold text-[#D4AF37]">
                {profile.stats.puzzlesSolved}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#94A3B8]">Aperturas</p>
              <p className="font-mono-tabular text-sm font-bold text-white">
                {profile.stats.openingsPracticed}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Comunidad y Sistema de Amigos */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#10B981]" />
            <h3 className="font-display text-base font-semibold text-white">
              Comunidad y Amigos
            </h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              refreshSocial().catch(() => {});
            }}
            className="flex items-center gap-2 w-full sm:w-auto"
          >
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar @usuario o nombre..."
                className="w-full min-h-[38px] pl-8 pr-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[38px] px-3 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs"
            >
              {searchingUsers ? '...' : 'Buscar'}
            </button>
          </form>
        </div>

        {actionToast && (
          <p className="text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 rounded-xl px-3 py-2">
            {actionToast}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {communityResults.map((player) => {
            const flag = getCountryDisplay(player.country).flag;
            return (
              <div
                key={player.uid}
                className="rounded-xl p-3 bg-[#0F1115]/60 border border-[#2A2F3D] flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => setInspectedUser(player)}
                  className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90"
                >
                  <div
                    className={`w-10 h-10 rounded-full bg-[#181B22] flex items-center justify-center shrink-0 ${
                      player.proPreview ? 'ring-1 ring-[#D4AF37]' : 'border border-[#2A2F3D]'
                    }`}
                  >
                    {player.avatarDataUrl ? (
                      <img
                        src={player.avatarDataUrl}
                        alt={player.displayName}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <User className="w-4 h-4 text-[#10B981]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold truncate ${
                        player.proPreview ? 'pro-name-shimmer' : 'text-white'
                      }`}
                    >
                      {player.displayName}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-[#94A3B8] truncate">
                      @{player.username} · {flag} · {player.elo}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSendSocial(player, 'friend')}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#181B22] border border-[#2A2F3D] text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1"
                    title="Enviar solicitud de amistad"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#10B981]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendSocial(player, 'challenge')}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#181B22] border border-[#2A2F3D] text-[11px] text-[#D4AF37] hover:border-[#D4AF37]/60 flex items-center gap-1"
                    title="Retar a partida"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>Retar</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Solicitudes y retos */}
        {requests.length > 0 && (
          <div className="pt-3 border-t border-[#2A2F3D]/80 space-y-2">
            <p className="text-xs font-semibold text-[#CBD5E1]">
              Solicitudes y retos recientes ({requests.length})
            </p>
            <div className="space-y-1.5">
              {requests.slice(0, 6).map((req) => {
                const isIncoming = req.toUid === profile.uid;
                return (
                  <div
                    key={req.id}
                    className="rounded-xl px-3 py-2 bg-[#0F1115]/55 border border-[#2A2F3D]/80 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span className="text-white font-medium">
                        {isIncoming ? req.fromDisplayName : req.toDisplayName}
                      </span>{' '}
                      <span className="text-[#94A3B8]">
                        ({req.type === 'friend' ? 'Amistad' : `Reto ${req.timeControl ?? '5+0'}`}) ·{' '}
                        {req.status === 'pending'
                          ? 'Pendiente'
                          : req.status === 'accepted'
                            ? 'Aceptada'
                            : 'Rechazada'}
                      </span>
                    </div>

                    {isIncoming && req.status === 'pending' ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, 'accepted')}
                          className="p-1.5 rounded-lg bg-[#10B981]/20 text-[#10B981]"
                          aria-label="Aceptar"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, 'rejected')}
                          className="p-1.5 rounded-lg bg-[#EF4444]/20 text-[#FCA5A5]"
                          aria-label="Rechazar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : req.type === 'challenge' && onStartFriendChallenge ? (
                      <button
                        type="button"
                        onClick={onStartFriendChallenge}
                        className="text-[11px] font-medium text-[#10B981] hover:underline shrink-0"
                      >
                        Abrir tablero
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Acceso rápido a ajustes visuales */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Fondo de pantalla y respuesta háptica
          </h3>
          <p className="text-xs text-[#94A3B8] mt-1">
            Configura fondos oscuros predefinidos o selecciona una imagen de tu galería.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Sliders className="w-4 h-4" />
          <span>Abrir ajustes visuales</span>
        </button>
      </div>

      {/* Modal de perfil público inspeccionado */}
      {inspectedUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-card rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4
                  className={`font-display text-lg font-bold ${
                    inspectedUser.proPreview ? 'pro-name-shimmer' : 'text-white'
                  }`}
                >
                  {inspectedUser.displayName}
                </h4>
                <p className="text-xs font-mono-tabular text-[#94A3B8]">
                  @{inspectedUser.username} · {getCountryDisplay(inspectedUser.country).flag}{' '}
                  {inspectedUser.level} · Elo {inspectedUser.elo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedUser(null)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#CBD5E1]">{inspectedUser.bio}</p>

            <SkillsRadarChart
              skills={inspectedUser.skills}
              proAccent={inspectedUser.proPreview}
            />

            <div className="flex items-center justify-between text-xs text-[#CBD5E1] pt-2 border-t border-[#2A2F3D]">
              <span className="flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#D4AF37]" />
                Campeones derrotados: {inspectedUser.defeatedChampions.length}
              </span>
              <span className="font-mono-tabular">
                {inspectedUser.stats.wins}V / {inspectedUser.stats.gamesPlayed}P
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
