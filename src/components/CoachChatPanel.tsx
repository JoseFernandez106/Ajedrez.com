import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, GraduationCap, Send, Sparkles } from 'lucide-react';
import { askCoachQuestion } from '../engine/offlineCoach';
import type { CoachChatMessage } from '../types/analysis';

interface CoachChatPanelProps {
  fen: string;
  pgn: string;
  lastMoveSan: string | null;
  evalText: string;
  bestMove: string;
}

const QUICK_PROMPTS = [
  '¿Cuál es el mejor plan aquí?',
  '¿Hay algún tema táctico oculto?',
  '¿Por qué cambió la evaluación?',
];

export const CoachChatPanel: React.FC<CoachChatPanelProps> = ({
  fen,
  pgn,
  lastMoveSan,
  evalText,
  bestMove,
}) => {
  const [open, setOpen] = useState<boolean>(false);
  const [input, setInput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [messages, setMessages] = useState<CoachChatMessage[]>([
    {
      id: 'welcome',
      role: 'coach',
      text: 'Pregúntame sobre planes, piezas colgadas, clavadas o ideas tácticas en la posición actual.',
      source: 'offline',
    },
  ]);

  const submitQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    const userMsg: CoachChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const result = await askCoachQuestion({
        fen,
        pgn,
        lastMoveSan,
        evalText,
        bestMove,
        question: q,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          role: 'coach',
          text: result.reply,
          source: result.source,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-white">Chat con el Entrenador</p>
            <p className="text-[10px] text-[#94A3B8]">
              Gemini en línea · Análisis táctico offline automático
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#94A3B8]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
        )}
      </button>

      {open && (
        <div className="border-t border-[#2A2F3D] p-3 space-y-2.5">
          {/* Quick Prompts */}
          <div className="flex items-center gap-1.5 overflow-x-auto thin-scrollbar pb-0.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => submitQuestion(qp)}
                disabled={loading}
                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#0F1115]/80 border border-[#2A2F3D] hover:border-[#10B981]/60 text-[11px] text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="max-h-52 overflow-y-auto thin-scrollbar space-y-2 pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#10B981]/15 border border-[#10B981]/40 text-white ml-6'
                    : 'bg-[#0F1115]/85 border border-[#2A2F3D] text-[#E2E8F0] mr-4'
                }`}
              >
                {m.role === 'coach' && m.source && (
                  <div className="flex items-center gap-1 text-[10px] text-[#94A3B8] mb-1">
                    {m.source === 'gemini' ? (
                      <>
                        <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                        <span className="text-[#D4AF37]">Entrenador Gemini</span>
                      </>
                    ) : (
                      <>
                        <Cpu className="w-3 h-3 text-[#10B981]" />
                        <span className="text-[#10B981]">Motor Táctico Offline</span>
                      </>
                    )}
                  </div>
                )}
                <p>{m.text}</p>
              </div>
            ))}
            {loading && (
              <div className="rounded-xl px-3 py-2 text-xs bg-[#0F1115]/85 border border-[#2A2F3D] text-[#94A3B8] mr-6">
                Analizando posición...
              </div>
            )}
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion(input);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Pregunta sobre esta posición..."
              className="flex-1 min-h-[40px] rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] focus:border-[#10B981] focus:outline-none px-3 text-xs text-white placeholder:text-[#64748B]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] disabled:opacity-40 text-[#0F1115] flex items-center justify-center transition-colors shrink-0"
              aria-label="Enviar pregunta"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
