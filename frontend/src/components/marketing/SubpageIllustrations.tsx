import React from 'react';
import { cn } from '../../lib/utils';

export type SignalMiniKind =
  | 'reach'
  | 'interaction'
  | 'small-wins'
  | 'stability'
  | 'saturation'
  | 'forecast';

/**
 * Handcrafted ink-outlined flat SVG mini-diagrams for the Insights methodology
 * dictionary, visually matching `EditorialThumbnails.tsx` and the light theme.
 * Dashed paths are static SVG attributes so dashes always stay crisp.
 */
export const SignalMiniChart: React.FC<{ kind: SignalMiniKind; className?: string }> = ({
  kind,
  className,
}) => {
  switch (kind) {
    case 'reach':
      return (
        <svg viewBox="0 0 220 76" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="220" height="76" rx="10" fill="#FBFAF8" />
          <line x1="16" y1="46" x2="204" y2="46" stroke="#7C5CD6" strokeDasharray="4 3" strokeOpacity="0.6" />
          <text x="202" y="42" textAnchor="end" fill="#4A2E8F" fontSize="8" fontWeight="700">
            1× baseline
          </text>
          <rect x="28" y="46" width="26" height="18" rx="4" fill="#E9E2F6" stroke="#181719" strokeWidth="1.4" />
          <rect x="66" y="34" width="26" height="30" rx="4" fill="#C9BCF0" stroke="#181719" strokeWidth="1.4" />
          <rect x="104" y="16" width="26" height="48" rx="4" fill="#91F5D3" stroke="#181719" strokeWidth="1.4" />
          <rect x="142" y="26" width="26" height="38" rx="4" fill="#FF98C1" stroke="#181719" strokeWidth="1.4" />
          <line x1="16" y1="64" x2="204" y2="64" stroke="#D5CEDE" />
        </svg>
      );

    case 'interaction':
      return (
        <svg viewBox="0 0 220 76" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="220" height="76" rx="10" fill="#FBFAF8" />
          <rect x="24" y="20" width="128" height="14" rx="7" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
          <rect x="24" y="20" width="82" height="14" rx="7" fill="#91F5D3" stroke="#181719" strokeWidth="1.4" />
          <text x="162" y="30" fill="#171717" fontSize="9" fontWeight="700">Likes</text>
          <rect x="24" y="44" width="128" height="14" rx="7" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
          <rect x="24" y="44" width="46" height="14" rx="7" fill="#FF98C1" stroke="#181719" strokeWidth="1.4" />
          <text x="162" y="54" fill="#171717" fontSize="9" fontWeight="700">Notes</text>
        </svg>
      );

    case 'small-wins':
      return (
        <svg viewBox="0 0 220 76" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="220" height="76" rx="10" fill="#FBFAF8" />
          <rect x="20" y="14" width="86" height="44" rx="8" fill="#91F5D3" fillOpacity="0.28" stroke="#167A59" strokeDasharray="3 3" strokeOpacity="0.5" />
          <circle cx="44" cy="30" r="6" fill="#167A59" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="68" cy="24" r="7" fill="#167A59" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="88" cy="40" r="5.5" fill="#167A59" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="136" cy="52" r="5" fill="#A9A1B3" />
          <circle cx="164" cy="46" r="5" fill="#A9A1B3" />
          <circle cx="188" cy="38" r="5" fill="#A9A1B3" />
          <text x="26" y="68" fill="#17453A" fontSize="8" fontWeight="700">Small channels</text>
          <text x="196" y="68" textAnchor="end" fill="#6B6573" fontSize="8">Giants</text>
        </svg>
      );

    case 'stability':
      return (
        <svg viewBox="0 0 220 76" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="220" height="76" rx="10" fill="#FBFAF8" />
          <rect x="18" y="24" width="184" height="24" rx="6" fill="#F1ECFF" />
          <path d="M 20 38 L 48 34 L 78 36 L 108 32 L 138 35 L 168 33 L 198 34" fill="none" stroke="#7C5CD6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 20 56 L 48 16 L 78 52 L 108 22 L 138 58 L 168 18 L 198 48" fill="none" stroke="#FF98C1" strokeWidth="1.6" strokeDasharray="3 3" strokeOpacity="0.85" />
          <text x="20" y="69" fill="#4A2E8F" fontSize="8" fontWeight="700">Steady band</text>
          <text x="200" y="69" textAnchor="end" fill="#A32458" fontSize="8">Spiky</text>
        </svg>
      );

    case 'saturation':
      return (
        <svg viewBox="0 0 220 76" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="220" height="76" rx="10" fill="#FBFAF8" />
          <g transform="translate(22, 18)">
            <rect x="0" y="0" width="176" height="16" rx="8" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
            <rect x="0" y="0" width="60" height="16" rx="8" fill="#91F5D3" />
            <rect x="60" y="0" width="58" height="16" fill="#FFF3C4" />
            <rect x="118" y="0" width="58" height="16" rx="8" fill="#FFD3E4" />
            <rect x="0" y="0" width="176" height="16" rx="8" fill="none" stroke="#181719" strokeWidth="1.4" />
            <circle cx="52" cy="8" r="6" fill="#181719" stroke="#FFFFFF" strokeWidth="1.5" />
          </g>
          <text x="24" y="54" fill="#167A59" fontSize="8.5" fontWeight="700">Open room</text>
          <text x="196" y="54" textAnchor="end" fill="#A32458" fontSize="8.5" fontWeight="700">Crowded</text>
        </svg>
      );

    case 'forecast':
      return (
        <svg viewBox="0 0 220 76" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="220" height="76" rx="10" fill="#FBFAF8" />
          <path d="M 118 42 C 148 28, 178 16, 204 12 L 204 52 C 178 52, 148 48, 118 42 Z" fill="#FFE4EE" />
          <line x1="118" y1="10" x2="118" y2="62" stroke="#181719" strokeOpacity="0.28" strokeDasharray="3 3" />
          <path d="M 16 56 L 44 52 L 72 48 L 96 46 L 118 42" fill="none" stroke="#7C5CD6" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 118 42 C 148 36, 178 30, 204 28" fill="none" stroke="#E0548A" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round" />
          <circle cx="118" cy="42" r="3" fill="#7C5CD6" />
          <circle cx="204" cy="28" r="3.2" fill="#E0548A" />
          <text x="16" y="68" fill="#4A2E8F" fontSize="8" fontWeight="700">Measured</text>
          <text x="204" y="68" textAnchor="end" fill="#A32458" fontSize="8" fontWeight="700">Range</text>
        </svg>
      );
  }
};

/**
 * Handcrafted flat SVG previews for the 4 ProductPage modules.
 */
export const ModulePreviewSvg: React.FC<{
  kind: 'trends' | 'strategy' | 'analytics' | 'planner';
  className?: string;
}> = ({ kind, className }) => {
  switch (kind) {
    case 'trends':
      return (
        <svg viewBox="0 0 320 120" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="320" height="120" rx="12" fill="#FBFAF8" />
          {[
            { y: 16, w: 184, chip: '#91F5D3', score: '86' },
            { y: 48, w: 156, chip: '#D9CEF5', score: '81' },
            { y: 80, w: 132, chip: '#FF98C1', score: '74' },
          ].map((row) => (
            <g key={row.y}>
              <rect x="16" y={row.y} width="288" height="24" rx="7" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
              <rect x="26" y={row.y + 7} width={row.w} height="10" rx="5" fill={row.chip} />
              <rect x="262" y={row.y + 5} width="32" height="14" rx="5" fill="#F1ECFF" />
              <text x="278" y={row.y + 15} textAnchor="middle" fill="#4A2E8F" fontSize="8.5" fontWeight="700">
                {row.score}
              </text>
            </g>
          ))}
        </svg>
      );

    case 'strategy':
      return (
        <svg viewBox="0 0 320 120" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="320" height="120" rx="12" fill="#FBFAF8" />
          <rect x="16" y="14" width="288" height="92" rx="10" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
          <rect x="30" y="28" width="176" height="14" rx="4" fill="#FF98C1" fillOpacity="0.55" />
          <rect x="30" y="48" width="234" height="8" rx="4" fill="#EAE4F2" />
          <rect x="30" y="64" width="196" height="8" rx="4" fill="#EAE4F2" />
          <rect x="30" y="82" width="54" height="14" rx="7" fill="#F1ECFF" stroke="#181719" strokeWidth="1.1" />
          <rect x="92" y="82" width="54" height="14" rx="7" fill="#EBFDF6" stroke="#181719" strokeWidth="1.1" />
          <rect x="154" y="82" width="66" height="14" rx="7" fill="#FFF1F7" stroke="#181719" strokeWidth="1.1" />
        </svg>
      );

    case 'analytics':
      return (
        <svg viewBox="0 0 320 120" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="320" height="120" rx="12" fill="#FBFAF8" />
          <rect x="16" y="14" width="180" height="92" rx="10" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
          <path d="M 30 34 C 66 36, 98 62, 134 68 C 154 72, 170 78, 182 84" fill="none" stroke="#7C5CD6" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="208" y="14" width="96" height="92" rx="10" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
          <rect x="224" y="66" width="14" height="24" rx="3" fill="#D9CEF5" stroke="#181719" strokeWidth="1.2" />
          <rect x="249" y="42" width="14" height="48" rx="3" fill="#91F5D3" stroke="#181719" strokeWidth="1.2" />
          <rect x="274" y="54" width="14" height="36" rx="3" fill="#FF98C1" stroke="#181719" strokeWidth="1.2" />
        </svg>
      );

    case 'planner':
      return (
        <svg viewBox="0 0 320 120" className={cn('h-auto w-full', className)} aria-hidden="true">
          <rect width="320" height="120" rx="12" fill="#FBFAF8" />
          <rect x="16" y="14" width="288" height="92" rx="10" fill="#FFFFFF" stroke="#181719" strokeWidth="1.4" />
          {[0, 1, 2, 3, 4].map((col) =>
            [0, 1, 2].map((row) => {
              const x = 30 + col * 54;
              const y = 26 + row * 24;
              const active =
                (col === 1 && row === 0) || (col === 3 && row === 1) || (col === 2 && row === 2);
              const fill =
                col === 1 && row === 0
                  ? '#F1ECFF'
                  : col === 3 && row === 1
                    ? '#91F5D3'
                    : col === 2 && row === 2
                      ? '#FF98C1'
                      : '#FBFAF8';
              return (
                <rect
                  key={`${col}-${row}`}
                  x={x}
                  y={y}
                  width="44"
                  height="16"
                  rx="4"
                  fill={fill}
                  stroke={active ? '#181719' : '#E5E0E8'}
                  strokeWidth={active ? '1.3' : '1'}
                />
              );
            })
          )}
        </svg>
      );
  }
};
