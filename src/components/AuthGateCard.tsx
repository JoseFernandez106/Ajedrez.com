import React, { useState } from 'react';
import { Crown, Lock, Mail, ShieldCheck, UserCheck, WifiOff } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase';
import {
  formatFirebaseAuthError,
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
} from '../services/userService';

interface AuthGateCardProps {
  onContinueOfflineGuest: () => void;
  onFirebaseAuthenticated: () => void;
}

export const AuthGateCard: React.FC<AuthGateCardProps> = ({
  onContinueOfflineGuest,
  onFirebaseAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogle = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      onFirebaseAuthenticated();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? formatFirebaseAuthError(err) : 'No se pudo iniciar con Google.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password, displayName);
      }
      onFirebaseAuthenticated();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto glass-card rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="text-center space-y-1.5">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#10B981]/15 border border-[#10B981]/40 flex items-center justify-center text-[#D4AF37]">
          <Crown className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-bold text-white">
          Tu Perfil de Ajedrecista
        </h2>
        <p className="text-xs text-[#94A3B8]">
          Sincroniza tu vitrina de campeones, partidas analizadas y amigos en la nube, o entra sin conexión.
        </p>
      </div>

      {!isFirebaseConfigured && (
        <div className="rounded-xl p-3 bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[11px] text-[#FDE68A] leading-relaxed">
          La configuración automática de la nube espera autorización de permisos en Firebase. Mientras tanto, todas tus partidas, vitrina y perfil se guardan localmente en modo <strong>Invitado Offline</strong>.
        </div>
      )}

      {/* Botón Invitado Offline (Siempre disponible) */}
      <button
        type="button"
        onClick={onContinueOfflineGuest}
        className="w-full min-h-[46px] px-4 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
      >
        <WifiOff className="w-4 h-4" />
        <span>Continuar como Invitado Offline</span>
      </button>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#2A2F3D]" />
        <span className="shrink mx-3 text-[11px] text-[#64748B]">o con cuenta en la nube</span>
        <div className="flex-grow border-t border-[#2A2F3D]" />
      </div>

      <button
        type="button"
        onClick={handleGoogle}
        disabled={loading || !isFirebaseConfigured}
        className="w-full min-h-[44px] px-4 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] hover:border-[#3B4254] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
      >
        <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
        <span>Continuar con Google</span>
      </button>

      {/* Correo y Contraseña */}
      <div className="pt-1">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] mb-3">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`min-h-[34px] rounded-lg text-xs font-medium transition-colors ${
              mode === 'login' ? 'bg-[#181B22] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`min-h-[34px] rounded-lg text-xs font-medium transition-colors ${
              mode === 'register' ? 'bg-[#181B22] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-2.5">
          {mode === 'register' && (
            <div className="relative">
              <UserCheck className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nombre público"
                required
                maxLength={40}
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo electrónico"
              required
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña (mín. 6 caracteres)"
              required
              minLength={6}
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
            />
          </div>

          {errorMsg && (
            <p className="text-[11px] text-[#FCA5A5] bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-xl px-3 py-2 leading-relaxed">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !isFirebaseConfigured}
            className="w-full min-h-[42px] rounded-xl bg-[#181B22] hover:bg-[#222732] border border-[#2A2F3D] text-xs font-semibold text-[#E2E8F0] transition-colors disabled:opacity-50"
          >
            {loading
              ? 'Conectando...'
              : mode === 'login'
                ? 'Entrar con correo'
                : 'Registrar cuenta'}
          </button>
        </form>
      </div>
    </div>
  );
};
