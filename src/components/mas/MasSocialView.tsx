import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  EyeOff,
  MessageSquare,
  Search,
  Send,
  Shield,
  Share2,
  Swords,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_PRIVACY_SETTINGS,
  getFriendAndChallengeRequests,
  loadDirectChats,
  persistProfileChanges,
  respondToFriendRequest,
  searchCommunityPlayers,
  sendDirectChatMessage,
  sendFriendOrChallengeRequest,
} from '../../services/userService';
import type {
  DirectChatMessage,
  FriendRequestRecord,
  PrivacyScope,
  PrivacySettings,
  UserProfile,
} from '../../types/profile';
import { AnimatedFlag } from '../AnimatedFlag';

interface MasSocialViewProps {
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
  onStartFriendChallenge: () => void;
}

const SCOPE_LABELS: Record<PrivacyScope, string> = {
  everyone: 'Todos',
  friends: 'Solo amigos',
  nobody: 'Nadie',
};

export const MasSocialView: React.FC<MasSocialViewProps> = ({
  profile,
  onUpdateProfile,
  onStartFriendChallenge,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [players, setPlayers] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState<boolean>(false);
  const [requests, setRequests] = useState<FriendRequestRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Chat Privado
  const [activePeer, setActivePeer] = useState<UserProfile | null>(null);
  const [directMessages, setDirectMessages] = useState<DirectChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');

  // Invitar Amigos
  const [inviteOpen, setInviteOpen] = useState<boolean>(false);
  const [roomCode] = useState<string>(() =>
    `AJZ-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
  );
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);

  const privacy = profile.privacy ?? DEFAULT_PRIVACY_SETTINGS;

  const refreshSocial = useCallback(async () => {
    setSearching(true);
    try {
      const [found, reqs] = await Promise.all([
        searchCommunityPlayers(searchTerm, profile.uid),
        getFriendAndChallengeRequests(profile.uid),
      ]);
      setPlayers(found);
      setRequests(reqs);
      if (!activePeer && found.length > 0) {
        setActivePeer(found[0]);
      }
    } finally {
      setSearching(false);
    }
  }, [searchTerm, profile.uid, activePeer]);

  useEffect(() => {
    refreshSocial().catch(() => {});
  }, [refreshSocial]);

  useEffect(() => {
    if (activePeer) {
      setDirectMessages(loadDirectChats(activePeer.uid));
    }
  }, [activePeer]);

  const handleAction = async (target: UserProfile, type: 'friend' | 'challenge') => {
    await sendFriendOrChallengeRequest({
      from: profile,
      to: target,
      type,
      timeControl: type === 'challenge' ? '5+0' : undefined,
    });
    setToast(
      type === 'friend'
        ? `Solicitud de amistad enviada a @${target.username}`
        : `Reto enviado a @${target.username}`
    );
    window.setTimeout(() => setToast(null), 3000);
    refreshSocial().catch(() => {});
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || !chatInput.trim()) return;
    const updated = sendDirectChatMessage({
      id: `dm_${Date.now()}`,
      peerUid: activePeer.uid,
      senderUid: profile.uid,
      senderName: profile.displayName,
      text: chatInput.trim().slice(0, 240),
      createdAt: new Date().toISOString(),
    });
    setDirectMessages(updated);
    setChatInput('');
  };

  const updatePrivacy = async (patch: Partial<PrivacySettings>) => {
    const nextPrivacy: PrivacySettings = { ...privacy, ...patch };
    const res = await persistProfileChanges(profile, { privacy: nextPrivacy });
    onUpdateProfile(res.profile);
  };

  const inviteLink = `${typeof window !== 'undefined' ? window.location.origin : 'https://ajedrez.app'}/?sala=${roomCode}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(
    `Te reto a una partida en Ajedrez (@${profile.username}). Código de sala: ${roomCode} · ${inviteLink}`
  )}`;

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Buscador + Invitar Amigos */}
      <div className="premium-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            refreshSocial().catch(() => {});
          }}
          className="flex items-center gap-2 flex-1"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar amigos por @usuario..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-3.5 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] hover:border-[#10B981] text-xs font-semibold text-white"
          >
            {searching ? '...' : 'Buscar'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-xs flex items-center justify-center gap-1.5 btn-micro shrink-0"
        >
          <Share2 className="w-4 h-4" />
          <span>Invitar Amigos</span>
        </button>
      </div>

      {toast && (
        <p className="text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 rounded-xl px-3 py-2">
          {toast}
        </p>
      )}

      {/* Jugadores + Chat Privado */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-2.5">
          <div className="premium-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#10B981]" />
              <h3 className="font-display text-sm font-bold text-white">
                Jugadores y Amigos
              </h3>
            </div>

            <div className="space-y-2">
              {players.map((p) => (
                <div
                  key={p.uid}
                  className={`rounded-xl p-2.5 border flex items-center justify-between gap-2 ${
                    activePeer?.uid === p.uid
                      ? 'bg-[#10B981]/10 border-[#10B981]/60'
                      : 'bg-[#0F1115]/65 border-[#2A2F3D]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActivePeer(p)}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#181B22] border border-[#2A2F3D] flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-[#10B981]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-semibold text-white truncate">
                          {p.displayName}
                        </p>
                        <AnimatedFlag code={p.country} size="sm" />
                      </div>
                      <p className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                        @{p.username} · Elo {p.elo}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActivePeer(p)}
                      className="min-h-[32px] px-2 rounded-lg bg-[#181B22] border border-[#2A2F3D] text-[#60A5FA]"
                      title="Abrir chat privado"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(p, 'friend')}
                      className="min-h-[32px] px-2 rounded-lg bg-[#181B22] border border-[#2A2F3D] text-[#10B981]"
                      title="Agregar amigo"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(p, 'challenge')}
                      className="min-h-[32px] px-2 rounded-lg bg-[#181B22] border border-[#2A2F3D] text-[#D4AF37]"
                      title="Retar"
                    >
                      <Swords className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {requests.length > 0 && (
              <div className="pt-3 border-t border-[#2A2F3D] space-y-1.5">
                <p className="text-xs font-semibold text-[#CBD5E1]">
                  Solicitudes recientes ({requests.length})
                </p>
                {requests.slice(0, 5).map((req) => {
                  const incoming = req.toUid === profile.uid;
                  return (
                    <div
                      key={req.id}
                      className="rounded-lg px-2.5 py-2 bg-[#0F1115]/60 border border-[#2A2F3D] flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-[#E2E8F0]">
                        {incoming ? req.fromDisplayName : req.toDisplayName} ·{' '}
                        <span className="text-[#94A3B8]">
                          {req.type === 'friend' ? 'Amistad' : `Reto ${req.timeControl ?? '5+0'}`} (
                          {req.status})
                        </span>
                      </span>
                      {incoming && req.status === 'pending' ? (
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              respondToFriendRequest(req.id, 'accepted').then(() => refreshSocial())
                            }
                            className="p-1 rounded bg-[#10B981]/20 text-[#10B981]"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              respondToFriendRequest(req.id, 'rejected').then(() => refreshSocial())
                            }
                            className="p-1 rounded bg-red-500/20 text-red-400"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : req.type === 'challenge' ? (
                        <button
                          type="button"
                          onClick={onStartFriendChallenge}
                          className="text-[11px] font-semibold text-[#10B981] hover:underline"
                        >
                          Jugar
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Chat Privado con Amigo */}
        <div className="lg:col-span-6 premium-card rounded-2xl p-4 flex flex-col h-[360px]">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#2A2F3D]">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare className="w-4 h-4 text-[#60A5FA] shrink-0" />
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-white truncate">
                  {activePeer ? `Chat con ${activePeer.displayName}` : 'Chat Privado'}
                </h3>
                <p className="font-mono-tabular text-[10px] text-[#94A3B8]">
                  {activePeer ? `@${activePeer.username}` : 'Selecciona un amigo'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto thin-scrollbar py-3 space-y-2">
            {directMessages.length === 0 ? (
              <p className="text-xs text-[#94A3B8] text-center pt-10">
                Envía un mensaje directo para coordinar una partida o analizar juntos.
              </p>
            ) : (
              directMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl px-3 py-2 text-xs border ${
                    m.senderUid === profile.uid
                      ? 'bg-[#10B981]/15 border-[#10B981]/40 ml-8 text-white'
                      : 'bg-[#0F1115]/70 border-[#2A2F3D] mr-8 text-[#CBD5E1]'
                  }`}
                >
                  <p>{m.text}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendChat} className="pt-2 border-t border-[#2A2F3D] flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={!activePeer}
              placeholder={activePeer ? 'Mensaje privado...' : 'Elige un jugador primero'}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
            />
            <button
              type="submit"
              disabled={!activePeer || !chatInput.trim()}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-45 text-[#0F1115] font-bold text-xs flex items-center gap-1"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar</span>
            </button>
          </form>
        </div>
      </div>

      {/* Panel de Privacidad Granular */}
      <div className="premium-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2A2F3D]">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#D4AF37]" />
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Privacidad Granular
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Controla exactamente quién puede encontrarte, escribirte o ver tu actividad.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => updatePrivacy({ anonymousMode: !privacy.anonymousMode })}
            className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 btn-micro ${
              privacy.anonymousMode
                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#FDE68A]'
                : 'bg-[#0F1115]/80 border-[#2A2F3D] text-[#CBD5E1]'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Modo Anónimo: {privacy.anonymousMode ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(
            [
              { key: 'discoverableBy', label: 'Quién puede encontrarte' },
              { key: 'friendRequestsFrom', label: 'Solicitudes de amistad' },
              { key: 'clubInvitesFrom', label: 'Invitaciones a clubes o torneos' },
              { key: 'showFriendsListTo', label: 'Ver tu lista de amigos' },
              { key: 'showActivityTo', label: 'Ver tu actividad' },
              { key: 'allowCommentsFrom', label: 'Comentar en tu perfil' },
            ] as const
          ).map((row) => (
            <div
              key={row.key}
              className="rounded-xl p-3 bg-[#0F1115]/65 border border-[#2A2F3D] space-y-2"
            >
              <p className="text-xs font-medium text-[#E2E8F0]">{row.label}</p>
              <div className="grid grid-cols-3 gap-1">
                {(['everyone', 'friends', 'nobody'] as PrivacyScope[]).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => updatePrivacy({ [row.key]: scope })}
                    className={`py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${
                      privacy[row.key] === scope
                        ? 'bg-[#10B981] text-[#0F1115]'
                        : 'bg-[#181B22] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {SCOPE_LABELS[scope]}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal Invitar Amigos (WhatsApp + Código de Sala) */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInviteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-surface-elevated w-full max-w-sm rounded-3xl p-5 space-y-4 border border-[#10B981]/40"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Invitar Amigos</h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1 text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl p-3.5 bg-[#0F1115]/85 border border-[#2A2F3D] text-center">
              <p className="text-[11px] text-[#94A3B8]">Código de Sala Privada</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#D4AF37] tracking-wider mt-1">
                {roomCode}
              </p>
            </div>

            <div className="space-y-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] rounded-xl bg-[#25D366] hover:bg-[#1EBE5C] text-[#0F1115] font-bold text-xs flex items-center justify-center gap-2 btn-micro"
              >
                <Share2 className="w-4 h-4" />
                <span>Enviar invitación por WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(inviteLink).catch(() => {});
                  setCopiedInvite(true);
                  window.setTimeout(() => setCopiedInvite(false), 2000);
                }}
                className="w-full min-h-[40px] rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs font-medium text-white flex items-center justify-center gap-2"
              >
                {copiedInvite ? (
                  <Check className="w-4 h-4 text-[#10B981]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedInvite ? 'Enlace copiado' : 'Copiar enlace y código'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
