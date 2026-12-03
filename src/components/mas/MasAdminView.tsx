import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { auth } from '../../firebase';
import {
  adminFetchUsers,
  adminUpdateUserAccount,
  computeExpirationDate,
  generateAndSaveRedeemCode,
  listRedeemCodes,
  type AdminManagedUser,
} from '../../services/proRedeemService';
import type {
  AntiCheatStatus,
  FideTitle,
  RedeemCodeRecord,
  SubscriptionPlanId,
} from '../../types/profile';
import { getPlanLabel, isAdminEmail } from '../../utils/proCustomization';
import { FramedAvatar } from '../FramedAvatar';

const FIDE_OPTIONS: FideTitle[] = [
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

export const MasAdminView: React.FC = () => {
  const currentEmail = auth?.currentUser?.email ?? '';
  const authorized = isAdminEmail(currentEmail);

  const [selectedPlan, setSelectedPlan] = useState<Exclude<SubscriptionPlanId, 'none'>>(
    'pro_mensual'
  );
  const [generating, setGenerating] = useState<boolean>(false);
  const [latestCode, setLatestCode] = useState<RedeemCodeRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [codes, setCodes] = useState<RedeemCodeRecord[]>([]);
  const [loadingCodes, setLoadingCodes] = useState<boolean>(false);

  // Gestión de Usuarios
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [userFilter, setUserFilter] = useState<'all' | 'flagged'>('all');
  const [users, setUsers] = useState<AdminManagedUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setAdminToast(msg);
    window.setTimeout(() => setAdminToast(null), 3200);
  };

  const refreshCodes = useCallback(async () => {
    if (!authorized) return;
    setLoadingCodes(true);
    try {
      const list = await listRedeemCodes();
      setCodes(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar códigos.');
    } finally {
      setLoadingCodes(false);
    }
  }, [authorized]);

  const refreshUsers = useCallback(async () => {
    if (!authorized) return;
    setLoadingUsers(true);
    try {
      const list = await adminFetchUsers(searchTerm);
      setUsers(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al buscar usuarios.');
    } finally {
      setLoadingUsers(false);
    }
  }, [authorized, searchTerm]);

  useEffect(() => {
    if (authorized) {
      refreshCodes().catch(() => {});
      refreshUsers().catch(() => {});
    }
  }, [authorized, refreshCodes, refreshUsers]);

  if (!authorized) {
    return (
      <div className="premium-card rounded-2xl p-6 text-center space-y-2 border-red-500/40">
        <ShieldAlert className="w-8 h-8 text-red-400 mx-auto" />
        <h2 className="font-display text-lg font-bold text-white">Acceso Restringido</h2>
        <p className="text-xs text-[#94A3B8]">
          Este panel está reservado exclusivamente para la cuenta de administrador verificada.
        </p>
      </div>
    );
  }

  const handleGenerateCode = async () => {
    setGenerating(true);
    try {
      const created = await generateAndSaveRedeemCode(selectedPlan);
      setLatestCode(created);
      setCodes((prev) => [created, ...prev]);
      showToast(`Código ${created.code} guardado en Firebase.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo generar el código.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCodeForChat = (codeRec: RedeemCodeRecord) => {
    const msg = `¡Tu plan ${getPlanLabel(codeRec.plan)} en Ajedrez está listo! Ingresa este código en Planes PRO: ${codeRec.code}`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    setCopiedCode(codeRec.code);
    window.setTimeout(() => setCopiedCode(null), 2200);
  };

  const handleQuickPlanToggle = async (
    target: AdminManagedUser,
    nextPlan: SubscriptionPlanId
  ) => {
    try {
      const expiresAt =
        nextPlan === 'none' ? null : computeExpirationDate(nextPlan);
      await adminUpdateUserAccount(target.profile.uid, {
        subscriptionPlan: nextPlan,
        subscriptionExpiresAt: expiresAt,
        proPreview: nextPlan !== 'none',
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.profile.uid === target.profile.uid
            ? {
                ...u,
                profile: {
                  ...u.profile,
                  subscriptionPlan: nextPlan,
                  subscriptionExpiresAt: expiresAt,
                  proPreview: nextPlan !== 'none',
                },
              }
            : u
        )
      );
      showToast(
        `Plan actualizado a ${getPlanLabel(nextPlan)} para @${target.profile.username}.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar plan.');
    }
  };

  const handleAssignFideTitle = async (target: AdminManagedUser, fideTitle: FideTitle) => {
    try {
      await adminUpdateUserAccount(target.profile.uid, { fideTitle });
      setUsers((prev) =>
        prev.map((u) =>
          u.profile.uid === target.profile.uid
            ? { ...u, profile: { ...u.profile, fideTitle } }
            : u
        )
      );
      showToast(`Título FIDE (${fideTitle}) asignado a @${target.profile.username}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al asignar título.');
    }
  };

  const handleAntiCheatAction = async (
    target: AdminManagedUser,
    status: AntiCheatStatus
  ) => {
    const nextAntiCheat = {
      status,
      suspiciousWinStreak: status === 'clean' ? 0 : target.profile.antiCheat?.suspiciousWinStreak ?? 10,
      lastHighAccuracyPct: status === 'clean' ? 0 : target.profile.antiCheat?.lastHighAccuracyPct ?? 99,
      updatedAt: new Date().toISOString(),
    };
    try {
      await adminUpdateUserAccount(target.profile.uid, { antiCheat: nextAntiCheat });
      setUsers((prev) =>
        prev.map((u) =>
          u.profile.uid === target.profile.uid
            ? { ...u, profile: { ...u.profile, antiCheat: nextAntiCheat } }
            : u
        )
      );
      showToast(`Estado Anti-Trampas (${status}) actualizado en @${target.profile.username}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al actualizar estado.');
    }
  };

  const visibleUsers =
    userFilter === 'flagged'
      ? users.filter(
          (u) =>
            u.profile.antiCheat?.status &&
            u.profile.antiCheat.status !== 'clean'
        )
      : users;

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Cabecera Admin */}
      <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#1C212D] via-[#1C1914] to-[#12161E] border border-[#D4AF37]/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37]/60 flex items-center justify-center text-[#D4AF37]">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#D4AF37]">
              Panel Admin Autorizado · {currentEmail}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              Códigos PRO, Usuarios y Anti-Trampas
            </h2>
          </div>
        </div>
      </div>

      {adminToast && (
        <div className="rounded-xl px-3.5 py-2.5 bg-[#10B981]/15 border border-[#10B981]/50 text-xs font-medium text-[#10B981]">
          {adminToast}
        </div>
      )}

      {/* 1. GENERADOR DE CÓDIGOS CANJEABLES EN 1 CLIC */}
      <div className="premium-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
            <h3 className="font-display text-base font-bold text-white">
              Generador de Códigos Canjeables
            </h3>
          </div>
          <button
            type="button"
            onClick={() => refreshCodes()}
            className="text-xs text-[#94A3B8] hover:text-white flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCodes ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'solo_insignia', label: 'Solo Insignia' },
              { id: 'pro_mensual', label: 'PRO Mensual' },
              { id: 'pro_anual', label: 'PRO Anual' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedPlan(opt.id)}
              className={`min-h-[42px] px-2.5 rounded-xl border text-xs font-semibold transition-all btn-micro ${
                selectedPlan === opt.id
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#FDE68A]'
                  : 'bg-[#0F1115]/70 border-[#2A2F3D] text-[#94A3B8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={generating}
          onClick={handleGenerateCode}
          className="w-full min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-50 text-[#0F1115] font-bold text-xs flex items-center justify-center gap-2 btn-micro"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>Generar Código Aleatorio en Firestore</span>
        </button>

        {latestCode && (
          <div className="rounded-2xl p-3.5 bg-[#0F1115]/85 border border-[#D4AF37]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#94A3B8]">
                Último código generado ({getPlanLabel(latestCode.plan)})
              </p>
              <p className="font-mono-tabular text-lg font-bold text-[#FDE68A]">
                {latestCode.code}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopyCodeForChat(latestCode)}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0F1115] font-bold text-xs flex items-center justify-center gap-1.5 btn-micro shrink-0"
            >
              {copiedCode === latestCode.code ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedCode === latestCode.code
                  ? 'Mensaje copiado'
                  : 'Copiar código para enviar por WhatsApp/Telegram'}
              </span>
            </button>
          </div>
        )}

        {/* 2. LISTA DE CÓDIGOS CREADOS */}
        <div className="space-y-2 pt-2 border-t border-[#2A2F3D]">
          <p className="text-xs font-semibold text-[#CBD5E1]">
            Historial de Códigos ({codes.length})
          </p>
          {codes.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              Aún no se han generado códigos en Firestore.
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto thin-scrollbar space-y-1.5 pr-1">
              {codes.map((c) => (
                <div
                  key={c.code}
                  className="rounded-xl px-3 py-2 bg-[#0F1115]/65 border border-[#2A2F3D] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-mono-tabular font-bold text-white">{c.code}</p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {getPlanLabel(c.plan)} ·{' '}
                      {c.used ? (
                        <span className="text-[#D4AF37]">
                          Canjeado por @{c.usedByUsername || c.usedBy?.slice(0, 8)}
                        </span>
                      ) : (
                        <span className="text-[#10B981]">Disponible</span>
                      )}
                    </p>
                  </div>

                  {!c.used && (
                    <button
                      type="button"
                      onClick={() => handleCopyCodeForChat(c)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#181B22] border border-[#2A2F3D] text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1"
                    >
                      {copiedCode === c.code ? (
                        <Check className="w-3 h-3 text-[#10B981]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>Copiar</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. GESTIÓN DE USUARIOS (BUSCADOR @USUARIO / CORREO + PRO + FIDE + ANTI-TRAMPAS) */}
      <div className="premium-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#10B981]" />
            <h3 className="font-display text-base font-bold text-white">
              Gestión de Usuarios y Revisión Anti-Trampas
            </h3>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D]">
            <button
              type="button"
              onClick={() => setUserFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                userFilter === 'all' ? 'bg-[#10B981] text-[#0F1115]' : 'text-[#94A3B8]'
              }`}
            >
              Todos ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setUserFilter('flagged')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                userFilter === 'flagged' ? 'bg-amber-500 text-[#0F1115]' : 'text-[#94A3B8]'
              }`}
            >
              Vigilados / Baneados
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            refreshUsers().catch(() => {});
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por @usuario, nombre o correo..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
            />
          </div>
          <button
            type="submit"
            disabled={loadingUsers}
            className="min-h-[40px] px-4 rounded-xl bg-[#10B981] text-[#0F1115] font-bold text-xs btn-micro"
          >
            {loadingUsers ? '...' : 'Buscar'}
          </button>
        </form>

        <div className="space-y-2.5">
          {visibleUsers.length === 0 ? (
            <p className="text-xs text-[#64748B] text-center py-4">
              No hay usuarios coincidentes con ese filtro.
            </p>
          ) : (
            visibleUsers.map((entry) => {
              const u = entry.profile;
              const isPro =
                u.subscriptionPlan === 'pro_mensual' ||
                u.subscriptionPlan === 'pro_anual' ||
                u.subscriptionPlan === 'solo_insignia';
              const acStatus = u.antiCheat?.status ?? 'clean';

              return (
                <div
                  key={u.uid}
                  className="rounded-2xl p-3.5 bg-[#0F1115]/70 border border-[#2A2F3D] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <FramedAvatar
                        src={u.avatarDataUrl}
                        alt={u.displayName}
                        frame={u.proCustomization?.avatarFrame ?? 'none'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">
                          {u.fideTitle && u.fideTitle !== 'Ninguno' ? `${u.fideTitle} ` : ''}
                          {u.displayName}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                          @{u.username} · Elo {u.elo}
                          {entry.emailLower ? ` · ${entry.emailLower}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <span className={isPro ? 'text-[#D4AF37]' : 'text-[#64748B]'}>
                        {getPlanLabel(u.subscriptionPlan)}
                      </span>
                      <span className="text-[#475569]">·</span>
                      <span
                        className={
                          acStatus === 'clean'
                            ? 'text-[#10B981]'
                            : acStatus === 'monitoring'
                              ? 'text-amber-400'
                              : 'text-red-400'
                        }
                      >
                        {acStatus === 'clean'
                          ? 'Limpia'
                          : acStatus === 'monitoring'
                            ? 'Vigilada'
                            : acStatus === 'suspended'
                              ? 'Suspendida'
                              : 'Baneada'}
                      </span>
                    </div>
                  </div>

                  {/* Controles rápidos de Admin en 1 clic */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#2A2F3D]/70">
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickPlanToggle(entry, isPro ? 'none' : 'pro_mensual')
                      }
                      className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 border btn-micro ${
                        isPro
                          ? 'bg-red-500/15 border-red-500/40 text-red-300'
                          : 'bg-[#D4AF37]/20 border-[#D4AF37]/60 text-[#FDE68A]'
                      }`}
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isPro ? 'Desactivar PRO' : 'Activar PRO Mensual'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickPlanToggle(entry, 'pro_anual')}
                      className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold bg-[#10B981]/15 border border-[#10B981]/50 text-[#10B981] btn-micro"
                    >
                      Activar PRO Anual
                    </button>

                    <select
                      value={u.fideTitle ?? 'Ninguno'}
                      onChange={(e) =>
                        handleAssignFideTitle(entry, e.target.value as FideTitle)
                      }
                      aria-label={`Título FIDE para ${u.username}`}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#181B22] border border-[#2A2F3D] text-[11px] text-white"
                    >
                      {FIDE_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          FIDE: {t}
                        </option>
                      ))}
                    </select>

                    {acStatus !== 'clean' ? (
                      <button
                        type="button"
                        onClick={() => handleAntiCheatAction(entry, 'clean')}
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/50 text-[#10B981] text-[11px] font-semibold flex items-center gap-1"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Restaurar limpia</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAntiCheatAction(entry, 'suspended')}
                        className="min-h-[34px] px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/45 text-amber-300 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Suspender</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
