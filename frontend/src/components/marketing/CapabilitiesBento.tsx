import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Lock, ShieldCheck } from 'lucide-react';
import { EditorialThumbnail, type EditorialThumbKind } from './EditorialThumbnails';
import {
  AnimatedNumber,
  Reveal,
  ScrollSettleCard,
  TextMaskReveal,
} from './motionPrimitives';
import { useIsDesktop } from './useIsDesktop';
import { EASE_PAPER, REVEAL_VIEWPORT, SPRING_PILL } from './motionTokens';
import { cn } from '../../lib/utils';

type HorizonKey = '1w' | '1m' | '3m';

const HORIZONS: Record<
  HorizonKey,
  {
    label: string;
    score: string;
    range: string;
    forecastPath: string;
    bandPath: string;
    endX: number;
    endY: number;
  }
> = {
  '1w': {
    label: '1 week',
    score: '72.4',
    range: '67 – 78',
    forecastPath: 'M 218 68 C 254 62, 290 56, 336 48',
    bandPath: 'M 218 68 C 254 54, 290 44, 336 32 L 336 64 C 290 68, 254 70, 218 68 Z',
    endX: 336,
    endY: 48,
  },
  '1m': {
    label: '1 month',
    score: '78.2',
    range: '68 – 88',
    forecastPath: 'M 218 68 C 260 58, 304 46, 368 34',
    bandPath: 'M 218 68 C 260 46, 304 28, 368 14 L 368 56 C 304 64, 260 70, 218 68 Z',
    endX: 368,
    endY: 34,
  },
  '3m': {
    label: '3 months',
    score: '74.8',
    range: '58 – 92',
    forecastPath: 'M 218 68 C 268 54, 316 38, 384 44',
    bandPath: 'M 218 68 C 268 38, 316 14, 384 12 L 384 78 C 316 68, 268 74, 218 68 Z',
    endX: 384,
    endY: 44,
  },
};

const OUTLIER_DOTS = [
  { id: 'd1', x: 48, y: 62, breakout: true, label: '11K subs → 42K views · 3.8×' },
  { id: 'd2', x: 74, y: 46, breakout: true, label: '14K subs → 51K views · 3.6×' },
  { id: 'd3', x: 96, y: 32, breakout: true, label: '9K subs → 38K views · 4.2×' },
  { id: 'd4', x: 120, y: 50, breakout: true, label: '22K subs → 64K views · 2.9×' },
  { id: 'd5', x: 132, y: 66, breakout: true, label: '26K subs → 57K views · 2.2×' },
  { id: 'd6', x: 64, y: 100, breakout: false, label: '13K subs → 8K views · 0.6×' },
  { id: 'd7', x: 110, y: 94, breakout: false, label: '19K subs → 15K views · 0.8×' },
  { id: 'd8', x: 170, y: 92, breakout: false, label: '88K subs → 72K views · 0.8×' },
  { id: 'd9', x: 206, y: 98, breakout: false, label: '210K subs → 145K views · 0.7×' },
  { id: 'd10', x: 244, y: 70, breakout: false, label: '640K subs → 890K views · 1.4×' },
];

const PREF_SWITCHES = [
  { id: 'retention', label: 'Measured retention' },
  { id: 'memory', label: 'Creator memory' },
  { id: 'saved', label: 'Saved trends' },
  { id: 'radar', label: 'Live niche radar' },
] as const;

/**
 * Lively tactile bento grid built with real photography stacks, interactive
 * outlier dots, widening trajectory bounds, and zero robotic box diagrams.
 */
export const CapabilitiesBento: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const [horizon, setHorizon] = useState<HorizonKey>('1m');
  const [fanned, setFanned] = useState(false);
  const [activeDot, setActiveDot] = useState(OUTLIER_DOTS[1]);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    retention: true,
    memory: true,
    saved: true,
    radar: false,
  });

  const activeHorizon = HORIZONS[horizon];
  const activeCount = Object.values(prefs).filter(Boolean).length;

  return (
    <section id="signals" className="scroll-mt-[76px] overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24" aria-labelledby="bento-heading">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2
            id="bento-heading"
            className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
          >
            <TextMaskReveal>
              Built to keep you honest about what’s worth filming.
            </TextMaskReveal>
          </h2>
          <Reveal x={-16} y={14} delay={0.14}>
            <p className="mt-4 text-base leading-relaxed text-[#625D68]">
              Under the chat sits an 85-feature LightGBM engine and normalized YouTube signals — try
              each card.
            </p>
          </Reveal>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-6">
          {/* Tile 1: Forecast Band Explorer */}
          <ScrollSettleCard
            fromX={isDesktop ? -52 : 0}
            fromY={76}
            fromScale={0.8}
            fromOpacity={0.14}
            offset={['start 100%', 'start 46%']}
            className="md:col-span-4"
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[#181719] bg-white p-6 shadow-[5px_5px_0_#F1ECFF]">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-full border border-[#E5E0E8] bg-[#FBFAF8] p-1 text-xs font-bold">
                    {(['1w', '1m', '3m'] as const).map((key) => {
                      const active = horizon === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setHorizon(key)}
                          className={cn(
                            'relative cursor-pointer rounded-full px-3 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                            active
                              ? prefersReducedMotion
                                ? 'bg-[#181719] text-white'
                                : 'text-white'
                              : 'text-[#625D68] hover:text-[#171717]'
                          )}
                        >
                          {active && !prefersReducedMotion && (
                            <motion.span
                              layoutId="bento-horizon-pill"
                              transition={SPRING_PILL}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-full bg-[#181719]"
                            />
                          )}
                          <span className="relative z-10">{HORIZONS[key].label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="font-mono text-xs font-bold text-[#171717]">
                    <AnimatedNumber value={parseFloat(activeHorizon.score)} decimals={1} duration={360} />{' '}
                    <span className="font-normal text-[#625D68]">
                      (range {activeHorizon.range})
                    </span>
                  </span>
                </div>

              <div className="mt-4 rounded-xl border border-[#EFEAF3] bg-[#FBFAF8] p-3.5">
                <svg
                  viewBox="0 0 400 132"
                  className="h-auto w-full"
                  role="img"
                  aria-label={`Sample ${activeHorizon.label} trajectory showing widening range`}
                >
                  {[24, 56, 88, 116].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      x2="400"
                      y1={y}
                      y2={y}
                      stroke="#EAE4F0"
                      strokeDasharray={y === 116 ? undefined : '4 4'}
                    />
                  ))}
                  <path
                    d="M 10 104 C 52 96, 86 88, 124 84 C 158 80, 188 76, 218 68 L 218 116 L 10 116 Z"
                    fill="#F1ECFF"
                  />
                  <path
                    d="M 10 104 C 52 96, 86 88, 124 84 C 158 80, 188 76, 218 68"
                    fill="none"
                    stroke="#7C5CD6"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1="218"
                    y1="10"
                    x2="218"
                    y2="116"
                    stroke="#181719"
                    strokeOpacity="0.3"
                    strokeDasharray="3 3"
                  />
                  <motion.path
                    key={`band-${horizon}`}
                    d={activeHorizon.bandPath}
                    fill="#FFE4EE"
                    initial={prefersReducedMotion ? false : { opacity: 0.25 }}
                    animate={{ opacity: 0.95 }}
                    transition={{ duration: 0.28 }}
                  />
                  <defs>
                    <clipPath id="bento-forecast-clip">
                      <motion.rect
                        key={`clip-${horizon}`}
                        x="214"
                        y="0"
                        height="132"
                        initial={prefersReducedMotion ? false : { width: 32 }}
                        animate={{ width: 186 }}
                        transition={{ duration: 0.38, ease: EASE_PAPER }}
                      />
                    </clipPath>
                  </defs>
                  <path
                    d={activeHorizon.forecastPath}
                    fill="none"
                    stroke="#E0548A"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                    clipPath="url(#bento-forecast-clip)"
                  />
                  <circle cx="218" cy="68" r="3.5" fill="#7C5CD6" />
                  <motion.circle
                    key={`dot-${horizon}`}
                    cx={activeHorizon.endX}
                    cy={activeHorizon.endY}
                    r="3.5"
                    fill="#E0548A"
                    initial={prefersReducedMotion ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, ...SPRING_PILL }}
                    style={{ transformOrigin: `${activeHorizon.endX}px ${activeHorizon.endY}px` }}
                  />
                </svg>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="text-lg font-bold tracking-tight text-[#171717]">
                90-day curves with an honest uncertainty band
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[#625D68]">
                Push further into the future and the pink band widens naturally — an estimate never
                masquerades as a promise.
              </p>
            </div>
            </article>
          </ScrollSettleCard>

          {/* Tile 2: Real Stacked Thumbnail Clustering Deck (No robotic A/B/C boxes!) */}
          <ScrollSettleCard
            fromX={isDesktop ? 52 : 0}
            fromY={98}
            fromRotate={isDesktop ? 4 : 1.5}
            fromScale={0.78}
            fromOpacity={0.14}
            offset={['start 100%', 'start 46%']}
            className="md:col-span-2"
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[#181719] bg-white p-6 shadow-[5px_5px_0_#FF98C1]">
            <button
              type="button"
              onClick={() => setFanned((f) => !f)}
              onMouseEnter={() => setFanned(true)}
              onMouseLeave={() => setFanned(false)}
              aria-label="Toggle fanned view of clustered video thumbnails"
              className="relative flex h-[156px] w-full cursor-pointer items-center justify-center rounded-xl border border-[#EFEAF3] bg-[#FBFAF8] p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
            >
              {([
                {
                  kind: 'editing' as EditorialThumbKind,
                  base: { x: -24, y: 10, rotate: -10 },
                  open: { x: -64, y: 12, rotate: -14 },
                },
                {
                  kind: 'desk' as EditorialThumbKind,
                  base: { x: 24, y: 10, rotate: 9 },
                  open: { x: 64, y: 12, rotate: 14 },
                },
                {
                  kind: 'budgeting' as EditorialThumbKind,
                  base: { x: 0, y: -4, rotate: -1 },
                  open: { x: 0, y: -10, rotate: 0 },
                },
              ]).map((card, i) => (
                <motion.div
                  key={card.kind}
                  animate={prefersReducedMotion ? undefined : fanned ? card.open : card.base}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  style={{ zIndex: i + 1 }}
                  className="absolute aspect-video w-[124px] overflow-hidden rounded-lg border-[1.5px] border-[#181719] bg-white shadow-sm"
                >
                  <EditorialThumbnail kind={card.kind} className="h-full w-full" />
                </motion.div>
              ))}
              <span className="absolute bottom-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#4A2E8F] shadow-2xs border border-[#E5E0E8]">
                {fanned ? '3 related uploads → 1 topic' : 'Hover or tap to fan'}
              </span>
            </button>

            <div className="mt-5">
              <h3 className="text-lg font-bold tracking-tight text-[#171717]">
                Duplicate videos grouped cleanly
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[#625D68]">
                Related uploads cluster into one clear topic instead of burying you in repetitive
                keyword variations.
              </p>
            </div>
            </article>
          </ScrollSettleCard>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-6">
          {/* Tile 3: Interactive 2σ Outlier Scatter Plot */}
          <ScrollSettleCard
            fromX={isDesktop ? -44 : 0}
            fromY={78}
            fromRotate={isDesktop ? -3.5 : -1}
            fromScale={0.8}
            fromOpacity={0.14}
            offset={['start 100%', 'start 48%']}
            className="md:col-span-2"
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[#181719] bg-white p-6 shadow-[5px_5px_0_#91F5D3]">
              <div className="rounded-xl border border-[#EFEAF3] bg-[#FBFAF8] p-3">
                <svg
                  viewBox="0 0 280 124"
                  className="h-auto w-full"
                  role="img"
                  aria-label="Interactive scatter plot of small-channel breakouts compared to large channels"
                >
                  <rect x="28" y="14" width="116" height="66" rx="6" fill="#91F5D3" fillOpacity="0.22" />
                  <line x1="28" y1="80" x2="268" y2="80" stroke="#7C5CD6" strokeDasharray="4 4" strokeOpacity="0.65" />
                  <text x="266" y="94" textAnchor="end" fill="#4A2E8F" fontSize="9" fontWeight="700">
                    1× baseline
                  </text>
                  <line x1="28" y1="12" x2="28" y2="108" stroke="#D5CEDE" />
                  <line x1="28" y1="108" x2="268" y2="108" stroke="#D5CEDE" />

                  <motion.circle
                    r="10"
                    fillOpacity="0.65"
                    initial={false}
                    animate={{
                      cx: activeDot.x,
                      cy: activeDot.y,
                      fill: activeDot.breakout ? '#91F5D3' : '#E5E0E8',
                    }}
                    transition={prefersReducedMotion ? { duration: 0 } : SPRING_PILL}
                  />

                  {OUTLIER_DOTS.map((pt, idx) => {
                    const selected = activeDot.id === pt.id;
                    return (
                      <motion.g
                        key={pt.id}
                        role="button"
                        tabIndex={0}
                        aria-label={pt.label}
                        initial={prefersReducedMotion ? false : { scale: 0, opacity: 0 }}
                        whileInView={{ scale: 1, opacity: 1 }}
                        viewport={REVEAL_VIEWPORT}
                        transition={{ delay: 0.08 + idx * 0.045, ...SPRING_PILL }}
                        style={{ transformOrigin: `${pt.x}px ${pt.y}px` }}
                        onMouseEnter={() => setActiveDot(pt)}
                        onFocus={() => setActiveDot(pt)}
                        onClick={() => setActiveDot(pt)}
                        className="cursor-pointer outline-none"
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={selected ? 5.2 : 4.2}
                          fill={pt.breakout ? '#167A59' : '#9B94A5'}
                          stroke="#FFFFFF"
                          strokeWidth="1.2"
                        />
                      </motion.g>
                    );
                  })}
                  <text x="30" y="120" fill="#6B6573" fontSize="9.5">Smaller</text>
                  <text x="266" y="120" textAnchor="end" fill="#6B6573" fontSize="9.5">Larger</text>
                </svg>
                <div className="mt-1.5 min-h-[26px] overflow-hidden rounded-md border border-[#EFEAF3] bg-white px-2 py-1 text-center font-mono text-[10px] font-bold text-[#171717]">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={activeDot.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: EASE_PAPER }}
                      className="inline-block"
                    >
                      {activeDot.label}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-lg font-bold tracking-tight text-[#171717]">
                  Small-channel breakouts surface first
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#625D68]">
                  Hover any dot. Views are normalized against subscribers so growing channels aren’t
                  drowned out by giants.
                </p>
              </div>
            </article>
          </ScrollSettleCard>

          {/* Tile 4: Tactile Context Toggles */}
          <ScrollSettleCard
            fromY={108}
            fromScale={0.76}
            fromOpacity={0.14}
            offset={['start 100%', 'start 48%']}
            className="md:col-span-2"
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[#181719] bg-white p-6 shadow-[5px_5px_0_#D9CEF5]">
              <div>
                <div className="mb-3 flex items-center justify-between text-xs font-bold">
                  <span className="text-[#171717]">Context layers</span>
                  <span className="font-mono text-[#4A2E8F]">
                    <AnimatedNumber value={activeCount} duration={220} />/4 on
                  </span>
                </div>
                <div className="space-y-2">
                  {PREF_SWITCHES.map((item) => {
                    const checked = prefs[item.id];
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                        onClick={() => setPrefs((p) => ({ ...p, [item.id]: !p[item.id] }))}
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-left text-xs font-semibold text-[#171717] transition-colors hover:border-[#181719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
                      >
                        <span>{item.label}</span>
                        <span
                          className={cn(
                            'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-[#181719]/25 transition-colors duration-200',
                            checked ? 'bg-[#91F5D3]' : 'bg-[#E5E0E8]'
                          )}
                        >
                          <motion.span
                            initial={false}
                            animate={{ x: checked ? 18 : 2 }}
                            transition={prefersReducedMotion ? { duration: 0 } : SPRING_PILL}
                            className="inline-block h-3.5 w-3.5 rounded-full border border-[#181719]/40 bg-white"
                          />
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-lg font-bold tracking-tight text-[#171717]">
                  Tuned to your channel
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#625D68]">
                  Every answer reflects your niche, retention, memory and saved trends rather than a
                  generic playbook.
                </p>
              </div>
            </article>
          </ScrollSettleCard>

          {/* Tile 5: Calm Privacy Card */}
          <ScrollSettleCard
            fromX={isDesktop ? 44 : 0}
            fromY={78}
            fromRotate={isDesktop ? 3.5 : 1}
            fromScale={0.8}
            fromOpacity={0.14}
            offset={['start 100%', 'start 48%']}
            className="md:col-span-2"
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[#181719] bg-[#EBFDF6] p-6 shadow-[5px_5px_0_#181719]/10">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[#181719] bg-white text-[#167A59]">
                    <ShieldCheck size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#171717]">YouTube OAuth · read-only</p>
                    <p className="text-[11px] text-[#17453A]">Disconnect anytime</p>
                  </div>
                </div>
                <ul className="mt-4 space-y-2.5 text-xs font-medium text-[#17453A]">
                  {[
                    'Starts with public signals only',
                    'Docs, Notion & Calendar write only when you ask',
                    'Never posts or edits your channel',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check size={14} className="mt-0.5 shrink-0 text-[#167A59]" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5">
                <h3 className="flex items-center gap-1.5 text-lg font-bold tracking-tight text-[#171717]">
                  <Lock size={15} className="text-[#167A59]" aria-hidden="true" />
                  Your channel stays yours
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#17453A]/90">
                  Every permission is shown plainly before you connect.
                </p>
              </div>
            </article>
          </ScrollSettleCard>
        </div>
      </div>
    </section>
  );
};
