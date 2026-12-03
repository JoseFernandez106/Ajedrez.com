import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crown,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import { getChampionById } from '../data/champions';
import { isFirebaseConfigured } from '../firebase';
import {
  formatFirebaseAuthError,
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  resetPasswordWithEmail,
  sanitizeUsername,
} from '../services/userService';
import type { PlayerLevel, UserProfile } from '../types/profile';
import { ChampionAvatar } from './ChampionAvatar';

interface OnboardingFlowProps {
  initialStep?: 'splash' | 'auth' | 'wizard';
  skipAuth?: boolean;
  profile: UserProfile;
  onEnterGuestSession: () => void;
  onCompleteOnboarding: (patch: Partial<UserProfile>) => Promise<void> | void;
}

const COACH_OPTIONS = [
  {
    id: 'master-default',
    name: 'Entrenador Maestro',
    subtitle: 'Guía didáctica y equilibrada · Por defecto',
    eloLabel: 'Adaptativo',
  },
  {
    id: 'fischer',
    name: 'Bobby Fischer',
    subtitle: 'Precisión implacable y aperturas abiertas',
    eloLabel: '2785',
  },
  {
    id: 'kasparov',
    name: 'Garry Kasparov',
    subtitle: 'Iniciativa dinámica y presión constante',
    eloLabel: '2851',
  },
  {
    id: 'capablanca',
    name: 'J. R. Capablanca',
    subtitle: 'Claridad posicional y finales exactos',
    eloLabel: '2725',
  },
  {
    id: 'polgar',
    name: 'Judit Polgár',
    subtitle: 'Ataque táctico sin concesiones',
    eloLabel: '2735',
  },
  {
    id: 'david',
    name: 'David',
    subtitle: 'Estilo táctico agresivo · Reto especial',
    eloLabel: '2436',
  },
];

const LEVEL_CARDS: {
  id: PlayerLevel;
  elo: number;
  title: string;
  desc: string;
}[] = [
  {
    id: 'Principiante',
    elo: 1000,
    title: 'Principiante',
    desc: 'Domino las reglas básicas y quiero aprender patrones tácticos y aperturas.',
  },
  {
    id: 'Intermedio',
    elo: 1350,
    title: 'Intermedio',
    desc: 'Juego partidas regulares y busco reducir errores tácticos y mejorar finales.',
  },
  {
    id: 'Avanzado',
    elo: 1750,
    title: 'Avanzado',
    desc: 'Preparo repertorio ECO profundo y entreno variantes críticas con Stockfish.',
  },
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialStep = 'splash',
  skipAuth = false,
  profile,
  onEnterGuestSession,
  onCompleteOnboarding,
}) => {
  const [screen, setScreen] = useState<'splash' | 'auth' | 'wizard' | 'welcome'>(
    initialStep
  );

  // Pantalla 2: Auth
  const [authPanel, setAuthPanel] = useState<'choice' | 'email'>('choice');
  const [emailMode, setEmailMode] = useState<'login' | 'register' | 'reset'>('login');
  const [authName, setAuthName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Pantalla 3: Wizard 4 pasos
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [displayName, setDisplayName] = useState<string>(
    profile.displayName === 'Jugador Invitado' ? '' : profile.displayName
  );
  const [username, setUsername] = useState<string>(
    profile.username === 'invitado_pro' ? '' : profile.username
  );
  const [level, setLevel] = useState<PlayerLevel>(
    profile.level === 'Maestro' ? 'Avanzado' : profile.level
  );
  const [coachId, setCoachId] = useState<string>(profile.coachId ?? 'fischer');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');

  // Pantalla 1: Splash timer (2.2s)
  useEffect(() => {
    if (screen !== 'splash') return;
    const timer = window.setTimeout(() => {
      setScreen(skipAuth ? 'wizard' : 'auth');
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [screen, skipAuth]);

  const finishSetup = (enableProPreview: boolean) => {
    const cleanName = displayName.trim() || authName.trim() || 'Gran Maestro';
    const cleanUser = sanitizeUsername(username.trim() || cleanName);
    const chosenElo = LEVEL_CARDS.find((l) => l.id === level)?.elo ?? 1350;

    setScreen('welcome');
    window.setTimeout(() => {
      onCompleteOnboarding({
        displayName: cleanName.slice(0, 40),
        username: cleanUser,
        usernameLower: cleanUser.toLowerCase(),
        level,
        elo: chosenElo,
        coachId,
        proPreview: enableProPreview,
        onboardingCompleted: true,
      });
    }, 1850);
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      const fbUser = await loginWithGoogle();
      if (fbUser.displayName && !displayName) {
        setDisplayName(fbUser.displayName);
      }
      setScreen('wizard');
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      if (emailMode === 'reset') {
        await resetPasswordWithEmail(email);
        setAuthNotice(
          'Enlace de recuperación enviado. Revisa tu bandeja de entrada o spam.'
        );
        setAuthLoading(false);
        return;
      }

      if (emailMode === 'login') {
        const fbUser = await loginWithEmail(email, password);
        if (fbUser.displayName && !displayName) setDisplayName(fbUser.displayName);
      } else {
        await registerWithEmail(email, password, authName);
        if (authName.trim()) setDisplayName(authName.trim());
      }
      setScreen('wizard');
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGuestContinue = () => {
    onEnterGuestSession();
    setScreen('wizard');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F1115] text-[#F1F5F9] overflow-y-auto flex items-center justify-center p-4">
      {/* Fondo oscuro texturizado con gradiente editorial */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 18%, rgba(212, 175, 55, 0.14), transparent 52%), radial-gradient(circle at 80% 85%, rgba(16, 185, 129, 0.1), transparent 48%), linear-gradient(180deg, #0F1115 0%, #141821 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
        aria-hidden="true"
      />

      {/* Animación sutil de sobre/carta flotante en el fondo cuando está en modo Correo */}
      {screen === 'auth' && authPanel === 'email' && (
        <div
          className="fixed inset-0 pointer-events-none overflow-hidden flex items-center justify-center"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 240 160"
            className="w-72 h-48 text-[#D4AF37] animate-envelope-float -translate-y-24 sm:translate-x-56"
            fill="none"
          >
            <rect
              x="16"
              y="22"
              width="208"
              height="116"
              rx="18"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeOpacity="0.65"
            />
            <path
              d="M24 32 L120 96 L216 32"
              stroke="#10B981"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.7"
            />
            <path
              d="M24 128 L88 76 M216 128 L152 76"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.4"
            />
          </svg>
        </div>
      )}

      {/* PANTALLA 1: SPLASH SCREEN (2.2s) */}
      {screen === 'splash' && (
        <button
          type="button"
          onClick={() => setScreen('auth')}
          className="relative z-10 flex flex-col items-center justify-center text-center space-y-5 focus:outline-none"
          aria-label="Continuar"
        >
          <div className="relative w-32 h-32 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-[#D4AF37]/15 blur-2xl" />
            <svg viewBox="0 0 120 120" className="w-28 h-28 relative">
              <path
                d="M60 12 V28 M52 20 H68 M44 36 C44 28 76 28 76 36 C76 44 68 50 68 58 L78 86 H42 L52 58 C52 50 44 44 44 36 Z M34 88 H86 L90 100 H30 L34 88 Z M26 102 H94 V110 H26 Z"
                fill="#D4AF37"
                stroke="#FDE68A"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="king-splash-path"
              />
            </svg>
          </div>
          <div className="space-y-1.5 animate-view-enter">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[0.22em] text-white">
              AJEDREZ
            </h1>
            <p className="text-xs text-[#94A3B8] tracking-widest">
              PRECISIÓN · ESTRATEGIA · MAESTRÍA
            </p>
          </div>
        </button>
      )}

      {/* PANTALLA 2: ACCESO */}
      {screen === 'auth' && (
        <div className="relative z-10 w-full max-w-md premium-card rounded-3xl p-6 sm:p-7 space-y-5 animate-view-enter">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#181B22] border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shadow-lg">
              <Crown className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-white">
              Inicia tu camino magistral
            </h1>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Sincroniza tu Elo, vitrina de campeones y partidas o entrena 100% sin conexión.
            </p>
          </div>

          {authPanel === 'choice' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading || !isFirebaseConfigured}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-white text-[#0F1115] hover:bg-[#F1F5F9] font-semibold text-sm flex items-center justify-center gap-2.5 shadow-md btn-micro disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-[#0F1115]" />
                <span>Continuar con Google</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthPanel('email');
                  setAuthError(null);
                  setAuthNotice(null);
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#181B22] hover:bg-[#202531] border border-[#2A2F3D] text-white font-semibold text-sm flex items-center justify-center gap-2.5 btn-micro"
              >
                <Mail className="w-4 h-4 text-[#D4AF37]" />
                <span>Continuar con Correo</span>
              </button>

              <button
                type="button"
                onClick={handleGuestContinue}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/45 text-[#10B981] font-semibold text-sm flex items-center justify-center gap-2.5 btn-micro"
              >
                <WifiOff className="w-4 h-4" />
                <span>Entrar como Invitado</span>
              </button>

              {authError && (
                <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-xl px-3 py-2">
                  {authError}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4 animate-view-enter">
              <button
                type="button"
                onClick={() => {
                  setAuthPanel('choice');
                  setAuthError(null);
                  setAuthNotice(null);
                }}
                className="text-xs text-[#94A3B8] hover:text-white flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Otras opciones de acceso</span>
              </button>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D]">
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('login');
                    setAuthError(null);
                    setAuthNotice(null);
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    emailMode === 'login' ? 'bg-[#181B22] text-white' : 'text-[#94A3B8]'
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('register');
                    setAuthError(null);
                    setAuthNotice(null);
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    emailMode === 'register' ? 'bg-[#181B22] text-white' : 'text-[#94A3B8]'
                  }`}
                >
                  Crear cuenta
                </button>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {emailMode === 'register' && (
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Tu nombre público"
                      required
                      maxLength={40}
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    required
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
                  />
                </div>

                {emailMode !== 'reset' && (
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Contraseña (mín. 6 caracteres)"
                      required
                      minLength={6}
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode(emailMode === 'reset' ? 'login' : 'reset');
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className="text-[11px] text-[#D4AF37] hover:underline flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>
                      {emailMode === 'reset'
                        ? 'Volver a iniciar sesión'
                        : 'Recuperar contraseña'}
                    </span>
                  </button>
                </div>

                {authError && (
                  <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-xl px-3 py-2 leading-relaxed">
                    {authError}
                  </p>
                )}

                {authNotice && (
                  <p className="text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/30 rounded-xl px-3 py-2 leading-relaxed">
                    {authNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm btn-micro disabled:opacity-50"
                >
                  {authLoading
                    ? 'Procesando...'
                    : emailMode === 'reset'
                      ? 'Enviar correo de recuperación'
                      : emailMode === 'login'
                        ? 'Entrar con correo'
                        : 'Crear cuenta'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* PANTALLA 3: CONFIGURACIÓN GUIADA EN 4 PASOS */}
      {screen === 'wizard' && (
        <div className="relative z-10 w-full max-w-lg premium-card rounded-3xl p-5 sm:p-7 space-y-5 animate-view-enter">
          {/* Barra de progreso */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono-tabular text-[#10B981] font-semibold">
                Paso {wizardStep} de 4
              </span>
              {wizardStep > 1 && (
                <button
                  type="button"
                  onClick={() => setWizardStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                  className="text-[#94A3B8] hover:text-white flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Atrás</span>
                </button>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#0F1115] overflow-hidden border border-[#2A2F3D]/70">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#D4AF37] transition-all duration-300"
                style={{ width: `${(wizardStep / 4) * 100}%` }}
              />
            </div>
          </div>

          {/* PASO 1: @usuario y Nombre público */}
          {wizardStep === 1 && (
            <div className="space-y-4 animate-view-enter">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Identidad en el tablero
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Elige cómo te verán tus amigos y rivales en partidas y retos.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[#CBD5E1] mb-1.5">Nombre público</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ej. Carlos Mendoza"
                    maxLength={40}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] text-sm text-white focus:outline-none focus:border-[#10B981]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#CBD5E1] mb-1.5">
                    Nombre de usuario único
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono-tabular text-[#10B981]">
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                      placeholder="tu_usuario"
                      maxLength={20}
                      className="w-full min-h-[44px] pl-8 pr-3.5 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] text-sm font-mono-tabular text-white focus:outline-none focus:border-[#10B981]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setWizardStep(2)}
                className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm flex items-center justify-center gap-2 btn-micro"
              >
                <span>Continuar</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* PASO 2: Elegir Nivel */}
          {wizardStep === 2 && (
            <div className="space-y-4 animate-view-enter">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Selecciona tu nivel actual
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Ajustaremos tu Elo inicial y la dificultad de las sugerencias del entrenador.
                </p>
              </div>

              <div className="space-y-2.5">
                {LEVEL_CARDS.map((card) => {
                  const selected = level === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setLevel(card.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all btn-micro ${
                        selected
                          ? 'bg-[#10B981]/15 border-[#10B981]'
                          : 'bg-[#0F1115]/75 border-[#2A2F3D] hover:border-[#3D455A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold text-white">
                          {card.title}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#D4AF37]">
                          Elo inicial {card.elo}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{card.desc}</p>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setWizardStep(3)}
                className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm flex items-center justify-center gap-2 btn-micro"
              >
                <span>Elegir entrenador</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* PASO 3: Elegir Entrenador Personal */}
          {wizardStep === 3 && (
            <div className="space-y-4 animate-view-enter">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Tu Entrenador Personal
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Podrás enfrentarlo en «Jugar contra tu Entrenador» y recibir su estilo en tus análisis.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto thin-scrollbar pr-1">
                {COACH_OPTIONS.map((opt) => {
                  const champ = getChampionById(opt.id);
                  const selected = coachId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCoachId(opt.id)}
                      className={`text-left p-3 rounded-2xl border flex items-center gap-3 btn-micro ${
                        selected
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                          : 'bg-[#0F1115]/75 border-[#2A2F3D] hover:border-[#3D455A]'
                      }`}
                    >
                      {champ ? (
                        <ChampionAvatar champion={champ} size="sm" defeated={selected} />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#10B981]/15 border border-[#10B981]/50 flex items-center justify-center text-[#10B981] shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{opt.name}</p>
                        <p className="text-[10px] text-[#94A3B8] truncate">{opt.subtitle}</p>
                        <p className="text-[10px] font-mono-tabular text-[#D4AF37] mt-0.5">
                          Elo {opt.eloLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setWizardStep(4)}
                className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm flex items-center justify-center gap-2 btn-micro"
              >
                <span>Continuar</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* PASO 4: Plan PRO / Plan Gratis */}
          {wizardStep === 4 && (
            <div className="space-y-4 animate-view-enter">
              <div className="text-center">
                <span className="text-[11px] font-semibold tracking-wider text-[#D4AF37]">
                  AJEDREZ PRO
                </span>
                <h2 className="font-display text-xl font-bold text-white mt-0.5">
                  Desbloquea la experiencia completa
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D]">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    billingCycle === 'monthly' ? 'bg-[#181B22] text-white' : 'text-[#94A3B8]'
                  }`}
                >
                  Mensual · $7.99/mes
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    billingCycle === 'annual' ? 'bg-[#D4AF37] text-[#0F1115]' : 'text-[#94A3B8]'
                  }`}
                >
                  Anual · $49.99 (-48%)
                </button>
              </div>

              <div className="rounded-2xl p-4 bg-gradient-to-br from-[#1B1F2A] to-[#1D1B14] border border-[#D4AF37]/50 space-y-2.5">
                {[
                  'Brillo dorado animado en tu nombre e insignias',
                  'Análisis profundo con Stockfish offline y exportador PDF',
                  'Acceso completo a los 18 Campeones, Leyendas y Bot David (2436)',
                  'Generador ilimitado de Puzzles desde tus errores',
                ].map((feat) => (
                  <div key={feat} className="flex items-start gap-2 text-xs text-[#E2E8F0]">
                    <Check className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => finishSetup(false)}
                  className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm btn-micro"
                >
                  Continuar con Plan Gratis
                </button>
                <button
                  type="button"
                  onClick={() => finishSetup(true)}
                  className="w-full min-h-[42px] rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/60 text-[#FDE68A] font-semibold text-xs btn-micro"
                >
                  Activar vista previa Modo PRO ahora
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PANTALLA 4: BIENVENIDA MOTIVACIONAL */}
      {screen === 'welcome' && (
        <div className="relative z-10 w-full max-w-md text-center space-y-4 animate-view-enter">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-[#10B981]/25 to-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[#D4AF37] shadow-2xl">
            <Crown className="w-8 h-8" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            ¡Bienvenido al tablero, {displayName.trim() || 'Maestro'}!
          </h2>
          <p className="text-sm text-[#CBD5E1] max-w-sm mx-auto leading-relaxed">
            Tu tablero, Stockfish offline y tu entrenador{' '}
            <span className="text-[#D4AF37] font-semibold">
              {COACH_OPTIONS.find((c) => c.id === coachId)?.name ?? 'Maestro'}
            </span>{' '}
            están listos para tu primera victoria.
          </p>
          <button
            type="button"
            onClick={() =>
              onCompleteOnboarding({
                displayName: (displayName.trim() || 'Maestro').slice(0, 40),
                username: sanitizeUsername(username.trim() || displayName.trim() || 'maestro'),
                level,
                coachId,
                onboardingCompleted: true,
              })
            }
            className="min-h-[44px] px-6 rounded-xl bg-[#10B981] text-[#0F1115] font-semibold text-sm btn-micro"
          >
            Entrar al tablero
          </button>
        </div>
      )}
    </div>
  );
};
