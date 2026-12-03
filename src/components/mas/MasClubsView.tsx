import React, { useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Flame,
  MessageSquare,
  Plus,
  Search,
  Send,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  addClubMessage,
  COUNTRY_OPTIONS,
  loadClubMessages,
  loadClubs,
  saveClubs,
} from '../../services/userService';
import type { ClubItem, ClubMessage, UserProfile } from '../../types/profile';
import { AnimatedFlag } from '../AnimatedFlag';

interface MasClubsViewProps {
  profile: UserProfile;
}

const EMBLEM_ICONS: Record<ClubItem['emblem'], React.FC<{ className?: string }>> = {
  crown: Crown,
  shield: Shield,
  knight: Users,
  flame: Flame,
  trophy: Trophy,
};

export const MasClubsView: React.FC<MasClubsViewProps> = ({ profile }) => {
  const [clubs, setClubs] = useState<ClubItem[]>(() => loadClubs());
  const [queryText, setQueryText] = useState<string>('');
  const [selectedClubId, setSelectedClubId] = useState<string>(() => {
    const loaded = loadClubs();
    return loaded.find((c) => c.joined)?.id ?? loaded[0]?.id ?? '';
  });
  const [messages, setMessages] = useState<ClubMessage[]>([]);
  const [draftMsg, setDraftMsg] = useState<string>('');

  // Modal Crear Club
  const [createOpen, setCreateOpen] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newDesc, setNewDesc] = useState<string>('');
  const [newEmblem, setNewEmblem] = useState<ClubItem['emblem']>('crown');
  const [newAccent, setNewAccent] = useState<string>('#10B981');

  useEffect(() => {
    saveClubs(clubs);
  }, [clubs]);

  useEffect(() => {
    if (selectedClubId) {
      setMessages(loadClubMessages(selectedClubId));
    }
  }, [selectedClubId]);

  const filteredClubs = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return clubs;
    return clubs.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [clubs, queryText]);

  const activeClub = clubs.find((c) => c.id === selectedClubId) ?? clubs[0];

  const toggleJoin = (clubId: string) => {
    setClubs((prev) =>
      prev.map((c) =>
        c.id === clubId
          ? {
              ...c,
              joined: !c.joined,
              membersCount: c.joined ? Math.max(1, c.membersCount - 1) : c.membersCount + 1,
            }
          : c
      )
    );
    setSelectedClubId(clubId);
  };

  const handleCreateClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created: ClubItem = {
      id: `club_${Date.now()}`,
      name: newName.trim().slice(0, 44),
      description:
        newDesc.trim().slice(0, 140) ||
        'Club creado para estudio táctico, partidas temáticas y torneos internos.',
      emblem: newEmblem,
      accentHex: newAccent,
      country: profile.country,
      membersCount: 1,
      avgElo: profile.elo,
      joined: true,
    };
    setClubs((prev) => [created, ...prev]);
    setSelectedClubId(created.id);
    setNewName('');
    setNewDesc('');
    setCreateOpen(false);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftMsg.trim() || !activeClub) return;
    const nextList = addClubMessage({
      id: `cmsg_${Date.now()}`,
      clubId: activeClub.id,
      senderName: profile.displayName,
      senderUsername: profile.username,
      text: draftMsg.trim().slice(0, 240),
      createdAt: new Date().toISOString(),
    });
    setMessages(nextList);
    setDraftMsg('');
  };

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Cabecera Buscador + Crear Club */}
      <div className="premium-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Buscar clubes por nombre o temática..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
          />
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-xs flex items-center justify-center gap-1.5 btn-micro shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Crear Club Propio</span>
        </button>
      </div>

      {/* Lista de Clubes + Chat Interno */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 space-y-2.5">
          {filteredClubs.map((club) => {
            const Icon = EMBLEM_ICONS[club.emblem];
            const isSelected = activeClub?.id === club.id;
            return (
              <div
                key={club.id}
                onClick={() => setSelectedClubId(club.id)}
                className={`premium-card rounded-2xl p-3.5 cursor-pointer transition-all ${
                  isSelected ? 'border-[#10B981]' : 'hover:border-[#3D455A]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${club.accentHex}20`,
                        borderColor: `${club.accentHex}60`,
                        color: club.accentHex,
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-white truncate">
                          {club.name}
                        </h3>
                        <AnimatedFlag code={club.country} size="sm" />
                      </div>
                      <p className="text-[11px] font-mono-tabular text-[#94A3B8] mt-0.5">
                        {club.membersCount} miembros · Elo prom. {club.avgElo}
                      </p>
                      <p className="text-xs text-[#CBD5E1] mt-1 line-clamp-2">
                        {club.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleJoin(club.id);
                    }}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border shrink-0 btn-micro ${
                      club.joined
                        ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#10B981]'
                        : 'bg-[#0F1115]/80 border-[#2A2F3D] text-white hover:border-[#10B981]'
                    }`}
                  >
                    {club.joined ? 'Miembro' : 'Unirse'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Chat Interno del Club seleccionado */}
        {activeClub && (
          <div className="lg:col-span-6 premium-card rounded-2xl p-4 flex flex-col h-[420px]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2A2F3D]">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-[#10B981] shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-white truncate">
                    Chat · {activeClub.name}
                  </h3>
                  <p className="text-[11px] text-[#94A3B8]">
                    {activeClub.joined
                      ? 'Conectado al muro interno del club'
                      : 'Únete al club para participar en el chat'}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono-tabular text-[#D4AF37]">
                {COUNTRY_OPTIONS.find((c) => c.code === activeClub.country)?.name ?? ''}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto thin-scrollbar py-3 space-y-2.5">
              {messages.map((msg) => {
                const isOwn = msg.senderUsername === profile.username;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-2.5 border text-xs ${
                      isOwn
                        ? 'bg-[#10B981]/12 border-[#10B981]/40 ml-6'
                        : 'bg-[#0F1115]/70 border-[#2A2F3D] mr-6'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-white">
                        {msg.senderName}{' '}
                        <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                          @{msg.senderUsername}
                        </span>
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        {new Date(msg.createdAt).toLocaleTimeString('es-ES', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-[#E2E8F0] leading-relaxed">{msg.text}</p>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSendMessage} className="pt-2 border-t border-[#2A2F3D] flex gap-2">
              <input
                type="text"
                value={draftMsg}
                onChange={(e) => setDraftMsg(e.target.value)}
                disabled={!activeClub.joined}
                placeholder={
                  activeClub.joined
                    ? 'Escribe un mensaje para tu club...'
                    : 'Pulsa «Unirse» para chatear'
                }
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981] disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!activeClub.joined || !draftMsg.trim()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-45 text-[#0F1115] font-bold text-xs flex items-center gap-1.5 btn-micro"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar</span>
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Modal Crear Club */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateClub}
            onClick={(e) => e.stopPropagation()}
            className="glass-surface-elevated w-full max-w-md rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Crear Nuevo Club</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Nombre del club</label>
              <input
                type="text"
                required
                maxLength={44}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ej. Estrategas del Rey"
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Escudo</label>
              <div className="grid grid-cols-5 gap-2">
                {(['crown', 'shield', 'knight', 'flame', 'trophy'] as const).map((emb) => {
                  const Icon = EMBLEM_ICONS[emb];
                  return (
                    <button
                      key={emb}
                      type="button"
                      onClick={() => setNewEmblem(emb)}
                      className={`min-h-[42px] rounded-xl border flex items-center justify-center ${
                        newEmblem === emb
                          ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                          : 'bg-[#0F1115]/75 border-[#2A2F3D] text-[#94A3B8]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Color distintivo</label>
              <div className="flex gap-2">
                {['#10B981', '#D4AF37', '#60A5FA', '#F97316', '#EC4899'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewAccent(hex)}
                    className={`w-8 h-8 rounded-full border-2 ${
                      newAccent === hex ? 'border-white scale-110' : 'border-transparent opacity-70'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">Descripción</label>
              <textarea
                rows={3}
                maxLength={140}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Describe el enfoque, torneos y nivel del club..."
                className="w-full p-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[42px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-xs btn-micro"
            >
              Crear Club y Abrir Chat
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
