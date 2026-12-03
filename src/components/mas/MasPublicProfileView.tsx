import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Calendar,
  Camera,
  Check,
  Copy,
  Crown,
  Download,
  Edit3,
  Eye,
  Flame,
  History,
  Lock,
  MapPin,
  Palette,
  QrCode,
  Share2,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { CHAMPIONS_LIST } from '../../data/champions';
import { getSavedGames } from '../../services/savedGamesService';
import {
  COUNTRY_OPTIONS,
  cropCircularAvatar,
  getCountryDisplay,
  persistProfileChanges,
} from '../../services/userService';
import type { BoardThemeId, PieceStyleId } from '../../types/chess';
import type {
  AvatarFrameId,
  FideTitle,
  NameEffectId,
  PlayerLevel,
  ProCustomization,
  ProfileBadgeId,
  ProfileCardBgId,
  SavedGameRecord,
  UserProfile,
} from '../../types/profile';
import { BOARD_THEMES, useBoardPreferences } from '../../utils/boardPreferences';
import {
  AVATAR_FRAMES,
  getEffectiveProCustomization,
  hasActiveProPlan,
  NAME_EFFECTS,
  PROFILE_BADGES,
  PROFILE_CARD_BGS,
} from '../../utils/proCustomization';
import { AnimatedFlag } from '../AnimatedFlag';
import { ChampionAvatar } from '../ChampionAvatar';
import { ChessPiece } from '../ChessPiece';
import { FramedAvatar, getNameEffectClass, ProBadgeIcon } from '../FramedAvatar';
import { SkillsRadarChart } from '../SkillsRadarChart';
import { LEAGUE_DIVISIONS } from './MasLeaguesView';

interface MasPublicProfileViewProps {
  profile: UserProfile;
  defeatedIds: string[];
  onUpdateProfile: (next: UserProfile) => void;
  onOpenGameInAnalyzer?: (rec: SavedGameRecord) => void;
  onOpenProPlans?: () => void;
}

const LEVELS: PlayerLevel[] = ['Principiante', 'Intermedio', 'Avanzado', 'Maestro'];
const FIDE_TITLES: FideTitle[] = [
  'Ninguno',
  'CM',
  'FM',
  'IM',
  'GM',
  'WCM',
  'WFM',
  'WIM',
  'WGM',
];

const LIMITED_BOARD_IDS: BoardThemeId[] = ['marmol-imperial', 'nogal-real', 'obsidiana-pro'];
const LIMITED_PIECE_OPTIONS: { id: PieceStyleId; label: string; subtitle: string }[] = [
  { id: 'imperial-gold', label: 'Mármol & Oro', subtitle: 'Piezas áureas de campeonato' },
  { id: 'obsidian-crystal', label: 'Obsidiana Real', subtitle: 'Cristal oscuro y platino' },
];

export const MasPublicProfileView: React.FC<MasPublicProfileViewProps> = ({
  profile,
  defeatedIds,
  onUpdateProfile,
  onOpenGameInAnalyzer,
  onOpenProPlans,
}) => {
  const [boardPrefs, updateBoardPrefs] = useBoardPreferences();
  const [editing, setEditing] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>(profile.displayName);
  const [draftUsername, setDraftUsername] = useState<string>(profile.username);
  const [draftCountry, setDraftCountry] = useState<string>(profile.country);
  const [draftDept, setDraftDept] = useState<string>(profile.department ?? '');
  const [draftMuni, setDraftMuni] = useState<string>(profile.municipality ?? '');
  const [draftFide, setDraftFide] = useState<FideTitle>(profile.fideTitle ?? 'Ninguno');
  const [draftLevel, setDraftLevel] = useState<PlayerLevel>(profile.level);
  const [draftBio, setDraftBio] = useState<string>(profile.bio);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [qrOpen, setQrOpen] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const [shareCardOpen, setShareCardOpen] = useState<boolean>(false);
  const [recentGames, setRecentGames] = useState<SavedGameRecord[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftName(profile.displayName);
    setDraftUsername(profile.username);
    setDraftCountry(profile.country);
    setDraftDept(profile.department ?? '');
    setDraftMuni(profile.municipality ?? '');
    setDraftFide(profile.fideTitle ?? 'Ninguno');
    setDraftLevel(profile.level);
    setDraftBio(profile.bio);
  }, [profile]);

  useEffect(() => {
    getSavedGames(profile.uid)
      .then((list) => setRecentGames(list.slice(0, 5)))
      .catch(() => {});
  }, [profile.uid]);

  useEffect(() => {
    if (!qrOpen) return;
    const url = `https://ajedrez.app/u/@${profile.username}`;
    QRCode.toDataURL(url, {
      width: 260,
      margin: 2,
      color: { dark: '#0F1115', light: '#F8FAFC' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [qrOpen, profile.username]);

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const cropped = await cropCircularAvatar(file);
      const res = await persistProfileChanges(profile, { avatarDataUrl: cropped });
      onUpdateProfile(res.profile);
      setSaveMessage('Avatar actualizado.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Error al procesar imagen.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await persistProfileChanges(profile, {
        displayName: draftName,
        username: draftUsername,
        country: draftCountry,
        department: draftDept.trim().slice(0, 60),
        municipality: draftMuni.trim().slice(0, 60),
        fideTitle: draftFide,
        level: draftLevel,
        bio: draftBio,
      });
      if (res.error) {
        setSaveMessage(res.error);
      } else {
        onUpdateProfile(res.profile);
        setEditing(false);
        setSaveMessage('Tarjeta pública guardada.');
      }
    } finally {
      setSaving(false);
    }
  };

  const ratings = profile.ratings ?? {
    bullet: profile.elo - 40,
    blitz: profile.elo,
    rapid: profile.elo + 50,
    classical: profile.elo + 20,
    puzzles: profile.elo + 150,
  };
  const leagueMeta =
    LEAGUE_DIVISIONS.find((d) => d.id === (profile.league?.divisionId ?? 'madera')) ??
    LEAGUE_DIVISIONS[0];
  const countryInfo = getCountryDisplay(profile.country);
  const createdDateStr = (() => {
    try {
      return new Date(profile.accountCreatedAt ?? Date.now()).toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'Reciente';
    }
  })();

  const shareUrl = `https://ajedrez.app/u/@${profile.username}`;
  const isPaidPro = hasActiveProPlan(profile);
  const isPro = isPaidPro || profile.proPreview;
  const customPro = getEffectiveProCustomization(profile);
  const cardBgMeta =
    PROFILE_CARD_BGS.find((b) => b.id === customPro.cardBackground) ?? PROFILE_CARD_BGS[0];

  const handleUpdateProCustomization = async (patch: Partial<ProCustomization>) => {
    const nextPro: ProCustomization = {
      ...customPro,
      ...patch,
    };
    const res = await persistProfileChanges(profile, {
      proCustomization: nextPro,
      proPreview: isPaidPro ? profile.proPreview : true,
    });
    onUpdateProfile(res.profile);
    setSaveMessage(
      isPaidPro
        ? 'Identidad Visual PRO actualizada.'
        : 'Vista Previa PRO aplicada en tu tarjeta.'
    );
  };

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Tarjeta Principal de Jugador */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border transition-all ${
          isPro ? cardBgMeta.className : 'premium-card'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            {/* Avatar Editable con Marco Animado PRO */}
            <div className="relative shrink-0">
              <FramedAvatar
                src={profile.avatarDataUrl}
                alt={profile.displayName}
                frame={isPro ? customPro.avatarFrame : 'none'}
                size="lg"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-0.5 -right-0.5 z-20 w-7 h-7 rounded-full bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] flex items-center justify-center border-2 border-[#0F1115] shadow"
                aria-label="Cambiar avatar"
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

            {/* Datos Identidad + Bandera Ondeando + Título FIDE + Efecto Nombre + Insignia */}
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {profile.fideTitle && profile.fideTitle !== 'Ninguno' && (
                  <span className="px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#0F1115] font-mono-tabular text-[11px] font-extrabold">
                    {profile.fideTitle}
                  </span>
                )}
                <h2
                  className={`font-display text-lg sm:text-xl font-bold truncate ${
                    isPro ? getNameEffectClass(customPro.nameEffect) : 'text-white'
                  }`}
                >
                  {profile.displayName}
                </h2>
                <AnimatedFlag code={profile.country} size="md" />
                {isPro && <ProBadgeIcon badge={customPro.badge} className="w-4 h-4" />}
                {isPro && !isPaidPro && (
                  <span className="text-[11px] font-semibold text-[#D4AF37]">
                    · Vista Previa PRO
                  </span>
                )}
              </div>

              <p className="text-xs font-mono-tabular text-[#94A3B8]">
                @{profile.username} · {countryInfo.name} · {profile.level}
              </p>

              {(profile.department || profile.municipality) && (
                <p className="text-xs text-[#CBD5E1] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                  <span>
                    {[profile.municipality, profile.department].filter(Boolean).join(', ')}
                  </span>
                </p>
              )}

              <p className="text-xs text-[#CBD5E1] leading-relaxed max-w-xl">
                {profile.bio || 'Sin biografía.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="min-h-[38px] px-3 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/60 text-xs font-semibold text-[#FDE68A] flex items-center gap-1.5 btn-micro"
            >
              <QrCode className="w-4 h-4 text-[#D4AF37]" />
              <span>Código QR de Cuenta</span>
            </button>

            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="min-h-[36px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] hover:border-[#10B981]/60 text-xs font-medium text-[#E2E8F0] flex items-center gap-1.5 btn-micro"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? 'Cerrar edición' : 'Editar tarjeta'}</span>
            </button>
          </div>
        </div>

        {/* Métricas de Actividad de Cuenta */}
        <div className="mt-4 pt-3.5 border-t border-[#2A2F3D]/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-xl bg-[#0F1115]/60 border border-[#2A2F3D]/70 px-3 py-2 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#94A3B8] shrink-0" />
            <div>
              <p className="text-[10px] text-[#94A3B8]">Cuenta creada</p>
              <p className="font-mono-tabular font-semibold text-white">{createdDateStr}</p>
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1115]/60 border border-[#2A2F3D]/70 px-3 py-2 flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#60A5FA] shrink-0" />
            <div>
              <p className="text-[10px] text-[#94A3B8]">Visitas al perfil</p>
              <p className="font-mono-tabular font-semibold text-white">
                {profile.profileViews ?? 28}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1115]/60 border border-[#2A2F3D]/70 px-3 py-2 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#10B981] shrink-0" />
            <div>
              <p className="text-[10px] text-[#94A3B8]">Amigos</p>
              <p className="font-mono-tabular font-semibold text-white">
                {profile.friendsCount ?? 3}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-[#0F1115]/60 border border-[#2A2F3D]/70 px-3 py-2 flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#F97316] shrink-0" />
            <div>
              <p className="text-[10px] text-[#94A3B8]">Racha diaria</p>
              <p className="font-mono-tabular font-semibold text-[#FDE68A]">
                {profile.dailyStreak ?? 5} días
              </p>
            </div>
          </div>
        </div>

        {saveMessage && (
          <p className="mt-3 text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 rounded-xl px-3 py-2">
            {saveMessage}
          </p>
        )}

        {editing && (
          <form
            onSubmit={handleSave}
            className="mt-4 pt-4 border-t border-[#2A2F3D] grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Nombre completo</label>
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
              <label className="block text-[11px] text-[#94A3B8] mb-1">@usuario</label>
              <input
                type="text"
                value={draftUsername}
                onChange={(e) => setDraftUsername(e.target.value)}
                required
                maxLength={20}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs font-mono-tabular text-white focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">País (LatAm y España)</label>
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
              <label className="block text-[11px] text-[#94A3B8] mb-1">Título Oficial FIDE</label>
              <select
                value={draftFide}
                onChange={(e) => setDraftFide(e.target.value as FideTitle)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              >
                {FIDE_TITLES.map((t) => (
                  <option key={t} value={t}>
                    {t === 'Ninguno' ? 'Sin título oficial' : t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Departamento / Estado</label>
              <input
                type="text"
                value={draftDept}
                onChange={(e) => setDraftDept(e.target.value)}
                placeholder="Ej. Antioquia, Buenos Aires, Madrid..."
                maxLength={60}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Municipio / Ciudad</label>
              <input
                type="text"
                value={draftMuni}
                onChange={(e) => setDraftMuni(e.target.value)}
                placeholder="Ej. Medellín, Rosario, Sevilla..."
                maxLength={60}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Nivel</label>
              <select
                value={draftLevel}
                onChange={(e) => setDraftLevel(e.target.value as PlayerLevel)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              >
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] text-[#94A3B8] mb-1">Biografía</label>
              <textarea
                rows={2}
                maxLength={220}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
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
                className="min-h-[38px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-xs btn-micro"
              >
                {saving ? 'Guardando...' : 'Guardar perfil'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Estudio de Identidad Visual PRO */}
      <div className="premium-card rounded-2xl p-4 sm:p-5 space-y-5 border-[#D4AF37]/45">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/50 flex items-center justify-center text-[#D4AF37]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Estudio de Identidad Visual PRO
              </h3>
              <p className="text-[11px] text-[#94A3B8]">
                {isPaidPro
                  ? 'Plan PRO activo · Personaliza tu estética en perfil y partidas en vivo'
                  : 'Vista Previa PRO · Prueba cada estilo en tu tarjeta y actívalo en Planes PRO'}
              </p>
            </div>
          </div>

          {!isPaidPro && onOpenProPlans && (
            <button
              type="button"
              onClick={onOpenProPlans}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#C39B28] text-[#0F1115] font-bold text-xs flex items-center gap-1.5 btn-micro"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Activar Plan PRO</span>
            </button>
          )}
        </div>

        {/* 1. Marcos Animados para Avatar */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#E2E8F0]">
            Marcos Animados para Avatar
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {AVATAR_FRAMES.map((frameOpt) => {
              const selected = customPro.avatarFrame === frameOpt.id;
              return (
                <button
                  key={frameOpt.id}
                  type="button"
                  onClick={() =>
                    handleUpdateProCustomization({ avatarFrame: frameOpt.id as AvatarFrameId })
                  }
                  className={`rounded-xl p-2.5 border flex flex-col items-center text-center gap-1.5 transition-all btn-micro ${
                    selected
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                      : 'bg-[#0F1115]/65 border-[#2A2F3D] text-[#CBD5E1] hover:border-[#475569]'
                  }`}
                >
                  <FramedAvatar
                    src={profile.avatarDataUrl}
                    alt={frameOpt.name}
                    frame={frameOpt.id}
                    size="sm"
                  />
                  <span className="text-[11px] font-semibold leading-tight">
                    {frameOpt.name}
                  </span>
                  {frameOpt.annualExclusive && (
                    <span className="text-[9px] text-[#D4AF37] flex items-center gap-0.5">
                      {profile.subscriptionPlan !== 'pro_anual' && <Lock className="w-2.5 h-2.5" />}
                      <span>Plan Anual</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Distintivo e Insignia junto al nombre */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#E2E8F0]">
            Distintivo Animado junto al Nombre
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PROFILE_BADGES.map((badgeOpt) => {
              const selected = customPro.badge === badgeOpt.id;
              return (
                <button
                  key={badgeOpt.id}
                  type="button"
                  onClick={() =>
                    handleUpdateProCustomization({ badge: badgeOpt.id as ProfileBadgeId })
                  }
                  className={`min-h-[42px] px-3 rounded-xl border flex items-center gap-2 text-xs font-semibold transition-all btn-micro ${
                    selected
                      ? 'bg-[#10B981]/15 border-[#10B981] text-white'
                      : 'bg-[#0F1115]/65 border-[#2A2F3D] text-[#CBD5E1] hover:border-[#475569]'
                  }`}
                >
                  {badgeOpt.id === 'none' ? (
                    <span className="w-3.5 h-3.5 rounded-full border border-[#475569] shrink-0" />
                  ) : (
                    <ProBadgeIcon badge={badgeOpt.id} className="w-4 h-4" />
                  )}
                  <span className="truncate">{badgeOpt.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Efectos Animados en Nombre Público */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#E2E8F0]">
            Efecto en el Nombre Público
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {NAME_EFFECTS.map((eff) => {
              const selected = customPro.nameEffect === eff.id;
              return (
                <button
                  key={eff.id}
                  type="button"
                  onClick={() =>
                    handleUpdateProCustomization({ nameEffect: eff.id as NameEffectId })
                  }
                  className={`rounded-xl p-3 border text-left transition-all btn-micro ${
                    selected
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                      : 'bg-[#0F1115]/65 border-[#2A2F3D] hover:border-[#475569]'
                  }`}
                >
                  <p className={`font-display text-sm font-bold truncate ${eff.className}`}>
                    {profile.displayName.split(' ')[0] || 'GranMaestro'}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">{eff.name}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Fondos Exclusivos de Tarjeta de Perfil */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#E2E8F0]">
            Fondo de Tarjeta de Perfil
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PROFILE_CARD_BGS.map((bg) => {
              const selected = customPro.cardBackground === bg.id;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() =>
                    handleUpdateProCustomization({ cardBackground: bg.id as ProfileCardBgId })
                  }
                  className={`rounded-xl p-2.5 border text-left transition-all btn-micro ${
                    selected ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/50' : 'border-[#2A2F3D]'
                  } ${bg.className}`}
                >
                  <p className="text-xs font-semibold text-white truncate">{bg.name}</p>
                  <p className="text-[10px] text-[#94A3B8] mt-0.5">
                    {selected ? 'Activo' : 'Aplicar'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Edición Limitada: Tableros y Piezas PRO */}
        <div className="pt-3 border-t border-[#2A2F3D] space-y-3">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#D4AF37]" />
            <p className="text-xs font-semibold text-[#FDE68A]">
              Edición Limitada PRO · Tableros y Piezas
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {LIMITED_BOARD_IDS.map((id) => {
              const t = BOARD_THEMES[id];
              const active = boardPrefs.boardTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateBoardPrefs({ boardTheme: id })}
                  className={`rounded-xl p-2.5 border flex items-center gap-3 text-left transition-all btn-micro ${
                    active
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                      : 'bg-[#0F1115]/65 border-[#2A2F3D] text-[#CBD5E1]'
                  }`}
                >
                  <div className="grid grid-cols-2 w-10 h-10 rounded-md overflow-hidden border border-white/15 shrink-0">
                    <span style={{ background: t.lightGradient ?? t.lightHex }} />
                    <span style={{ background: t.darkGradient ?? t.darkHex }} />
                    <span style={{ background: t.darkGradient ?? t.darkHex }} />
                    <span style={{ background: t.lightGradient ?? t.lightHex }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{t.name}</p>
                    <p className="text-[10px] text-[#D4AF37]">
                      {active ? 'En tablero' : 'Edición Limitada'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {LIMITED_PIECE_OPTIONS.map((p) => {
              const active = boardPrefs.pieceStyle === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateBoardPrefs({ pieceStyle: p.id })}
                  className={`rounded-xl p-2.5 border flex items-center gap-3 text-left transition-all btn-micro ${
                    active
                      ? 'bg-[#10B981]/15 border-[#10B981] text-white'
                      : 'bg-[#0F1115]/65 border-[#2A2F3D] text-[#CBD5E1]'
                  }`}
                >
                  <div className="w-9 h-9 shrink-0">
                    <ChessPiece type="k" color="w" styleOverride={p.id} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{p.label}</p>
                    <p className="text-[10px] text-[#94A3B8] truncate">{p.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desglose de Elos + Liga Actual */}
      <div className="premium-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-white">
            Desglose de Elos por Ritmo y Liga
          </h3>
          <span className="text-xs font-semibold" style={{ color: leagueMeta.accentHex }}>
            Liga {leagueMeta.name} (#{profile.league?.rank ?? 9})
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Bala', val: ratings.bullet, color: 'text-[#F59E0B]' },
            { label: 'Blitz', val: ratings.blitz, color: 'text-[#10B981]' },
            { label: 'Rápida', val: ratings.rapid, color: 'text-[#60A5FA]' },
            { label: 'Clásica', val: ratings.classical, color: 'text-[#D4AF37]' },
            { label: 'Puzzles', val: ratings.puzzles, color: 'text-[#F472B6]' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl p-3 bg-[#0F1115]/70 border border-[#2A2F3D] text-center"
            >
              <p className="text-[11px] text-[#94A3B8]">{item.label}</p>
              <p className={`font-mono-tabular text-xl font-bold mt-0.5 ${item.color}`}>
                {item.val}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Radar + Vitrina de Premios con "Compartir Logros" */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 premium-card rounded-2xl p-4">
          <h3 className="font-display text-base font-semibold text-white mb-2">
            Radar de Habilidades
          </h3>
          <SkillsRadarChart skills={profile.skills} proAccent={isPro} />
        </div>

        <div className="lg:col-span-7 premium-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#D4AF37]" />
              <h3 className="font-display text-base font-semibold text-white">
                Vitrina de Premios ({defeatedIds.length}/{CHAMPIONS_LIST.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShareCardOpen(true)}
              className="min-h-[34px] px-3 rounded-xl bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/60 text-[#FDE68A] text-xs font-semibold flex items-center gap-1.5 btn-micro"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Compartir Logros</span>
            </button>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
            {CHAMPIONS_LIST.map((champ) => {
              const unlocked = defeatedIds.includes(champ.id);
              return (
                <div
                  key={champ.id}
                  className={`rounded-xl p-1.5 border flex flex-col items-center text-center gap-1 ${
                    unlocked
                      ? `bg-[#0F1115]/85 border-[#D4AF37]/60 ${isPro ? 'pro-medal-glow' : ''}`
                      : 'bg-[#0F1115]/35 border-[#2A2F3D]/60 opacity-35 grayscale'
                  }`}
                  title={`${champ.name} (${champ.peakElo})`}
                >
                  <ChampionAvatar champion={champ} size="sm" defeated={unlocked} />
                  <span className="text-[9px] text-[#E2E8F0] truncate w-full">
                    {champ.shortName}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Historial Reciente */}
      <div className="premium-card rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#10B981]" />
          <h3 className="font-display text-base font-semibold text-white">
            Historial Reciente de Partidas
          </h3>
        </div>
        {recentGames.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            Aún no hay partidas guardadas en este dispositivo. Juega una partida para verla aquí.
          </p>
        ) : (
          <div className="space-y-2">
            {recentGames.map((g) => (
              <div
                key={g.id}
                className="rounded-xl px-3 py-2 bg-[#0F1115]/65 border border-[#2A2F3D] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">{g.title}</p>
                  <p className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Resultado {g.result} ·{' '}
                    {new Date(g.createdAt).toLocaleDateString('es-ES')}
                  </p>
                </div>
                {onOpenGameInAnalyzer && (
                  <button
                    type="button"
                    onClick={() => onOpenGameInAnalyzer(g)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/50 text-[#10B981] font-semibold text-[11px] shrink-0 btn-micro"
                  >
                    Revisar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Código QR de Cuenta */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQrOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-surface-elevated w-full max-w-xs rounded-3xl p-5 text-center space-y-4 border border-[#D4AF37]/50"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5">
                <QrCode className="w-4 h-4" />
                QR de Perfil Público
              </span>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="p-1 text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-2xl p-3 inline-flex items-center justify-center shadow-lg">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR de @${profile.username}`} className="w-48 h-48" />
              ) : (
                <div className="w-48 h-48 bg-slate-200 animate-pulse rounded-xl" />
              )}
            </div>

            <div>
              <p className="font-display text-base font-bold text-white">{profile.displayName}</p>
              <p className="font-mono-tabular text-xs text-[#10B981]">@{profile.username}</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shareUrl).catch(() => {});
                  setCopiedLink(true);
                  window.setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="min-h-[38px] rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs font-medium text-white flex items-center justify-center gap-1.5"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copiado' : 'Copiar URL'}</span>
              </button>
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`QR_${profile.username}.png`}
                  className="min-h-[38px] rounded-xl bg-[#10B981] text-[#0F1115] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Guardar QR</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Tarjeta Visual Compartible de Logros */}
      {shareCardOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShareCardOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl p-5 bg-gradient-to-br from-[#131720] via-[#1B1D26] to-[#1D1910] border border-[#D4AF37]/70 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wide text-[#D4AF37] flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                TARJETA DE LOGROS · AJEDREZ
              </span>
              <button
                type="button"
                onClick={() => setShareCardOpen(false)}
                className="p-1 text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <FramedAvatar
                src={profile.avatarDataUrl}
                alt={profile.displayName}
                frame={isPro ? customPro.avatarFrame : 'none'}
                size="md"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p
                    className={`font-display text-lg font-bold truncate ${
                      isPro ? getNameEffectClass(customPro.nameEffect) : 'text-white'
                    }`}
                  >
                    {profile.displayName}
                  </p>
                  {isPro && <ProBadgeIcon badge={customPro.badge} className="w-4 h-4" />}
                  <AnimatedFlag code={profile.country} size="sm" />
                </div>
                <p className="font-mono-tabular text-xs text-[#94A3B8]">
                  @{profile.username} · División {leagueMeta.name}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] p-2.5">
                <p className="text-[10px] text-[#94A3B8]">Elo Máximo</p>
                <p className="font-mono-tabular text-lg font-bold text-[#10B981]">{profile.elo}</p>
              </div>
              <div className="rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] p-2.5">
                <p className="text-[10px] text-[#94A3B8]">Campeones</p>
                <p className="font-mono-tabular text-lg font-bold text-[#D4AF37]">
                  {defeatedIds.length}/{CHAMPIONS_LIST.length}
                </p>
              </div>
              <div className="rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] p-2.5">
                <p className="text-[10px] text-[#94A3B8]">Brillantes !!</p>
                <p className="font-mono-tabular text-lg font-bold text-[#22D3EE]">
                  {profile.brilliantMovesCount ?? 4}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-center text-[#CBD5E1]">
              Lista para capturar pantalla o compartir tu progreso de torneo.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
