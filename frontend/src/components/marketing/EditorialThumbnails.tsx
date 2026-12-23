import React from 'react';

export type EditorialThumbKind = 'budgeting' | 'desk' | 'editing' | 'career';

/**
 * Handcrafted flat editorial SVG video thumbnails matching the exact ink-and-pastel
 * aesthetic of hero-desk.jpg and cta-workflow.jpg (#FBFAF8, #F1ECFF, #91F5D3,
 * #FF98C1, #181719) — zero photorealistic AI stock images.
 */
export const EditorialThumbnail: React.FC<{
  kind: EditorialThumbKind;
  className?: string;
}> = ({ kind, className = 'h-full w-full' }) => {
  if (kind === 'budgeting') {
    return (
      <svg
        viewBox="0 0 320 180"
        fill="none"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect width="320" height="180" fill="#FAF8F4" />
        {/* Soft mint corner wash */}
        <circle cx="290" cy="24" r="76" fill="#91F5D3" fillOpacity="0.28" />
        {/* Subtle dot paper pattern */}
        <circle cx="28" cy="28" r="2" fill="#D9D2E0" />
        <circle cx="52" cy="28" r="2" fill="#D9D2E0" />
        <circle cx="28" cy="52" r="2" fill="#D9D2E0" />

        {/* Back lavender sheet */}
        <rect
          x="52"
          y="34"
          width="174"
          height="118"
          rx="10"
          fill="#F1ECFF"
          stroke="#181719"
          strokeWidth="2"
          transform="rotate(-4 139 93)"
        />
        {/* Main white chart notebook card */}
        <rect
          x="64"
          y="28"
          width="178"
          height="122"
          rx="10"
          fill="#FFFFFF"
          stroke="#181719"
          strokeWidth="2"
        />
        {/* Window header line */}
        <line x1="64" y1="50" x2="242" y2="50" stroke="#181719" strokeWidth="1.5" />
        <circle cx="78" cy="39" r="3" fill="#FF98C1" stroke="#181719" strokeWidth="1.2" />
        <circle cx="90" cy="39" r="3" fill="#D9CEF5" stroke="#181719" strokeWidth="1.2" />
        <circle cx="102" cy="39" r="3" fill="#91F5D3" stroke="#181719" strokeWidth="1.2" />

        {/* Rising budget bars (gentle hover lift on cards) */}
        <g className="transition-transform duration-300 ease-out [transform-origin:150px_136px] group-hover:scale-y-[1.08] motion-reduce:transition-none">
          <rect x="84" y="108" width="20" height="28" rx="4" fill="#F1ECFF" stroke="#181719" strokeWidth="1.5" />
          <rect x="114" y="92" width="20" height="44" rx="4" fill="#91F5D3" stroke="#181719" strokeWidth="1.5" />
          <rect x="144" y="98" width="20" height="38" rx="4" fill="#F1ECFF" stroke="#181719" strokeWidth="1.5" />
          <rect x="174" y="76" width="20" height="60" rx="4" fill="#91F5D3" stroke="#181719" strokeWidth="1.5" />
          <rect x="204" y="64" width="20" height="72" rx="4" fill="#FF98C1" stroke="#181719" strokeWidth="1.5" />
        </g>
        <line x1="78" y1="136" x2="230" y2="136" stroke="#181719" strokeWidth="1.5" strokeLinecap="round" />

        {/* Highlighter pen */}
        <g className="transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:translate-x-0.5 motion-reduce:transition-none">
          <g transform="translate(248 64) rotate(24)">
            <rect x="0" y="0" width="16" height="58" rx="4" fill="#FF98C1" stroke="#181719" strokeWidth="1.8" />
            <rect x="0" y="42" width="16" height="16" rx="2" fill="#FFFFFF" stroke="#181719" strokeWidth="1.8" />
            <polygon points="4,58 12,58 10,66 6,66" fill="#FF98C1" stroke="#181719" strokeWidth="1.4" />
          </g>
        </g>

        {/* Small coffee cup */}
        <circle cx="42" cy="128" r="18" fill="#FFFFFF" stroke="#181719" strokeWidth="1.8" />
        <circle cx="42" cy="128" r="11" fill="#D4B59E" stroke="#181719" strokeWidth="1.4" />
        <path d="M 59 124 C 66 124, 66 134, 59 134" stroke="#181719" strokeWidth="1.8" strokeLinecap="round" />

        {/* Crisp upward arrow */}
        <path
          d="M 88 86 C 118 72, 152 68, 198 56"
          stroke="#167A59"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="4 4"
        />
      </svg>
    );
  }

  if (kind === 'desk') {
    return (
      <svg
        viewBox="0 0 320 180"
        fill="none"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect width="320" height="180" fill="#F5F2FD" />
        {/* Window daylight rectangle */}
        <rect x="206" y="16" width="90" height="106" rx="6" fill="#FFFFFF" stroke="#181719" strokeWidth="1.8" />
        <line x1="251" y1="16" x2="251" y2="122" stroke="#181719" strokeWidth="1.4" />
        <line x1="206" y1="68" x2="296" y2="68" stroke="#181719" strokeWidth="1.4" />

        {/* Desk surface */}
        <rect x="18" y="128" width="284" height="16" rx="4" fill="#FFFFFF" stroke="#181719" strokeWidth="2" />
        <rect x="34" y="144" width="12" height="36" fill="#D9CEF5" stroke="#181719" strokeWidth="1.8" />
        <rect x="274" y="144" width="12" height="36" fill="#D9CEF5" stroke="#181719" strokeWidth="1.8" />

        {/* Monitor stand + screen */}
        <rect x="148" y="106" width="24" height="22" fill="#E5E0E8" stroke="#181719" strokeWidth="1.8" />
        <rect x="132" y="122" width="56" height="6" rx="3" fill="#FFFFFF" stroke="#181719" strokeWidth="1.8" />
        <rect x="100" y="34" width="120" height="74" rx="8" fill="#FFFFFF" stroke="#181719" strokeWidth="2.2" />
        <rect x="110" y="44" width="100" height="54" rx="4" fill="#EBFDF6" stroke="#181719" strokeWidth="1.4" />
        {/* Abstract layout bars on screen */}
        <rect x="118" y="52" width="44" height="22" rx="3" fill="#91F5D3" stroke="#181719" strokeWidth="1.2" />
        <rect x="168" y="52" width="34" height="22" rx="3" fill="#D9CEF5" stroke="#181719" strokeWidth="1.2" />
        <rect x="118" y="80" width="84" height="10" rx="3" fill="#FF98C1" fillOpacity="0.6" stroke="#181719" strokeWidth="1.2" />

        {/* Boom mic arm on left */}
        <path d="M 46 128 L 46 66 L 76 74" stroke="#181719" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="69" y="66" width="16" height="28" rx="8" fill="#FFFFFF" stroke="#181719" strokeWidth="2" />
        <line x1="72" y1="74" x2="82" y2="74" stroke="#181719" strokeWidth="1.4" />
        <line x1="72" y1="80" x2="82" y2="80" stroke="#181719" strokeWidth="1.4" />
        <line x1="72" y1="86" x2="82" y2="86" stroke="#181719" strokeWidth="1.4" />

        {/* Keyboard */}
        <rect x="122" y="120" width="76" height="8" rx="3" fill="#FF98C1" stroke="#181719" strokeWidth="1.5" />

        {/* Potted plant */}
        <polygon points="248,128 274,128 270,104 252,104" fill="#FFFFFF" stroke="#181719" strokeWidth="1.8" />
        <g className="transition-transform duration-500 ease-out [transform-origin:261px_104px] group-hover:rotate-3 motion-reduce:transition-none">
          <path d="M 261 104 C 254 88, 240 88, 242 74 C 256 76, 260 90, 261 104 Z" fill="#91F5D3" stroke="#181719" strokeWidth="1.6" />
          <path d="M 261 104 C 266 84, 282 82, 280 68 C 266 72, 262 86, 261 104 Z" fill="#167A59" fillOpacity="0.65" stroke="#181719" strokeWidth="1.6" />
        </g>
      </svg>
    );
  }

  if (kind === 'editing') {
    return (
      <svg
        viewBox="0 0 320 180"
        fill="none"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect width="320" height="180" fill="#EBFDF6" />
        <circle cx="42" cy="30" r="66" fill="#D9CEF5" fillOpacity="0.45" />

        {/* Editing timeline window */}
        <rect x="28" y="24" width="212" height="128" rx="10" fill="#FFFFFF" stroke="#181719" strokeWidth="2.2" />
        <line x1="28" y1="46" x2="240" y2="46" stroke="#181719" strokeWidth="1.5" />
        <circle cx="42" cy="35" r="3" fill="#FF98C1" stroke="#181719" strokeWidth="1.2" />
        <circle cx="54" cy="35" r="3" fill="#91F5D3" stroke="#181719" strokeWidth="1.2" />
        <circle cx="66" cy="35" r="3" fill="#D9CEF5" stroke="#181719" strokeWidth="1.2" />

        {/* Video preview box */}
        <rect x="44" y="58" width="104" height="44" rx="6" fill="#F1ECFF" stroke="#181719" strokeWidth="1.6" />
        <g className="transition-transform duration-200 ease-out [transform-origin:96px_80px] group-hover:scale-110 motion-reduce:transition-none">
          <circle cx="96" cy="80" r="12" fill="#FFFFFF" stroke="#181719" strokeWidth="1.6" />
          <polygon points="93,74 103,80 93,86" fill="#FF98C1" stroke="#181719" strokeWidth="1.2" strokeLinejoin="round" />
        </g>

        {/* Side audio meter bars */}
        <rect x="160" y="64" width="10" height="38" rx="3" fill="#91F5D3" stroke="#181719" strokeWidth="1.4" />
        <rect x="176" y="58" width="10" height="44" rx="3" fill="#FF98C1" stroke="#181719" strokeWidth="1.4" />
        <rect x="192" y="72" width="10" height="30" rx="3" fill="#D9CEF5" stroke="#181719" strokeWidth="1.4" />
        <rect x="208" y="62" width="10" height="40" rx="3" fill="#91F5D3" stroke="#181719" strokeWidth="1.4" />

        {/* Timeline clips */}
        <rect x="44" y="114" width="52" height="12" rx="3" fill="#D9CEF5" stroke="#181719" strokeWidth="1.4" />
        <rect x="100" y="114" width="70" height="12" rx="3" fill="#91F5D3" stroke="#181719" strokeWidth="1.4" />
        <rect x="174" y="114" width="48" height="12" rx="3" fill="#FF98C1" stroke="#181719" strokeWidth="1.4" />
        <rect x="44" y="130" width="84" height="10" rx="3" fill="#FF98C1" fillOpacity="0.6" stroke="#181719" strokeWidth="1.3" />
        <rect x="132" y="130" width="90" height="10" rx="3" fill="#F1ECFF" stroke="#181719" strokeWidth="1.3" />

        {/* Playhead line scrubs smoothly on hover */}
        <g className="transition-transform duration-500 ease-out group-hover:translate-x-[34px] motion-reduce:transition-none">
          <line x1="128" y1="108" x2="128" y2="146" stroke="#181719" strokeWidth="2" />
          <polygon points="122,108 134,108 128,116" fill="#FF98C1" stroke="#181719" strokeWidth="1.4" />
        </g>

        {/* Compact camera illustration overlapping right edge */}
        <g transform="translate(222 86) rotate(6)">
          <rect x="0" y="10" width="74" height="50" rx="9" fill="#FFFFFF" stroke="#181719" strokeWidth="2" />
          <rect x="14" y="2" width="22" height="10" rx="3" fill="#D9CEF5" stroke="#181719" strokeWidth="1.8" />
          <circle cx="42" cy="35" r="15" fill="#F1ECFF" stroke="#181719" strokeWidth="2" />
          <circle cx="42" cy="35" r="8" fill="#181719" />
          <circle cx="45" cy="32" r="2.2" fill="#FFFFFF" />
          <circle cx="15" cy="23" r="3" fill="#FF98C1" stroke="#181719" strokeWidth="1.2" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 180"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="320" height="180" fill="#FFF3F8" />
      <circle cx="282" cy="146" r="70" fill="#D9CEF5" fillOpacity="0.45" />

      {/* Lavender portfolio folder */}
      <path
        d="M 48 44 C 48 38, 52 34, 58 34 L 116 34 L 130 48 L 262 48 C 268 48, 272 52, 272 58 L 272 142 C 272 148, 268 152, 262 152 L 58 152 C 52 152, 48 148, 48 142 Z"
        fill="#D9CEF5"
        stroke="#181719"
        strokeWidth="2.2"
      />
      {/* Stacked crisp paper sheets inside folder */}
      <rect
        x="68"
        y="30"
        width="140"
        height="108"
        rx="8"
        fill="#FFFFFF"
        stroke="#181719"
        strokeWidth="1.8"
        transform="rotate(-3 138 84)"
      />
      <rect
        x="96"
        y="26"
        width="154"
        height="112"
        rx="8"
        fill="#FFFFFF"
        stroke="#181719"
        strokeWidth="2"
      />
      {/* Portfolio wireframe blocks */}
      <rect x="112" y="42" width="122" height="34" rx="5" fill="#EBFDF6" stroke="#181719" strokeWidth="1.4" />
      <rect x="112" y="84" width="56" height="34" rx="5" fill="#F1ECFF" stroke="#181719" strokeWidth="1.4" />
      <rect x="178" y="84" width="56" height="34" rx="5" fill="#FF98C1" fillOpacity="0.45" stroke="#181719" strokeWidth="1.4" />

      {/* Mint check stamp pops gently on hover */}
      <g className="transition-transform duration-300 ease-out [transform-origin:248px_40px] group-hover:scale-110 group-hover:rotate-6 motion-reduce:transition-none">
        <circle cx="248" cy="40" r="18" fill="#91F5D3" stroke="#181719" strokeWidth="2" />
        <path d="M 240 40 L 246 46 L 257 34" stroke="#181719" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Foreground folder pocket lip */}
      <rect x="48" y="106" width="224" height="46" rx="8" fill="#C9BCF0" stroke="#181719" strokeWidth="2" />
      <rect x="132" y="124" width="56" height="10" rx="5" fill="#FFFFFF" stroke="#181719" strokeWidth="1.6" />
    </svg>
  );
};
