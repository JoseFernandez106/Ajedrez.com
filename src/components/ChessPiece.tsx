import React from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import type { PieceStyleId } from '../types/chess';
import { useBoardPreferences } from '../utils/boardPreferences';

interface ChessPieceProps {
  type: PieceSymbol;
  color: Color;
  styleOverride?: PieceStyleId;
  className?: string;
}

/**
 * High-contrast Tournament / Neo / Classic / Minimal SVG chess pieces
 * so both light and dark pieces read cleanly on mobile.
 */
export const ChessPiece: React.FC<ChessPieceProps> = ({
  type,
  color,
  styleOverride,
  className = 'w-full h-full',
}) => {
  const [prefs] = useBoardPreferences();
  const activeStyle = styleOverride ?? prefs.pieceStyle;
  const isWhite = color === 'w';

  let fillMain = isWhite ? '#FFFFFF' : '#1E232D';
  let fillShadow = isWhite ? '#DCE3EC' : '#12161D';
  let stroke = isWhite ? '#141820' : '#0A0C10';
  let highlight = isWhite ? '#FFFFFF' : '#94A3B8';
  let detail = isWhite ? '#2C3442' : '#CBD5E1';

  if (activeStyle === 'classic') {
    fillMain = isWhite ? '#F6EAD2' : '#2E1F16';
    fillShadow = isWhite ? '#DEC59E' : '#1B110B';
    stroke = isWhite ? '#3E2718' : '#0F0906';
    highlight = isWhite ? '#FFF9EE' : '#B68F6D';
    detail = isWhite ? '#5C3A21' : '#DFC39D';
  } else if (activeStyle === 'minimal') {
    fillMain = isWhite ? '#F8FAFC' : '#161A22';
    fillShadow = fillMain;
    stroke = isWhite ? '#0F172A' : '#E2E8F0';
    highlight = isWhite ? '#FFFFFF' : '#64748B';
    detail = isWhite ? '#334155' : '#94A3B8';
  } else if (activeStyle === 'imperial-gold') {
    fillMain = isWhite ? '#FBF6E9' : '#232732';
    fillShadow = isWhite ? '#E5D3A3' : '#12151C';
    stroke = isWhite ? '#7A5B1A' : '#D4AF37';
    highlight = isWhite ? '#FFFDF7' : '#FDE68A';
    detail = isWhite ? '#8A671F' : '#D4AF37';
  } else if (activeStyle === 'obsidian-crystal') {
    fillMain = isWhite ? '#E2F1FA' : '#11161E';
    fillShadow = isWhite ? '#B4D6EA' : '#090C11';
    stroke = isWhite ? '#1D4ED8' : '#38BDF8';
    highlight = isWhite ? '#FFFFFF' : '#7DD3FC';
    detail = isWhite ? '#0369A1' : '#38BDF8';
  }

  switch (type) {
    case 'p':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <ellipse cx="22.5" cy="40" rx="12" ry="2.1" fill="#000" opacity="0.22" />
          <path
            d="M22.5 9.2c-2.3 0-4.1 1.8-4.1 4.1 0 .9.3 1.75.8 2.42-1.95 1.15-3.3 3.25-3.3 5.68 0 2.02.92 3.82 2.38 5.02-3.05 1.1-7.28 5.45-7.28 12.78h23c0-7.33-4.23-11.68-7.28-12.78 1.46-1.2 2.38-3 2.38-5.02 0-2.43-1.35-4.53-3.3-5.68.5-.67.8-1.52.8-2.42 0-2.3-1.8-4.1-4.1-4.1z"
            fill={fillMain}
            stroke={stroke}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M22.5 9.8c1.9 0 3.4 1.45 3.4 3.4 0 .8-.25 1.55-.7 2.18 1.85 1.12 3.1 3.08 3.1 5.38 0 1.88-.82 3.56-2.18 4.7 2.72 1.04 6.45 4.98 6.68 11.74H23.2c0-7.5 0-20.2-.7-27.4z"
            fill={fillShadow}
            opacity="0.65"
          />
          <path
            d="M14.5 36.2h16M18.6 26.2c2.4.7 5.4.7 7.8 0"
            fill="none"
            stroke={detail}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity={isWhite ? '0.45' : '0.82'}
          />
        </svg>
      );

    case 'r':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <ellipse cx="22.5" cy="40.2" rx="14.5" ry="2.2" fill="#000" opacity="0.24" />
          <g fill={fillMain} stroke={stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9.5 38.8h26v-3.2h-26v3.2z" />
            <path d="M12.2 35.6v-3.8h20.6v3.8H12.2z" />
            <path d="M11.5 14V9h4v2.2h4.8V9h4.4v2.2h4.8V9h4v5" />
            <path d="M33.5 14l-3 3H14.5l-3-3" />
            <path d="M30.5 17v12.2H14.5V17" />
            <path d="M30.5 29.2l2.3 2.6H12.2l2.3-2.6" />
          </g>
          <path
            d="M23.5 17h7v12.2h-7V17zm0-8h1.2v2.2h4.8V9h4v5l-3 3h-7V9z"
            fill={fillShadow}
            opacity="0.65"
          />
          <g stroke={detail} strokeWidth="1.2" fill="none" strokeLinecap="round" opacity={isWhite ? '0.5' : '0.85'}>
            <path d="M12 14h21" />
            <path d="M15 17.2h15" />
            <path d="M15 29.1h15" />
            <path d="M12.8 35.5h19.4" />
          </g>
        </svg>
      );

    case 'n':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <ellipse cx="22.5" cy="40.2" rx="14" ry="2.2" fill="#000" opacity="0.24" />
          <g fill={fillMain} stroke={stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10c10.5 1 16.2 8 15.8 28.8H14.6c0-8.8 9.8-6.4 7.8-20.8" />
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          </g>
          <path
            d="M24.6 10.6l-.45 1.45.5.15c3.15 1 5.6 2.5 7.85 6.75s2.85 10.25 2.35 19.65h2.3c.5-9.9-.85-16.5-3.25-21-2.35-4.45-5.75-6.55-9.15-7.05z"
            fill={isWhite ? '#CBD5E1' : highlight}
            opacity={isWhite ? '0.65' : '0.45'}
          />
          <circle cx="15.2" cy="15.6" r="1.2" fill={detail} />
          <path
            d="M9.7 25.5a0.6 0.6 0 1 1-1.2 0 0.6 0.6 0 1 1 1.2 0z"
            fill={detail}
          />
          <path
            d="M15.5 36.2h21.5"
            fill="none"
            stroke={detail}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity={isWhite ? '0.45' : '0.8'}
          />
        </svg>
      );

    case 'b':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <ellipse cx="22.5" cy="40.2" rx="14" ry="2.2" fill="#000" opacity="0.24" />
          <g fill={fillMain} stroke={stroke} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9.2 36c3.39-.97 10.11.43 13.3-2 3.19 2.43 9.91 1.03 13.3 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-9.91.46-13.3-1-3.39 1.46-9.91.03-13.3 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" />
            <path d="M15 32c2.5 2.4 12.5 2.4 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <circle cx="22.5" cy="8" r="2.4" />
          </g>
          <path
            d="M22.5 10.8c8.5 3.6 8.3 12.6 3.5 14.8l2 3.8c0 .5.4 1.2-.1 2.2-1.8 1.2-4.6 1.5-5.4 1.5V10.8z"
            fill={fillShadow}
            opacity="0.55"
          />
          <path
            d="M17.5 26h10M15.2 29.8h14.6M22.5 15.5v5M20 18h5"
            fill="none"
            stroke={detail}
            strokeWidth="1.45"
            strokeLinecap="round"
            opacity={isWhite ? '0.85' : '0.9'}
          />
        </svg>
      );

    case 'q':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <ellipse cx="22.5" cy="40.4" rx="15" ry="2.2" fill="#000" opacity="0.26" />
          <g fill={fillMain} stroke={stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="6.2" cy="12" r="2.3" />
            <circle cx="14.2" cy="9" r="2.3" />
            <circle cx="22.5" cy="7.8" r="2.4" />
            <circle cx="30.8" cy="9" r="2.3" />
            <circle cx="38.8" cy="12" r="2.3" />
            <path d="M9 26.2c8.5-1.5 21-1.5 27 0l2.5-12.5-7.5 11.2-.3-14-5.2 13.5-3-14.3-3 14.3-5.2-13.5-.3 14-7.5-11.2 2.5 12.5z" />
            <path d="M9 26.2c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          </g>
          <path
            d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0M11.2 37.2c7.5.9 15.1.9 22.6 0"
            fill="none"
            stroke={detail}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity={isWhite ? '0.65' : '0.88'}
          />
        </svg>
      );

    case 'k':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <ellipse cx="22.5" cy="40.4" rx="14.5" ry="2.2" fill="#000" opacity="0.26" />
          <g fill={fillMain} stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M22.5 11.63V5.8M19.8 8.2h5.4"
              fill="none"
              stroke={isWhite ? stroke : '#E2E8F0'}
              strokeWidth="1.9"
            />
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
            <path d="M11.5 37c5.5 3.4 15.5 3.4 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          </g>
          <path
            d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.4c5.5-2.8 15.5-2.8 21 0"
            fill="none"
            stroke={detail}
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity={isWhite ? '0.72' : '0.88'}
          />
        </svg>
      );
  }
};
