import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookOpen, Crown, Image as ImageIcon, LayoutGrid, Swords } from 'lucide-react';
import { AnalyzeView } from './components/AnalyzeView';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PlayView, type MatchFinishSummary } from './components/PlayView';
import { ProfileView, type MasSubWindow } from './components/ProfileView';
import { LearnView } from './components/StructuralTabs';
import { WALLPAPER_PRESETS, WallpaperModal } from './components/WallpaperModal';
import { isFirebaseConfigured } from './firebase';
import { saveAnalyzedOrPlayedGame } from './services/savedGamesService';
import {
  applyMatchMetricsToProfile,
  getSavedAuthMode,
  loadLocalProfile,
  loadOrCreateCloudProfile,
  logoutSession,
  persistProfileChanges,
  setSavedAuthMode,
  subscribeFirebaseUser,
} from './services/userService';
import type { AnalysisLoadPayload } from './types/analysis';
import type { NavTab, WallpaperConfig } from './types/chess';
import type { AuthMode, UserProfile } from './types/profile';
import { hasActiveProPlan } from './utils/proCustomization';

const WALLPAPER_STORAGE_KEY = 'ajedrez_wallpaper_v1';
const PREFS_STORAGE_KEY = 'ajedrez_prefs_v1';
const TROPHIES_STORAGE_KEY = 'ajedrez_trophies_v1';

const DEFAULT_WALLPAPER: WallpaperConfig = {
  preset: 'carbon-mate',
  customUrl: null,
  overlayOpacity: 0.78,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('jugar');
  const [requestedMasWindow, setRequestedMasWindow] = useState<MasSubWindow | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [analysisPayload, setAnalysisPayload] = useState<AnalysisLoadPayload | null>(null);
  const [customPlayFen, setCustomPlayFen] = useState<string | null>(null);

  const [wallpaper, setWallpaper] = useState<WallpaperConfig>(() => {
    try {
      const raw = localStorage.getItem(WALLPAPER_STORAGE_KEY);
      if (raw) return { ...DEFAULT_WALLPAPER, ...JSON.parse(raw) };
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_WALLPAPER;
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) return JSON.parse(raw).soundEnabled ?? true;
    } catch {
      // Ignore
    }
    return true;
  });

  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) return JSON.parse(raw).hapticsEnabled ?? true;
    } catch {
      // Ignore
    }
    return true;
  });

  const [defeatedIds, setDefeatedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(TROPHIES_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore
    }
    return [];
  });

  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    const saved = getSavedAuthMode();
    if (saved === 'guest') return 'guest';
    return isFirebaseConfigured ? 'signed-out' : 'signed-out';
  });

  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    loadLocalProfile(defeatedIds)
  );

  const [onboardingStep, setOnboardingStep] = useState<'splash' | 'auth' | 'wizard' | null>(
    () => (loadLocalProfile([]).onboardingCompleted ? null : 'splash')
  );

  // Escucha sesión de Firebase si está configurado
  useEffect(() => {
    const unsubscribe = subscribeFirebaseUser(async (fbUser) => {
      if (fbUser) {
        setAuthMode('firebase');
        setSavedAuthMode('firebase');
        try {
          const cloudProfile = await loadOrCreateCloudProfile(fbUser, defeatedIds);
          setUserProfile(cloudProfile);
          if (cloudProfile.onboardingCompleted) {
            setOnboardingStep(null);
          } else {
            setOnboardingStep((prev) => (prev === 'auth' ? 'wizard' : prev ?? 'wizard'));
          }
          if (cloudProfile.defeatedChampions.length > 0) {
            setDefeatedIds((prev) =>
              Array.from(new Set([...prev, ...cloudProfile.defeatedChampions]))
            );
          }
        } catch {
          // Mantiene respaldo local si hay fallo de red
        }
      } else {
        const saved = getSavedAuthMode();
        if (saved === 'guest') {
          setAuthMode('guest');
        }
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(WALLPAPER_STORAGE_KEY, JSON.stringify(wallpaper));
    } catch {
      // Ignore quota errors
    }
  }, [wallpaper]);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ soundEnabled, hapticsEnabled })
      );
    } catch {
      // Ignore
    }
  }, [soundEnabled, hapticsEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(TROPHIES_STORAGE_KEY, JSON.stringify(defeatedIds));
    } catch {
      // Ignore
    }
  }, [defeatedIds]);

  const handleUnlockChampion = useCallback(
    (championId: string): boolean => {
      let wasNew = false;
      setDefeatedIds((prev) => {
        if (prev.includes(championId)) return prev;
        wasNew = true;
        const nextList = [...prev, championId];
        persistProfileChanges(userProfile, { defeatedChampions: nextList })
          .then((res) => setUserProfile(res.profile))
          .catch(() => {});
        return nextList;
      });
      return wasNew;
    },
    [userProfile]
  );

  const handleMatchFinished = useCallback(
    async (summary: MatchFinishSummary) => {
      try {
        await saveAnalyzedOrPlayedGame({
          uid: userProfile.uid,
          title: summary.title,
          initialFen: summary.initialFen,
          entries: summary.entries,
          result: summary.result,
        });

        const metricsPatch = applyMatchMetricsToProfile(userProfile, {
          outcome: summary.outcome,
          opponentElo: summary.opponentElo,
        });
        const res = await persistProfileChanges(userProfile, metricsPatch);
        setUserProfile(res.profile);
      } catch {
        // Ignore background persistence failure
      }
    },
    [userProfile]
  );

  const handleGameEvaluated = useCallback(
    async (summary: {
      id: string;
      title: string;
      initialFen: string;
      entries: import('./types/chess').MoveHistoryEntry[];
      accuracyWhite: number;
      accuracyBlack: number;
    }) => {
      try {
        await saveAnalyzedOrPlayedGame({
          id: summary.id,
          uid: userProfile.uid,
          title: summary.title,
          initialFen: summary.initialFen,
          entries: summary.entries,
          result: '*',
          accuracyWhite: summary.accuracyWhite,
          accuracyBlack: summary.accuracyBlack,
        });
      } catch {
        // Ignore
      }
    },
    [userProfile.uid]
  );

  const handleOpeningCompleted = useCallback(async () => {
    const res = await persistProfileChanges(userProfile, {
      skills: {
        ...userProfile.skills,
        apertura: Math.min(99, userProfile.skills.apertura + 2),
      },
      stats: {
        ...userProfile.stats,
        openingsPracticed: userProfile.stats.openingsPracticed + 1,
      },
    });
    setUserProfile(res.profile);
  }, [userProfile]);

  const handlePuzzleSolved = useCallback(async () => {
    const res = await persistProfileChanges(userProfile, {
      skills: {
        ...userProfile.skills,
        tactica: Math.min(99, userProfile.skills.tactica + 2),
      },
      stats: {
        ...userProfile.stats,
        puzzlesSolved: userProfile.stats.puzzlesSolved + 1,
      },
    });
    setUserProfile(res.profile);
  }, [userProfile]);

  const handleEndgameWon = useCallback(async () => {
    const res = await persistProfileChanges(userProfile, {
      skills: {
        ...userProfile.skills,
        finales: Math.min(99, userProfile.skills.finales + 3),
      },
    });
    setUserProfile(res.profile);
  }, [userProfile]);

  const handleEnterGuestMode = useCallback(() => {
    setSavedAuthMode('guest');
    setAuthMode('guest');
    setUserProfile(loadLocalProfile(defeatedIds));
  }, [defeatedIds]);

  const handleCompleteOnboarding = useCallback(
    async (patch: Partial<UserProfile>) => {
      try {
        const res = await persistProfileChanges(userProfile, {
          ...patch,
          onboardingCompleted: true,
        });
        setUserProfile(res.profile);
      } finally {
        setOnboardingStep(null);
      }
    },
    [userProfile]
  );

  const handleSignOut = useCallback(async () => {
    await logoutSession();
    setAuthMode('signed-out');
    setOnboardingStep('auth');
  }, []);

  const handleOpenAnalysis = useCallback((payload: AnalysisLoadPayload) => {
    setAnalysisPayload(payload);
    setActiveTab('analizar');
  }, []);

  const handlePlayFromFen = useCallback((fen: string) => {
    setCustomPlayFen(fen);
    setActiveTab('jugar');
  }, []);

  const activePreset = WALLPAPER_PRESETS.find((p) => p.id === wallpaper.preset);
  const isCustomImage = wallpaper.preset === 'custom' && Boolean(wallpaper.customUrl);

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col bg-[#0F1115] text-[#F1F5F9] overflow-x-hidden">
      {/* Dynamic Background Layer */}
      <div
        className="fixed inset-0 z-0 pointer-events-none transition-all duration-300"
        style={
          isCustomImage && wallpaper.customUrl
            ? {
                backgroundImage: `url("${wallpaper.customUrl}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : activePreset?.previewStyle ?? WALLPAPER_PRESETS[0].previewStyle
        }
        aria-hidden="true"
      />

      {/* Automatic Translucent Dark Contrast Scrim */}
      <div
        className="fixed inset-0 z-0 pointer-events-none backdrop-blur-[2px]"
        style={{
          backgroundColor: `rgba(15, 17, 21, ${
            isCustomImage ? wallpaper.overlayOpacity : Math.min(wallpaper.overlayOpacity, 0.52)
          })`,
        }}
        aria-hidden="true"
      />

      {/* Compact Sticky Top Header (44px + safe area) */}
      <header className="sticky top-0 z-30 pt-safe bg-[#0F1115]/85 backdrop-blur-md border-b border-[#2A2F3D]/80">
        <div className="max-w-6xl mx-auto h-11 px-3 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-6 h-6 rounded-lg bg-[#181B22] border border-[#2A2F3D] flex items-center justify-center text-[#D4AF37]">
              <Crown className="w-3.5 h-3.5" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              Ajedrez
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setRequestedMasWindow('pro');
                setActiveTab('mas');
              }}
              className={`min-h-[34px] px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all btn-micro whitespace-nowrap shrink-0 ${
                hasActiveProPlan(userProfile)
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37]/65 text-[#FDE68A]'
                  : 'bg-[#181B22]/90 border-[#D4AF37]/45 hover:border-[#D4AF37] text-[#FDE68A]'
              }`}
              aria-label="Planes PRO y Canje"
            >
              <Crown className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{hasActiveProPlan(userProfile) ? 'PRO Activo' : 'Planes PRO'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[40px] min-w-[40px] -mr-1.5 px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium text-[#CBD5E1] hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
              aria-label="Cambiar fondo y preferencias"
              title="Fondo de pantalla y ajustes"
            >
              <ImageIcon className="w-4 h-4 text-[#10B981]" />
              <span className="hidden sm:inline">Fondo y ajustes</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport con transición animada */}
      <main className="relative z-10 flex-1 pb-16">
        <div key={activeTab} className="animate-view-enter">
          {activeTab === 'jugar' && (
            <PlayView
              soundEnabled={soundEnabled}
              hapticsEnabled={hapticsEnabled}
              defeatedIds={defeatedIds}
              preferredCoachId={userProfile.coachId}
              userElo={userProfile.elo}
              userProfile={userProfile}
              onUnlockChampion={handleUnlockChampion}
              customStartFen={customPlayFen}
              onClearCustomStartFen={() => setCustomPlayFen(null)}
              onOpenAnalysis={handleOpenAnalysis}
              onMatchFinished={handleMatchFinished}
            />
          )}
          {activeTab === 'aprender' && (
            <LearnView
              uid={userProfile.uid}
              onSendToAnalyzer={handleOpenAnalysis}
              onOpeningCompleted={handleOpeningCompleted}
              onPuzzleSolved={handlePuzzleSolved}
              onEndgameWon={handleEndgameWon}
            />
          )}
          {activeTab === 'analizar' && (
            <AnalyzeView
              uid={userProfile.uid}
              externalPayload={analysisPayload}
              onPlayFromFen={handlePlayFromFen}
              onGameEvaluated={handleGameEvaluated}
            />
          )}
          {activeTab === 'mas' && (
            <ProfileView
              authMode={authMode}
              profile={userProfile}
              defeatedIds={defeatedIds}
              soundEnabled={soundEnabled}
              hapticsEnabled={hapticsEnabled}
              requestedSubWindow={requestedMasWindow}
              onClearRequestedSubWindow={() => setRequestedMasWindow(null)}
              onToggleSound={() => setSoundEnabled((s) => !s)}
              onToggleHaptics={() => setHapticsEnabled((h) => !h)}
              onUpdateProfile={setUserProfile}
              onEnterGuestMode={handleEnterGuestMode}
              onSignOut={handleSignOut}
              onOpenSettings={() => setSettingsOpen(true)}
              onReplayOnboarding={() => setOnboardingStep('splash')}
              onStartFriendChallenge={() => setActiveTab('jugar')}
              onOpenGameInAnalyzer={(rec) =>
                handleOpenAnalysis({
                  id: rec.id,
                  title: rec.title,
                  whiteName: 'Blancas',
                  whiteRating: null,
                  blackName: 'Negras',
                  blackRating: null,
                  pgn: rec.pgn,
                  sourceLabel: 'Perfil',
                })
              }
            />
          )}
        </div>
      </main>

      {/* Fixed Bottom Navigation Bar (52px + safe area) */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 left-0 right-0 z-40 pb-safe bg-[#0F1115]/92 backdrop-blur-lg border-t border-[#2A2F3D]"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-4 h-[52px]">
          {(
            [
              { id: 'jugar', label: 'Jugar', icon: Swords },
              { id: 'aprender', label: 'Aprender', icon: BookOpen },
              { id: 'analizar', label: 'Analizar', icon: BarChart3 },
              { id: 'mas', label: 'Más', icon: LayoutGrid },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-all active:scale-95 ${
                  isActive ? 'text-[#10B981]' : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#10B981]" />
                )}
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] font-medium leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Flujo de Onboarding Animado */}
      {onboardingStep !== null && (
        <OnboardingFlow
          initialStep={onboardingStep}
          skipAuth={authMode !== 'signed-out'}
          profile={userProfile}
          onEnterGuestSession={handleEnterGuestMode}
          onCompleteOnboarding={handleCompleteOnboarding}
        />
      )}

      {/* Wallpaper & Preferences Modal */}
      <WallpaperModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={wallpaper}
        onChangeConfig={setWallpaper}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        hapticsEnabled={hapticsEnabled}
        onToggleHaptics={() => setHapticsEnabled((h) => !h)}
      />
    </div>
  );
}
