import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Gift,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { redeemActivationCode } from '../../services/proRedeemService';
import type { SubscriptionPlanId, UserProfile } from '../../types/profile';
import {
  buildPaymentMessage,
  getPlanLabel,
  hasActiveProPlan,
  NEQUI_NUMBER,
  TELEGRAM_PAYMENT_URL,
  WHATSAPP_PAYMENT_URL,
} from '../../utils/proCustomization';

interface MasProViewProps {
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
  onToggleProPreview: () => void;
  onOpenStudio?: () => void;
}

const PRO_BENEFITS = [
  'Revisiones profundas ilimitadas con Stockfish offline y gráficos de ventaja.',
  'Acceso completo a los 18 Campeones Mundiales FIDE, Leyendas y Reto David 2436.',
  'Entrenador IA interactivo con pistas en flecha azul y explicaciones.',
  'Estudio PRO: marcos animados, distintivos, efectos de nombre y tableros limitados.',
  'Exportador editorial en PDF ilimitado con tableros vectoriales y análisis.',
  'Entrada triunfal en partidas en línea y vitrina destacada en Ligas.',
];

export const MasProView: React.FC<MasProViewProps> = ({
  profile,
  onUpdateProfile,
  onToggleProPreview,
  onOpenStudio,
}) => {
  const [selectedPlanForPay, setSelectedPlanForPay] = useState<'pro_mensual' | 'pro_anual'>(
    'pro_anual'
  );
  const [copiedNequi, setCopiedNequi] = useState<boolean>(false);

  // Canje de código en Firebase
  const [codeInput, setCodeInput] = useState<string>('');
  const [redeeming, setRedeeming] = useState<boolean>(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [celebrationPlan, setCelebrationPlan] = useState<Exclude<SubscriptionPlanId, 'none'> | null>(
    null
  );

  const isPaidActive = hasActiveProPlan(profile);
  const activePlanLabel = getPlanLabel(profile.subscriptionPlan);

  const selectedPlanDesc =
    selectedPlanForPay === 'pro_anual'
      ? 'PRO Anual ($150.000 COP / año)'
      : 'PRO Mensual ($25.000 COP / mes)';
  const encodedMsg = encodeURIComponent(
    buildPaymentMessage(profile.username, selectedPlanDesc)
  );
  const whatsappHref = `${WHATSAPP_PAYMENT_URL}?text=${encodedMsg}`;
  const telegramHref = `${TELEGRAM_PAYMENT_URL}?text=${encodedMsg}`;

  const handleCopyNequi = () => {
    navigator.clipboard?.writeText(NEQUI_NUMBER).catch(() => {});
    setCopiedNequi(true);
    window.setTimeout(() => setCopiedNequi(false), 2400);
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemError(null);
    if (!codeInput.trim()) {
      setRedeemError('Escribe tu código de activación antes de continuar.');
      return;
    }

    setRedeeming(true);
    try {
      const res = await redeemActivationCode(codeInput, profile);
      onUpdateProfile(res.updatedProfile);
      setCodeInput('');
      setCelebrationPlan(res.plan);
    } catch (err) {
      setRedeemError(
        err instanceof Error ? err.message : 'No se pudo validar el código ingresado.'
      );
    } finally {
      setRedeeming(false);
    }
  };

  const expirationStr = (() => {
    if (!profile.subscriptionExpiresAt) return null;
    try {
      return new Date(profile.subscriptionExpiresAt).toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return null;
    }
  })();

  return (
    <div className="space-y-4 animate-view-enter">
      {/* Cabecera Estado de Cuenta PRO */}
      <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#1C212D] via-[#1B1914] to-[#12161E] border border-[#D4AF37]/60 shadow-[0_0_32px_rgba(212,175,55,0.14)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37]/60 flex items-center justify-center text-[#D4AF37]">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#D4AF37]">
                {isPaidActive
                  ? `Plan Activo: ${activePlanLabel}${expirationStr ? ` · Vence ${expirationStr}` : ''}`
                  : 'Vista Previa PRO · Activa tu plan con Nequi o Código'}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Planes Ajedrez PRO
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                className="min-h-[38px] px-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/50 text-[#10B981] text-xs font-semibold flex items-center gap-1.5 btn-micro"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Estudio Visual PRO</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleProPreview}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 btn-micro ${
                profile.proPreview
                  ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#FDE68A]'
                  : 'bg-[#0F1115]/80 border-[#2A2F3D] text-[#CBD5E1]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{profile.proPreview ? 'Vista Previa PRO: ON' : 'Probar Vista Previa'}</span>
            </button>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
          Elige tu plan en pesos colombianos (COP), realiza la transferencia por Nequi y envía tu comprobante por WhatsApp o Telegram para recibir tu código de activación instantánea.
        </p>
      </div>

      {/* Tarjetas de 2 Planes Claros en COP */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* PRO Mensual */}
        <button
          type="button"
          onClick={() => setSelectedPlanForPay('pro_mensual')}
          className={`text-left rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 btn-micro ${
            selectedPlanForPay === 'pro_mensual'
              ? 'bg-gradient-to-br from-[#192229] to-[#131820] border-[#10B981] shadow-[0_0_24px_rgba(16,185,129,0.14)]'
              : 'premium-card border-[#2A2F3D]'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#10B981]">Plan PRO Mensual</p>
              {selectedPlanForPay === 'pro_mensual' && (
                <span className="text-[11px] font-semibold text-[#10B981]">Seleccionado</span>
              )}
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-3xl font-bold text-white">$25.000</span>
              <span className="text-xs font-semibold text-[#94A3B8]">COP / mes</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Desbloquea absolutamente todas las funciones, marcos animados, bots históricos, PDFs ilimitados y entrenador IA.
            </p>
          </div>

          <div className="rounded-xl px-3 py-2 bg-[#0F1115]/75 border border-[#2A2F3D] text-[11px] font-medium text-[#E2E8F0] text-center">
            {profile.subscriptionPlan === 'pro_mensual' && isPaidActive
              ? 'Plan Actual Activo'
              : 'Elegir PRO Mensual para pago Nequi'}
          </div>
        </button>

        {/* PRO Anual */}
        <button
          type="button"
          onClick={() => setSelectedPlanForPay('pro_anual')}
          className={`text-left rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 btn-micro ${
            selectedPlanForPay === 'pro_anual'
              ? 'bg-gradient-to-br from-[#1E212B] via-[#201B12] to-[#14171F] border-[#D4AF37] shadow-[0_0_28px_rgba(212,175,55,0.18)]'
              : 'bg-gradient-to-br from-[#1B222C] to-[#1D1A12] border-[#D4AF37]/45'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#D4AF37]">Plan PRO Anual</p>
              <span className="text-[11px] font-mono-tabular font-bold text-[#10B981]">
                Ahorra 50% · Marco Leyenda Anual
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-3xl font-bold text-white">$150.000</span>
              <span className="text-xs font-semibold text-[#94A3B8]">COP / año</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Todo incluido durante 12 meses con ahorro especial de $150.000 COP y el marco exclusivo animado «Leyenda Anual».
            </p>
          </div>

          <div className="rounded-xl px-3 py-2 bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-[11px] font-semibold text-[#FDE68A] text-center">
            {profile.subscriptionPlan === 'pro_anual' && isPaidActive
              ? 'Plan Anual Activo'
              : 'Elegir PRO Anual para pago Nequi'}
          </div>
        </button>
      </div>

      {/* Instrucciones de Pago Directo (Nequi, WhatsApp, Telegram) */}
      <div className="premium-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#10B981]" />
            <h3 className="font-display text-base font-bold text-white">
              Pago Directo por Nequi
            </h3>
          </div>
          <span className="text-xs font-mono-tabular text-[#D4AF37]">
            Plan seleccionado: {selectedPlanDesc}
          </span>
        </div>

        <div className="rounded-2xl p-3.5 bg-[#0F1115]/80 border border-[#2A2F3D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-[#94A3B8]">Número oficial Nequi para transferencia</p>
            <p className="font-mono-tabular text-2xl font-bold tracking-wider text-white mt-0.5">
              {NEQUI_NUMBER}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyNequi}
            className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-bold text-xs flex items-center justify-center gap-1.5 btn-micro shrink-0"
          >
            {copiedNequi ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedNequi ? 'Nequi copiado' : 'Copiar número Nequi'}</span>
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-[#CBD5E1]">
            Después de transferir, envía la captura de tu pago con un toque (incluye tu usuario <span className="font-mono-tabular text-white font-semibold">@{profile.username}</span> prellenado):
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-[#10B981]/18 hover:bg-[#10B981]/28 border border-[#10B981]/60 text-[#10B981] font-bold text-xs flex items-center justify-center gap-2 btn-micro"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Enviar captura por WhatsApp</span>
            </a>

            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 border border-[#38BDF8]/55 text-[#7DD3FC] font-bold text-xs flex items-center justify-center gap-2 btn-micro"
            >
              <Send className="w-4 h-4" />
              <span>Enviar captura por Telegram</span>
            </a>
          </div>
        </div>
      </div>

      {/* Caja de Canje de Código */}
      <form
        onSubmit={handleRedeem}
        className="premium-card rounded-2xl p-4 sm:p-5 space-y-3 border-[#D4AF37]/45"
      >
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4 text-[#D4AF37]" />
          <h3 className="font-display text-base font-bold text-white">
            Canjear Código de Activación
          </h3>
        </div>

        <p className="text-xs text-[#94A3B8]">
          Al verificar tu pago recibirás un código único (ej. <span className="font-mono-tabular text-[#E2E8F0]">AJEDREZ-PRO-8492</span>). Ingrésalo aquí para desbloquear PRO al instante.
        </p>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="Ingresa tu código de activación"
            maxLength={40}
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] text-sm font-mono-tabular text-white placeholder-[#64748B] focus:outline-none focus:border-[#D4AF37]"
          />
          <button
            type="submit"
            disabled={redeeming}
            className="min-h-[44px] px-5 rounded-xl bg-[#D4AF37] hover:bg-[#C39B28] disabled:opacity-50 text-[#0F1115] font-bold text-xs flex items-center justify-center gap-2 btn-micro shrink-0"
          >
            {redeeming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>{redeeming ? 'Verificando...' : 'Canjear Código'}</span>
          </button>
        </div>

        {redeemError && (
          <p className="text-xs text-red-400 bg-red-950/35 border border-red-500/35 rounded-xl px-3 py-2">
            {redeemError}
          </p>
        )}
      </form>

      {/* Lista de Beneficios */}
      <div className="premium-card rounded-2xl p-4 sm:p-5 space-y-2.5">
        <h3 className="font-display text-base font-semibold text-white">
          Todo lo incluido en Ajedrez PRO
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {PRO_BENEFITS.map((b, idx) => (
            <div
              key={idx}
              className="rounded-xl p-3 bg-[#0F1115]/65 border border-[#2A2F3D] flex items-start gap-2.5 text-xs text-[#E2E8F0]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
              <span>{b}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Modal Celebratorio de Canje Exitoso */}
      {celebrationPlan && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setCelebrationPlan(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative overflow-hidden glass-surface-elevated w-full max-w-sm rounded-3xl p-6 text-center space-y-4 border border-[#D4AF37] shadow-[0_0_40px_rgba(212,175,55,0.3)] animate-view-enter"
          >
            <button
              type="button"
              onClick={() => setCelebrationPlan(null)}
              className="absolute top-3 right-3 p-1.5 text-[#94A3B8] hover:text-white"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center text-[#D4AF37] pro-medal-glow">
              <Crown className="w-9 h-9" />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#10B981]">Código Verificado en Firebase</p>
              <h3 className="font-display text-2xl font-bold text-white">
                ¡{getPlanLabel(celebrationPlan)} Activado!
              </h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                {celebrationPlan === 'pro_anual'
                  ? 'Has desbloqueado todos los beneficios PRO durante 1 año junto con el marco animado exclusivo «Leyenda Anual».'
                  : celebrationPlan === 'pro_mensual'
                    ? 'Todos los bots, marcos animados, Estudio Visual PRO, análisis Stockfish y PDFs ilimitados están activos durante 30 días.'
                    : 'Has desbloqueado tu insignia oficial PRO en tu perfil y partidas en vivo.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCelebrationPlan(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#D4AF37] hover:bg-[#C39B28] text-[#0F1115] font-bold text-xs btn-micro"
            >
              ¡Empezar a disfrutar PRO!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
