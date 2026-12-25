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

/**
 * Simplified 2×2 proof bento grid — zero dead-end toggles, plain-English
 * labels, calm borders so interactive controls stand out naturally.
 */
export const CapabilitiesBento: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const [horizon, setHorizon] = useState<HorizonKey>('1m');
  const [fanned, setFanned] = useState(false);
  const [activeDot, setActiveDot] = useState(OUTLIER_DOTS[1]);

  const activeHorizon = HORIZONS[horizon];

  return (
    <section
      id="signals"
      className="scroll-mt-[76px] overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
      aria-labelledby="bento-heading"
    >
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2
            id="bento-heading"
            className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
          >
            <TextMaskReveal>Built to keep you honest about what’s worth filming.</TextMaskReveal>
          </h2>
          <Reveal x={-12} y={10} delay={0.08}>
            <p className="mt-3 text-base leading-relaxed text-[#625D68]">
              Four simple checks behind every recommendation — try switching the horizon or hovering
              a channel dot.
            </p>
          </Reveal>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-6">
          {/* Card 1: Forecast Band Explorer */}
          <ScrollSettleCard
            fromX={isDesktop ? -24 : 0}
            fromY={36}
            fromScale={0.93}
            fromOpacity={0.45}
            offset={['start 100%', 'start 58%']}
            className="md:col-span-4"
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border border-[#E5E0E8] bg-white p-6 shadow-[0_2px_10px_rgba(23,23,23,0.03)]">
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
                    <AnimatedNumber
                      value={parseFloat(activeHorizon.score)}
                      decimals={1}
                      duration={320}
                    />{' '}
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
                    aria-label={`Sample ${activeHorizon.label} estimate showing a widening uncertainty band`}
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
                      transition={{ duration: 0.26 }}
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
                          transition={{ duration: 0.36, ease: EASE_PAPER }}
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
                      transition={{ delay: 0.18, ...SPRING_PILL }}
                      style={{
                        transformOrigin: `${activeHorizon.endX}px ${activeHorizon.endY}px`,
                      }}
                    />
                  </svg>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-lg font-bold tracking-tight text-[#171717]">
                  90-day estimates with a clear range
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#625D68]">
                  Look further ahead and the pink band widens naturally — estimates never pretend
                  to be promises.
                </p>
              </div>
            </article>
          </ScrollSettleCard>

          {/* Card 2: Interactive Small-Channel Breakouts */}
          <ScrollSettleCard
            fromX={isDesktop ? 24 : 0}
            fromY={44}
            fromScale={0.93}
            fromOpacity={0.45}
            offset={['start 100%', 'start 58%']}
            className="md:col-span-2"
          >
            <article className="flex h-full flex-col justify-between rounded-2xl border border-[#E5E0E8] bg-white p-6 shadow-[0_2px_10px_rgba(23,23,23,0.03)]">
              <div className="rounded-xl border border-[#EFEAF3] bg-[#FBFAF8] p-3">
                <svg
                  viewBox="0 0 280 124"
                  className="h-auto w-full"
                  role="img"
                  aria-label="Interactive chart comparing small-channel breakouts against larger channels"
                >
                  <rect x="28" y="14" width="116" height="66" rx="6" fill="#91F5D3" fillOpacity="0.22" />
                  <line
                    x1="28"
                    y1="80"
                    x2="268"
                    y2="80"
                    stroke="#7C5CD6"
                    strokeDasharray="4 4"
                    strokeOpacity="0.65"
                  />
                  <text x="266" y="94" textAnchor="end" fill="#4A2E8F" fontSize="9" fontWeight="700">
                    1× average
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
                        transition={{ delay: 0.05 + idx * 0.03, ...SPRING_PILL }}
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
                  Small-channel breakouts first
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#625D68]">
                  Views are compared against channel size so growing creators aren’t drowned out by
                  giants.
                </p>
              </div>
            </article>
          </ScrollSettleCard>

          {/* Card 3: Grouped Duplicate Uploads */}
          <ScrollSettleCard
            fromX={isDesktop ? -20 : 0}
            fromY={36}
            fromScale={0.93}
            fromOpacity={0.45}
            offset={['start 100%', 'start 60%']}
            className="md:col-span-3"
          >
            <article className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#E5E0E8] bg-white p-6 shadow-[0_2px_10px_rgba(23,23,23,0.03)] sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => setFanned((f) => !f)}
                onMouseEnter={() => setFanned(true)}
                onMouseLeave={() => setFanned(false)}
                aria-label="Toggle fanned view of clustered video thumbnails"
                className="relative flex h-[132px] w-full shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#EFEAF3] bg-[#FBFAF8] p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] sm:w-[220px]"
              >
                {([
                  {
                    kind: 'editing' as EditorialThumbKind,
                    base: { x: -20, y: 8, rotate: -9 },
                    open: { x: -50, y: 8, rotate: -13 },
                  },
                  {
                    kind: 'desk' as EditorialThumbKind,
                    base: { x: 20, y: 8, rotate: 8 },
                    open: { x: 50, y: 8, rotate: 13 },
                  },
                  {
                    kind: 'budgeting' as EditorialThumbKind,
                    base: { x: 0, y: -4, rotate: -1 },
                    open: { x: 0, y: -8, rotate: 0 },
                  },
                ]).map((card, i) => (
                  <motion.div
                    key={card.kind}
                    animate={prefersReducedMotion ? undefined : fanned ? card.open : card.base}
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                    style={{ zIndex: i + 1 }}
                    className="absolute aspect-video w-[108px] overflow-hidden rounded-lg border-[1.5px] border-[#181719] bg-white shadow-sm"
                  >
                    <EditorialThumbnail kind={card.kind} className="h-full w-full" />
                  </motion.div>
                ))}
                <span className="absolute bottom-2 rounded-full border border-[#E5E0E8] bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#4A2E8F]">
                  {fanned ? '3 uploads → 1 topic' : 'Hover to fan'}
                </span>
              </button>

              <div>
                <h3 className="text-lg font-bold tracking-tight text-[#171717]">
                  Duplicate topics grouped cleanly
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#625D68]">
                  Similar uploads fold into one clear idea instead of flooding your list with repeat
                  keywords.
                </p>
              </div>
            </article>
          </ScrollSettleCard>

          {/* Card 4: Calm Read-Only Privacy Guarantee */}
          <ScrollSettleCard
            fromX={isDesktop ? 20 : 0}
            fromY={44}
            fromScale={0.93}
            fromOpacity={0.45}
            offset={['start 100%', 'start 60%']}
            className="md:col-span-3"
          >
            <article className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#CBEEDF] bg-[#EBFDF6] p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CBEEDF] bg-white text-[#167A59]">
                  <ShieldCheck size={19} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="flex items-center gap-1.5 text-lg font-bold tracking-tight text-[#171717]">
                    <Lock size={15} className="text-[#167A59]" aria-hidden="true" />
                    Read-only &amp; yours
                  </h3>
                  <p className="text-xs font-medium text-[#17453A]">
                    Disconnect anytime in one click.
                  </p>
                </div>
              </div>
              <ul className="grid grid-cols-1 gap-2 text-xs font-medium text-[#17453A] sm:grid-cols-2">
                {[
                  'Starts with public signals only',
                  'Never posts or edits your channel',
                  'Docs & Notion write only when asked',
                  'Every permission shown up front',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Check
                      size={14}
                      className="mt-0.5 shrink-0 text-[#167A59]"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </article>
          </ScrollSettleCard>
        </div>
      </div>
    </section>
  );
};
