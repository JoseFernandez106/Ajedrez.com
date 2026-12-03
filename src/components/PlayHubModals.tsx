import React, { useMemo, useState } from 'react';
import type { Color } from 'chess.js';
import {
  Check,
  Copy,
  Crown,
  Globe,
  MessageCircle,
  Send,
  Share2,
  Sliders,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { CHAMPIONS_LIST } from '../data/champions';
import type { ChampionBot, TimeControlId } from '../types/chess';

interface FriendRoomModalProps {
  open: boolean;
  onClose: () => void;
  onStartRoomMatch: (roomCode: string, tcId: TimeControlId) => void;
}

export const FriendRoomModal: React.FC<FriendRoomModalProps> = ({
  open,
  onClose,
  onStartRoomMatch,
}) => {
  const [roomCode, setRoomCode] = useState<string>(
    () => `AJZ-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [tcId, setTcId] = useState<TimeControlId>('5+0');
  const [copied, setCopied] = useState<boolean>(false);

  const shareUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://ajedrez.app/';
    return `${base}?sala=${roomCode}&ritmo=${encodeURIComponent(tcId)}`;
  }, [roomCode, tcId]);

  if (!open) return null;

  const shareText = `Te reto a una partida de Ajedrez (${tcId}). Únete con el código de sala ${roomCode}:`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md premium-card rounded-3xl p-5 sm:p-6 space-y-4 animate-view-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#10B981]" />
              <span>Jugar con un Amigo</span>
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Comparte tu código o enlace directo para iniciar el duelo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#94A3B8] hover:text-white"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Código de sala */}
        <div className="rounded-2xl p-4 bg-[#0F1115]/90 border border-[#2A2F3D] flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-[#94A3B8]">Código de sala privada</p>
            <p className="font-mono-tabular text-2xl font-bold tracking-wider text-[#D4AF37]">
              {roomCode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoomCode(`AJZ-${Math.floor(1000 + Math.random() * 9000)}`)}
            className="min-h-[36px] px-3 rounded-xl bg-[#181B22] border border-[#2A2F3D] text-xs font-medium text-[#CBD5E1] hover:text-white btn-micro"
          >
            Nuevo código
          </button>
        </div>

        {/* Selector de ritmo */}
        <div className="grid grid-cols-4 gap-1.5">
          {(['1+0', '3+2', '5+0', '10+0'] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTcId(id)}
              className={`py-2 rounded-xl border text-xs font-mono-tabular font-semibold transition-colors ${
                tcId === id
                  ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                  : 'bg-[#0F1115]/70 border-[#2A2F3D] text-[#CBD5E1]'
              }`}
            >
              {id}
            </button>
          ))}
        </div>

        {/* Botones de compartir: WhatsApp, Telegram, Facebook + Copiar */}
        <div className="grid grid-cols-2 gap-2">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] text-xs font-semibold flex items-center justify-center gap-2 btn-micro"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </a>
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#7DD3FC] text-xs font-semibold flex items-center justify-center gap-2 btn-micro"
          >
            <Send className="w-4 h-4" />
            <span>Telegram</span>
          </a>
          <a
            href={facebookHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-[#60A5FA]/15 border border-[#60A5FA]/40 text-[#93C5FD] text-xs font-semibold flex items-center justify-center gap-2 btn-micro"
          >
            <Share2 className="w-4 h-4" />
            <span>Facebook</span>
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[42px] px-3 rounded-xl bg-[#181B22] border border-[#2A2F3D] text-white text-xs font-semibold flex items-center justify-center gap-2 btn-micro"
          >
            {copied ? <Check className="w-4 h-4 text-[#10B981]" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copiado' : 'Copiar enlace'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onStartRoomMatch(roomCode, tcId);
            onClose();
          }}
          className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm btn-micro"
        >
          Abrir tablero de sala {roomCode}
        </button>
      </div>
    </div>
  );
};

interface TournamentsModalProps {
  open: boolean;
  onClose: () => void;
  onJoinOnlineTournament: (title: string, tcId: TimeControlId) => void;
  onStartBotTournament: (bot: ChampionBot, title: string, tcId: TimeControlId) => void;
}

export const TournamentsModal: React.FC<TournamentsModalProps> = ({
  open,
  onClose,
  onJoinOnlineTournament,
  onStartBotTournament,
}) => {
  const [tab, setTab] = useState<'online' | 'offline'>('online');

  if (!open) return null;

  const onlineTournaments: {
    id: string;
    name: string;
    tcId: TimeControlId;
    format: string;
    players: string;
    rounds: string;
  }[] = [
    {
      id: 'arena-blitz',
      name: 'Copa Relámpago Nocturna',
      tcId: '5+0',
      format: 'Arena Blitz · 5+0',
      players: '128 inscritos',
      rounds: '45 min',
    },
    {
      id: 'swiss-rapid',
      name: 'Gran Suizo Magistral',
      tcId: '10+0',
      format: 'Suizo 5 Rondas · 10+0',
      players: '64 inscritos',
      rounds: '5 rondas',
    },
    {
      id: 'bullet-storm',
      name: 'Tormenta Bala Internacional',
      tcId: '1+0',
      format: 'Eliminación Bala · 1+0',
      players: '256 inscritos',
      rounds: '30 min',
    },
  ];

  const offlineTournaments: {
    id: string;
    name: string;
    subtitle: string;
    botId: string;
    tcId: TimeControlId;
  }[] = [
    {
      id: 'fide-crown',
      name: 'Copa Mundial de Campeones FIDE',
      subtitle: 'Cuadro eliminatorio: Capablanca → Fischer → Kasparov → Carlsen',
      botId: 'fischer',
      tcId: '10+0',
    },
    {
      id: 'romantic-cup',
      name: 'Torneo de Leyendas Románticas',
      subtitle: 'Duelos tácticos contra Morphy, Anderssen y Judit Polgár',
      botId: 'morphy',
      tcId: '5+0',
    },
    {
      id: 'david-gauntlet',
      name: 'Desafío Táctico Especial · David (2436)',
      subtitle: 'Formato campeonato de alta exigencia táctica',
      botId: 'david',
      tcId: '5+0',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg premium-card rounded-3xl p-5 sm:p-6 space-y-4 animate-view-enter max-h-[88dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D4AF37]" />
              <span>Torneos</span>
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Compite en arenas en línea o en copas offline contra Campeones.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#94A3B8] hover:text-white"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D]">
          <button
            type="button"
            onClick={() => setTab('online')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'online' ? 'bg-[#10B981] text-[#0F1115]' : 'text-[#CBD5E1]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Torneos Online</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('offline')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'offline' ? 'bg-[#D4AF37] text-[#0F1115]' : 'text-[#CBD5E1]'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Offline vs Campeones</span>
          </button>
        </div>

        <div className="space-y-2.5 overflow-y-auto thin-scrollbar pr-1">
          {tab === 'online'
            ? onlineTournaments.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl p-3.5 bg-[#0F1115]/75 border border-[#2A2F3D] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-white truncate">
                      {t.name}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                      {t.format} · {t.players} · {t.rounds}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onJoinOnlineTournament(t.name, t.tcId);
                      onClose();
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs shrink-0 btn-micro"
                  >
                    Inscribirse
                  </button>
                </div>
              ))
            : offlineTournaments.map((t) => {
                const bot = CHAMPIONS_LIST.find((c) => c.id === t.botId) ?? CHAMPIONS_LIST[0];
                return (
                  <div
                    key={t.id}
                    className="rounded-2xl p-3.5 bg-[#0F1115]/75 border border-[#2A2F3D] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-white truncate">
                        {t.name}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mt-0.5">{t.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onStartBotTournament(bot, t.name, t.tcId);
                        onClose();
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#C29E2D] text-[#0F1115] font-semibold text-xs shrink-0 btn-micro"
                    >
                      Iniciar Copa
                    </button>
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
};

interface CustomMatchModalProps {
  open: boolean;
  onClose: () => void;
  onLaunch: (opts: {
    mode: 'bot' | 'pvp';
    tcId: TimeControlId;
    color: Color;
    botId: string;
  }) => void;
}

export const CustomMatchModal: React.FC<CustomMatchModalProps> = ({
  open,
  onClose,
  onLaunch,
}) => {
  const [mode, setMode] = useState<'bot' | 'pvp'>('bot');
  const [tcId, setTcId] = useState<TimeControlId>('10+0');
  const [colorChoice, setColorChoice] = useState<'w' | 'b' | 'random'>('w');
  const [botId, setBotId] = useState<string>('david');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md premium-card rounded-3xl p-5 sm:p-6 space-y-4 animate-view-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#10B981]" />
              <span>Partida Personalizada</span>
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Define oponente, ritmo y color inicial exactos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#94A3B8] hover:text-white"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D]">
          <button
            type="button"
            onClick={() => setMode('bot')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold ${
              mode === 'bot' ? 'bg-[#10B981] text-[#0F1115]' : 'text-[#CBD5E1]'
            }`}
          >
            Contra Bot
          </button>
          <button
            type="button"
            onClick={() => setMode('pvp')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold ${
              mode === 'pvp' ? 'bg-[#10B981] text-[#0F1115]' : 'text-[#CBD5E1]'
            }`}
          >
            2 Jugadores Local
          </button>
        </div>

        {mode === 'bot' && (
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1">Rival Bot</label>
            <select
              value={botId}
              onChange={(e) => setBotId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] text-xs text-white focus:outline-none focus:border-[#10B981]"
            >
              {CHAMPIONS_LIST.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.peakElo}) · {c.styleLabel}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-[11px] text-[#94A3B8] mb-1.5">Ritmo de juego</label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['1+0', '3+2', '5+0', '10+0', '30+0', 'unlimited'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTcId(id)}
                className={`py-2 rounded-xl border text-xs font-mono-tabular font-semibold ${
                  tcId === id
                    ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                    : 'bg-[#0F1115]/70 border-[#2A2F3D] text-[#CBD5E1]'
                }`}
              >
                {id === 'unlimited' ? 'Sin reloj' : id}
              </button>
            ))}
          </div>
        </div>

        {mode === 'bot' && (
          <div>
            <label className="block text-[11px] text-[#94A3B8] mb-1.5">Tu color</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'w', label: 'Blancas' },
                  { id: 'b', label: 'Negras' },
                  { id: 'random', label: 'Azar' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColorChoice(c.id)}
                  className={`py-2 rounded-xl border text-xs font-semibold ${
                    colorChoice === c.id
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                      : 'bg-[#0F1115]/70 border-[#2A2F3D] text-[#CBD5E1]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            const finalColor: Color =
              colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;
            onLaunch({ mode, tcId, color: finalColor, botId });
            onClose();
          }}
          className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm flex items-center justify-center gap-2 btn-micro"
        >
          <Swords className="w-4 h-4" />
          <span>Comenzar partida</span>
        </button>
      </div>
    </div>
  );
};
