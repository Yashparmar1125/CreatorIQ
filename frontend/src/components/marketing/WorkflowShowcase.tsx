import React, { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { Check, ChevronDown, FileText } from 'lucide-react';
import { EditorialThumbnail } from './EditorialThumbnails';
import {
  Reveal,
  ScrollHighlightText,
  ScrollSettleCard,
  TextMaskReveal,
} from './motionPrimitives';
import { EASE_PAPER, SPRING_PILL } from './motionTokens';
import { cn } from '../../lib/utils';

const CONTEXT_CARDS = [
  {
    title: 'Channel identity',
    detail: 'Niche, video format, tone and country — set once in onboarding.',
    bg: '#FFFFFF',
    accent: '#D9CEF5',
  },
  {
    title: 'Measured retention',
    detail: 'Average view percentage pulled from YouTube Analytics when linked.',
    bg: '#EBFDF6',
    accent: '#91F5D3',
  },
  {
    title: 'Creator memory',
    detail: 'Preferences you share in chat stay remembered across sessions.',
    bg: '#FFF5F9',
    accent: '#FF98C1',
  },
  {
    title: 'Recent breakouts',
    detail: 'Your past uploads that beat your own average — great follow-ups.',
    bg: '#F6F3FF',
    accent: '#C9BCF0',
  },
  {
    title: 'Rising topics',
    detail: 'Fresh niche demand and crowding signals updated for your category.',
    bg: '#FFFFFF',
    accent: '#91F5D3',
  },
  {
    title: 'Saved ideas & tools',
    detail: 'Bookmarked topics plus any Docs, Notion or Calendar link you enable.',
    bg: '#F6F3FF',
    accent: '#FF98C1',
  },
];

const RECEIPTS = [
  { tool: 'Trends radar', summary: 'Scanned 19 grouped finance topics' },
  { tool: 'Breakout check', summary: 'Found 4 small channels above average' },
  { tool: '90-day estimate', summary: 'Built demand curve with uncertainty range' },
  { tool: 'Web angle check', summary: 'Reviewed competing videos published this week' },
];

const CHAPTERS = [
  {
    index: '01',
    label: 'Context',
    title: 'No more re-explaining your channel.',
    body: 'Six context layers sit quietly behind every question. Click any card to inspect what CreatorIQ remembers.',
  },
  {
    index: '02',
    label: 'Proof',
    title: 'Every pick shows its receipts.',
    body: 'No black-box score. Open the drawer to check which tools ran and which smaller channels backed the recommendation.',
  },
  {
    index: '03',
    label: 'Script',
    title: 'Leave with a brief you can film.',
    body: 'Turn the winning angle into a hook, timestamped outline, and scheduled filming slot in one click.',
  },
] as const;

const PIN_SPRING = {
  stiffness: 150,
  damping: 26,
  mass: 0.4,
};

function ContextDeckPanel({
  activeCard,
  setActiveCard,
  prefersReducedMotion,
}: {
  activeCard: number;
  setActiveCard: (idx: number) => void;
  prefersReducedMotion: boolean | null;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {CONTEXT_CARDS.map((card, idx) => {
        const selected = idx === activeCard;
        return (
          <motion.button
            key={card.title}
            type="button"
            aria-pressed={selected}
            onClick={() => setActiveCard(idx)}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.16 }}
            style={{
              backgroundColor: selected ? card.bg : '#FFFFFF',
              boxShadow: selected ? `4px 4px 0 ${card.accent}` : undefined,
            }}
            className={cn(
              'h-full w-full cursor-pointer rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
              selected
                ? 'border-[1.5px] border-[#181719]'
                : 'border-[#E5E0E8] hover:border-[#C9BCF0]'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#171717]">{card.title}</span>
              <span className="font-mono text-[11px] font-bold text-[#6B6573]">0{idx + 1}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#575161]">{card.detail}</p>
          </motion.button>
        );
      })}
    </div>
  );
}

function ReceiptsPanel({
  receiptsOpen,
  setReceiptsOpen,
  prefersReducedMotion,
}: {
  receiptsOpen: boolean;
  setReceiptsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  prefersReducedMotion: boolean | null;
}) {
  return (
    <div className="rounded-2xl border-[1.5px] border-[#181719] bg-white p-5 shadow-[6px_6px_0_#91F5D3] sm:p-6">
      <button
        type="button"
        aria-expanded={receiptsOpen}
        onClick={() => setReceiptsOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#FBFAF8] px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#171717] sm:text-sm">
          <Check size={15} className="text-[#167A59]" aria-hidden="true" />
          Used 4 checks side by side
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={cn(
            'text-[#625D68] transition-transform duration-200 motion-reduce:transition-none',
            receiptsOpen && 'rotate-180'
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {receiptsOpen && (
          <motion.ul
            key="receipts-list"
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: EASE_PAPER }}
            className="mt-3 divide-y divide-[#EFEAF3] overflow-hidden"
          >
            {RECEIPTS.map((r) => (
              <li key={r.tool} className="flex items-start justify-between gap-4 py-2.5 text-xs">
                <span className="inline-flex items-center gap-2 font-bold text-[#171717]">
                  <Check size={13} className="shrink-0 text-[#167A59]" aria-hidden="true" />
                  {r.tool}
                </span>
                <span className="text-right text-[#625D68]">{r.summary}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#EFEAF3] pt-4">
        <div className="group overflow-hidden rounded-xl border border-[#E5E0E8]">
          <div className="aspect-video w-full">
            <EditorialThumbnail kind="desk" className="h-full w-full" />
          </div>
          <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
            1.9× average · Dev Patel
          </p>
        </div>
        <div className="group overflow-hidden rounded-xl border border-[#E5E0E8]">
          <div className="aspect-video w-full">
            <EditorialThumbnail kind="career" className="h-full w-full" />
          </div>
          <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
            1.6× average · Priya Nair
          </p>
        </div>
      </div>
    </div>
  );
}

function PinnedScriptQuote({ highlightPct }: { highlightPct: MotionValue<number> }) {
  const bgSize = useMotionTemplate`${highlightPct}% 100%`;

  return (
    <motion.span
      style={{
        backgroundImage: 'linear-gradient(transparent 0%, rgba(255, 152, 193, 0.52) 0%)',
        backgroundRepeat: 'no-repeat',
        backgroundSize: bgSize,
      }}
      className="px-1 py-0.5 box-decoration-clone"
    >
      “Every budget desk video skips the one hinge that wobbles first. Here’s what held up after
      six months of daily filming.”
    </motion.span>
  );
}

function ScriptPanel({ highlightPct }: { highlightPct?: MotionValue<number> }) {
  return (
    <div className="rounded-2xl border-[1.5px] border-[#181719] bg-white p-5 shadow-[6px_6px_0_#FF98C1] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAF3] pb-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#171717]">
          <FileText size={16} className="text-[#4A2E8F]" aria-hidden="true" />
          Script brief: $280 small-space desk setup
        </div>
        <span className="font-mono text-[11px] font-semibold text-[#625D68]">9 min</span>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-[#171717]">
        {highlightPct ? (
          <PinnedScriptQuote highlightPct={highlightPct} />
        ) : (
          <ScrollHighlightText color="rgba(255, 152, 193, 0.52)">
            “Every budget desk video skips the one hinge that wobbles first. Here’s what held up
            after six months of daily filming.”
          </ScrollHighlightText>
        )}
      </p>

      <ul className="mt-4 space-y-2 text-xs text-[#3F3A45]">
        {[
          ['0:00', 'Lead with the wobble test instead of a slow B-roll pan'],
          ['1:30', 'Total cost breakdown vs. one-year upgrade regrets'],
          ['4:45', 'Cable tray trick under $18 for tiny corners'],
          ['7:50', 'Parts list link & prompt for next follow-up video'],
        ].map(([time, beat]) => (
          <li key={time} className="flex items-center gap-3">
            <span className="w-10 shrink-0 rounded bg-[#F1ECFF] py-0.5 text-center font-mono text-[11px] font-bold text-[#4A2E8F]">
              {time}
            </span>
            <span>{beat}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Calm scroll-pinned 3-chapter showcase on desktop (`lg:`).
 * One idea per step — zero duplicate chip rows or overlapping diagrams.
 */
function PinnedStoryDesktop({
  activeCard,
  setActiveCard,
  receiptsOpen,
  setReceiptsOpen,
  prefersReducedMotion,
}: {
  activeCard: number;
  setActiveCard: (idx: number) => void;
  receiptsOpen: boolean;
  setReceiptsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  prefersReducedMotion: boolean | null;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });
  const smooth = useSpring(scrollYProgress, PIN_SPRING);

  const [chapterIdx, setChapterIdx] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const next = latest < 0.34 ? 0 : latest < 0.68 ? 1 : 2;
    setChapterIdx((prev) => (prev === next ? prev : next));
  });

  const jumpToChapter = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const trackTop = window.scrollY + rect.top;
    const scrollable = el.offsetHeight - window.innerHeight;
    const targetPct = idx === 0 ? 0.04 : idx === 1 ? 0.5 : 0.94;
    window.scrollTo({
      top: trackTop + Math.max(0, scrollable) * targetPct,
      behavior: 'smooth',
    });
  };

  const p1Opacity = useTransform(smooth, [0, 0.27, 0.36], [1, 1, 0]);
  const p1Scale = useTransform(smooth, [0, 0.27, 0.36], [1, 1, 0.94]);
  const p1Y = useTransform(smooth, [0, 0.27, 0.36], [0, 0, -28]);

  const p2Opacity = useTransform(smooth, [0.27, 0.36, 0.62, 0.71], [0, 1, 1, 0]);
  const p2Scale = useTransform(smooth, [0.27, 0.36, 0.62, 0.71], [0.94, 1, 1, 0.94]);
  const p2Y = useTransform(smooth, [0.27, 0.36, 0.62, 0.71], [32, 0, 0, -28]);

  const p3Opacity = useTransform(smooth, [0.62, 0.71, 1], [0, 1, 1]);
  const p3Scale = useTransform(smooth, [0.62, 0.71, 1], [0.94, 1, 1]);
  const p3Y = useTransform(smooth, [0.62, 0.71, 1], [32, 0, 0]);

  const highlightPct = useTransform(smooth, [0.73, 0.94], [0, 100]);
  const progressBar = useTransform(smooth, [0, 1], [0.08, 1]);

  const current = CHAPTERS[chapterIdx];

  return (
    <div ref={trackRef} className="relative mt-10 hidden h-[210vh] lg:block">
      <div className="sticky top-[80px] flex h-[calc(100vh-100px)] max-h-[680px] min-h-[480px] items-center">
        <div className="grid w-full grid-cols-12 items-center gap-12">
          {/* Left: Vertical scrubbed progress + single clean chapter block */}
          <div className="col-span-5 flex gap-6">
            <div className="relative w-[3px] shrink-0 self-stretch overflow-hidden rounded-full bg-[#DDD2F2]">
              <motion.div
                style={{ scaleY: progressBar, transformOrigin: 'top center' }}
                className="h-full w-full bg-gradient-to-b from-[#7C5CD6] via-[#FF98C1] to-[#16A37A] will-change-transform"
              />
            </div>

            <div className="flex-1">
              <div className="mb-6 flex flex-wrap gap-2">
                {CHAPTERS.map((ch, idx) => {
                  const active = idx === chapterIdx;
                  return (
                    <button
                      key={ch.index}
                      type="button"
                      onClick={() => jumpToChapter(idx)}
                      className={cn(
                        'relative cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                        active
                          ? 'border-transparent text-[#171717]'
                          : 'border-[#CFC4E6] bg-white/60 text-[#575161] hover:bg-white'
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="wf-pinned-chapter-pill"
                          transition={SPRING_PILL}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full border-[1.5px] border-[#181719] bg-white"
                        />
                      )}
                      <span className="relative z-10 font-mono">{ch.index}</span>{' '}
                      <span className="relative z-10">{ch.label}</span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={current.index}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24, ease: EASE_PAPER }}
                >
                  <span className="font-mono text-xs font-bold text-[#4A2E8F]">
                    Step {current.index} of 03
                  </span>
                  <h3 className="mt-2 text-balance text-3xl font-bold leading-[1.15] tracking-tight text-[#171717]">
                    {current.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#575161]">{current.body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Right: Clean zoomed panel stage */}
          <div className="relative col-span-7 h-[400px]">
            <motion.div
              style={{ opacity: p1Opacity, scale: p1Scale, y: p1Y }}
              className={cn(
                'absolute inset-0 flex items-center will-change-transform',
                chapterIdx !== 0 && 'pointer-events-none'
              )}
            >
              <div className="w-full">
                <ContextDeckPanel
                  activeCard={activeCard}
                  setActiveCard={setActiveCard}
                  prefersReducedMotion={prefersReducedMotion}
                />
              </div>
            </motion.div>

            <motion.div
              style={{ opacity: p2Opacity, scale: p2Scale, y: p2Y }}
              className={cn(
                'absolute inset-0 flex items-center will-change-transform',
                chapterIdx !== 1 && 'pointer-events-none'
              )}
            >
              <div className="w-full">
                <ReceiptsPanel
                  receiptsOpen={receiptsOpen}
                  setReceiptsOpen={setReceiptsOpen}
                  prefersReducedMotion={prefersReducedMotion}
                />
              </div>
            </motion.div>

            <motion.div
              style={{ opacity: p3Opacity, scale: p3Scale, y: p3Y }}
              className={cn(
                'absolute inset-0 flex items-center will-change-transform',
                chapterIdx !== 2 && 'pointer-events-none'
              )}
            >
              <div className="w-full">
                <ScriptPanel highlightPct={highlightPct} />
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Simplified 3-step story: one focused idea per scroll chapter on desktop,
 * clean stacked cards on mobile/tablet and reduced motion.
 */
export const WorkflowShowcase: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [activeCard, setActiveCard] = useState(0);
  const [receiptsOpen, setReceiptsOpen] = useState(true);

  return (
    <section
      id="workflow"
      className="scroll-mt-[76px] overflow-x-clip border-y border-[#E2D8F2] bg-[#F1ECFF] py-20 lg:py-24"
      aria-labelledby="workflow-heading"
    >
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2
            id="workflow-heading"
            className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
          >
            <TextMaskReveal>Three steps from question to script.</TextMaskReveal>
          </h2>
          <Reveal x={-12} y={10} delay={0.08}>
            <p className="mt-3 text-base leading-relaxed text-[#575161]">
              Scroll through the chapters below — or jump straight to 01, 02, or 03.
            </p>
          </Reveal>
        </div>

        {!prefersReducedMotion && (
          <PinnedStoryDesktop
            activeCard={activeCard}
            setActiveCard={setActiveCard}
            receiptsOpen={receiptsOpen}
            setReceiptsOpen={setReceiptsOpen}
            prefersReducedMotion={prefersReducedMotion}
          />
        )}

        <div className={cn('mt-12 space-y-14', !prefersReducedMotion && 'lg:hidden')}>
          <div className="space-y-5">
            <div>
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">01</span>
              <h3 className="mt-1.5 text-2xl font-bold tracking-tight text-[#171717]">
                <TextMaskReveal>{CHAPTERS[0].title}</TextMaskReveal>
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#575161]">{CHAPTERS[0].body}</p>
            </div>
            <ScrollSettleCard fromY={32} fromScale={0.94} fromOpacity={0.45}>
              <ContextDeckPanel
                activeCard={activeCard}
                setActiveCard={setActiveCard}
                prefersReducedMotion={prefersReducedMotion}
              />
            </ScrollSettleCard>
          </div>

          <div className="space-y-5">
            <div>
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">02</span>
              <h3 className="mt-1.5 text-2xl font-bold tracking-tight text-[#171717]">
                <TextMaskReveal>{CHAPTERS[1].title}</TextMaskReveal>
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#575161]">{CHAPTERS[1].body}</p>
            </div>
            <ScrollSettleCard fromY={32} fromScale={0.94} fromOpacity={0.45}>
              <ReceiptsPanel
                receiptsOpen={receiptsOpen}
                setReceiptsOpen={setReceiptsOpen}
                prefersReducedMotion={prefersReducedMotion}
              />
            </ScrollSettleCard>
          </div>

          <div className="space-y-5">
            <div>
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">03</span>
              <h3 className="mt-1.5 text-2xl font-bold tracking-tight text-[#171717]">
                <TextMaskReveal>{CHAPTERS[2].title}</TextMaskReveal>
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#575161]">{CHAPTERS[2].body}</p>
            </div>
            <ScrollSettleCard fromY={32} fromScale={0.94} fromOpacity={0.45}>
              <ScriptPanel />
            </ScrollSettleCard>
          </div>
        </div>
      </div>
    </section>
  );
};
