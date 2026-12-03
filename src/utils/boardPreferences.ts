import { useEffect, useState } from 'react';
import type { BoardThemeId, BoardVisualPreferences } from '../types/chess';

const BOARD_PREFS_KEY = 'ajedrez_board_prefs_v1';
const BOARD_PREFS_EVENT = 'ajedrez-board-prefs-changed';

export const DEFAULT_BOARD_PREFS: BoardVisualPreferences = {
  boardTheme: 'slate-tourney',
  pieceStyle: 'neo',
  showCoordinates: true,
  highlightLastMove: true,
  enlargeDraggedPiece: true,
  animationsEnabled: true,
  darkThemeAccent: 'emerald',
};

export interface BoardThemeDefinition {
  name: string;
  lightHex: string;
  darkHex: string;
  coordLightHex: string;
  coordDarkHex: string;
  limitedEdition?: boolean;
  lightGradient?: string;
  darkGradient?: string;
  frameAccentHex?: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeDefinition> = {
  'slate-tourney': {
    name: 'Pizarra Torneo',
    lightHex: '#C4CCD8',
    darkHex: '#465164',
    coordLightHex: '#394354',
    coordDarkHex: '#CBD5E1',
  },
  'emerald-club': {
    name: 'Esmeralda Club',
    lightHex: '#DCE5DD',
    darkHex: '#3D6B52',
    coordLightHex: '#284A38',
    coordDarkHex: '#E2EFE6',
  },
  'walnut-classic': {
    name: 'Nogal Clásico',
    lightHex: '#E2CFAF',
    darkHex: '#7A5438',
    coordLightHex: '#593A22',
    coordDarkHex: '#F3E8D7',
  },
  'midnight-ink': {
    name: 'Obsidiana Nocturna',
    lightHex: '#9DA7B8',
    darkHex: '#2C3342',
    coordLightHex: '#202632',
    coordDarkHex: '#CBD5E1',
  },
  'marmol-imperial': {
    name: 'Mármol Imperial',
    lightHex: '#EDEAE2',
    darkHex: '#3C4654',
    coordLightHex: '#3C4654',
    coordDarkHex: '#EDEAE2',
    limitedEdition: true,
    lightGradient: 'linear-gradient(135deg, #F5F2EA 0%, #DFDAD0 52%, #EDE8DD 100%)',
    darkGradient: 'linear-gradient(135deg, #475262 0%, #2C3542 58%, #3B4554 100%)',
    frameAccentHex: '#D4AF37',
  },
  'nogal-real': {
    name: 'Madera de Nogal Real',
    lightHex: '#E8D5B5',
    darkHex: '#5C3720',
    coordLightHex: '#4B2B17',
    coordDarkHex: '#F5E7CE',
    limitedEdition: true,
    lightGradient: 'linear-gradient(150deg, #EEDDC0 0%, #D9BC90 100%)',
    darkGradient: 'linear-gradient(150deg, #6E4327 0%, #482814 100%)',
    frameAccentHex: '#C59B5F',
  },
  'obsidiana-pro': {
    name: 'Obsidiana',
    lightHex: '#636B7C',
    darkHex: '#151922',
    coordLightHex: '#141820',
    coordDarkHex: '#D4AF37',
    limitedEdition: true,
    lightGradient: 'linear-gradient(145deg, #747E91 0%, #4E5666 100%)',
    darkGradient: 'linear-gradient(145deg, #1E2330 0%, #0E1117 100%)',
    frameAccentHex: '#10B981',
  },
};

export function loadBoardPreferences(): BoardVisualPreferences {
  try {
    const raw = localStorage.getItem(BOARD_PREFS_KEY);
    if (raw) {
      return { ...DEFAULT_BOARD_PREFS, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage error
  }
  return DEFAULT_BOARD_PREFS;
}

export function saveBoardPreferences(next: BoardVisualPreferences): void {
  try {
    localStorage.setItem(BOARD_PREFS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(BOARD_PREFS_EVENT, { detail: next }));
  } catch {
    // Ignore
  }
}

export function useBoardPreferences(): [
  BoardVisualPreferences,
  (patch: Partial<BoardVisualPreferences>) => void,
] {
  const [prefs, setPrefs] = useState<BoardVisualPreferences>(() => loadBoardPreferences());

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<BoardVisualPreferences>;
      if (custom.detail) {
        setPrefs(custom.detail);
      } else {
        setPrefs(loadBoardPreferences());
      }
    };
    window.addEventListener(BOARD_PREFS_EVENT, handler);
    return () => window.removeEventListener(BOARD_PREFS_EVENT, handler);
  }, []);

  const updatePrefs = (patch: Partial<BoardVisualPreferences>) => {
    const merged = { ...loadBoardPreferences(), ...patch };
    setPrefs(merged);
    saveBoardPreferences(merged);
  };

  return [prefs, updatePrefs];
}
