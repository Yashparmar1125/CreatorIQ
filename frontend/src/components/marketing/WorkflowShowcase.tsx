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
import {
  GoogleCalendarLogo,
  GoogleDriveLogo,
  NotionLogo,
} from '../brand/ConnectorIcons';
import { EditorialThumbnail } from './EditorialThumbnails';
import { CreatorWorkflowBeam } from './CreatorWorkflowBeam';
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
    detail: 'Niche, video format, tone and target country — set once during onboarding.',
    bg: '#FFFFFF',
    accent: '#D9CEF5',
  },
  {
    title: 'Measured retention',
    detail: 'Average view percentage pulled from YouTube Analytics when you connect it.',
    bg: '#EBFDF6',
    accent: '#91F5D3',
  },
  {
    title: 'Creator memory',
    detail: 'Preferences you mention in chat stay remembered across future planning sessions.',
    bg: '#FFF1F7',
    accent: '#FF98C1',
  },
  {
    title: 'Your recent breakouts',
    detail: 'Past uploads that beat your own average — great starting points for follow-ups.',
    bg: '#F6F3FF',
    accent: '#C9BCF0',
  },
  {
    title: 'Live niche radar',
    detail: 'Rising topics, reach ratios and saturation signals refreshed for your category.',
    bg: '#FFFFFF',
    accent: '#91F5D3',
  },
  {
    title: 'Saved topics & tools',
    detail: 'Bookmarked trends plus whatever Docs, Notion or Calendar accounts you link.',
    bg: '#F6F3FF',
    accent: '#FF98C1',
  },
];

const RECEIPTS = [
  { tool: 'Trends radar', summary: 'Scanned 19 clustered finance topics' },
  { tool: 'Outlier detector', summary: 'Found 4 small channels above 2σ baseline' },
  { tool: 'Trajectory engine', summary: 'Projected 90-day curve with uncertainty band' },
  { tool: 'Web search', summary: 'Checked competitor angles published this week' },
];

const CHAPTERS = [
  {
    index: '01',
    label: 'Channel context',
    title: 'You don’t have to re-explain your channel every time.',
    body: 'Six layers of context ride quietly behind every question — from your audience retention to topics you bookmarked last week.',
  },
  {
    index: '02',
    label: 'Research receipts',
    title: 'Every recommendation shows its receipts.',
    body: 'No black-box score handed down from nowhere. Open the drawer to see which tools ran, which uploads backed the call, and where the range widens.',
  },
  {
    index: '03',
    label: 'Script & calendar',
    title: 'The plan leaves the chat and lands on your desk.',
    body: 'Export the full script to Google Docs or Notion, and book your filming morning onto Google Calendar without copying a line.',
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
        const tilt = idx % 2 === 0 ? -1.4 : 1.4;
        return (
          <motion.button
            key={card.title}
            type="button"
            onClick={() => setActiveCard(idx)}
            whileHover={prefersReducedMotion ? undefined : { y: -4, rotate: 0, scale: 1.02 }}
            animate={
              prefersReducedMotion
                ? undefined
                : { rotate: selected ? 0 : tilt, scale: selected ? 1.03 : 1 }
            }
            transition={{ duration: 0.22 }}
            style={{
              backgroundColor: card.bg,
              boxShadow: selected ? `7px 7px 0 ${card.accent}` : `4px 4px 0 ${card.accent}`,
            }}
            className={cn(
              'h-full w-full cursor-pointer rounded-2xl border-[1.5px] border-[#181719] p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
              selected && 'relative z-10'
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
    <div className="rounded-2xl border-[1.5px] border-[#181719] bg-white p-5 shadow-[8px_8px_0_#91F5D3] sm:p-6">
      <button
        type="button"
        aria-expanded={receiptsOpen}
        onClick={() => setReceiptsOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#FBFAF8] px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#171717] sm:text-sm">
          <Check size={15} className="text-[#167A59]" aria-hidden="true" />
          Used 4 research tools side by side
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
        <div className="group overflow-hidden rounded-xl border border-[#181719]/20 transition-colors hover:border-[#181719]/50">
          <div className="aspect-video w-full">
            <EditorialThumbnail kind="budgeting" className="h-full w-full" />
          </div>
          <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
            2.4× reach · Maya Lin
          </p>
        </div>
        <div className="group overflow-hidden rounded-xl border border-[#181719]/20 transition-colors hover:border-[#181719]/50">
          <div className="aspect-video w-full">
            <EditorialThumbnail kind="desk" className="h-full w-full" />
          </div>
          <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
            1.9× reach · Dev Patel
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
        backgroundImage: 'linear-gradient(transparent 0%, rgba(255, 152, 193, 0.55) 0%)',
        backgroundRepeat: 'no-repeat',
        backgroundSize: bgSize,
      }}
      className="px-1 py-0.5 box-decoration-clone"
    >
      “Most budgeting videos list ten apps you’ll abandon by Friday. I fed 90 days of real
      transactions into one simple sheet — here’s what stood out first.”
    </motion.span>
  );
}

function ScriptPanel({ highlightPct }: { highlightPct?: MotionValue<number> }) {
  return (
    <div className="rounded-2xl border-[1.5px] border-[#181719] bg-white p-5 shadow-[8px_8px_0_#FF98C1] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAF3] pb-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#171717]">
          <FileText size={16} className="text-[#4A2E8F]" aria-hidden="true" />
          Script brief: monthly budget walkthrough
        </div>
        <span className="font-mono text-[11px] font-semibold text-[#625D68]">12 min</span>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-[#171717]">
        {highlightPct ? (
          <PinnedScriptQuote highlightPct={highlightPct} />
        ) : (
          <ScrollHighlightText color="rgba(255, 152, 193, 0.55)">
            “Most budgeting videos list ten apps you’ll abandon by Friday. I fed 90 days of real
            transactions into one simple sheet — here’s what stood out first.”
          </ScrollHighlightText>
        )}
      </p>

      <ul className="mt-4 space-y-2 text-xs text-[#3F3A45]">
        {[
          ['0:00', 'Show the real spending mess vs. clean category chart'],
          ['1:45', 'Export CSV & strip account details safely'],
          ['5:10', 'Spot recurring leaks in four minutes flat'],
          ['9:30', 'Link the reusable template & next-video prompt'],
        ].map(([time, beat]) => (
          <li key={time} className="flex items-center gap-3">
            <span className="w-10 shrink-0 rounded bg-[#F1ECFF] py-0.5 text-center font-mono text-[11px] font-bold text-[#4A2E8F]">
              {time}
            </span>
            <span>{beat}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#EFEAF3] pt-4">
        <span className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-1.5 text-xs font-bold text-[#171717] transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transition-none">
          <GoogleDriveLogo className="h-4 w-4" />
          Google Docs
        </span>
        <span className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-1.5 text-xs font-bold text-[#171717] transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transition-none">
          <NotionLogo className="h-4 w-4" />
          Notion
        </span>
        <span className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#181719] bg-[#EBFDF6] px-3 py-1.5 text-xs font-bold text-[#171717] transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transition-none">
          <GoogleCalendarLogo className="h-4 w-4" />
          Scheduled · Tue 28
        </span>
      </div>
    </div>
  );
}

/**
 * Scroll-pinned 3-chapter showcase on desktop (`lg:`) driven continuously by
 * Framer Motion `useScroll` + `useSpring` + `useTransform`: panels cross-zoom,
 * tilt flat, and paint the pink highlighter directly with the scrollbar.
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

  // Continuous panel cross-zoom & tilt curves
  const p1Opacity = useTransform(smooth, [0, 0.25, 0.38], [1, 1, 0]);
  const p1Scale = useTransform(smooth, [0, 0.25, 0.38], [1, 1, 0.82]);
  const p1Y = useTransform(smooth, [0, 0.25, 0.38], [0, 0, -70]);
  const p1Rotate = useTransform(smooth, [0, 0.25, 0.38], [0, 0, -3]);

  const p2Opacity = useTransform(smooth, [0.24, 0.38, 0.60, 0.74], [0, 1, 1, 0]);
  const p2Scale = useTransform(smooth, [0.24, 0.38, 0.60, 0.74], [0.80, 1, 1, 0.82]);
  const p2Y = useTransform(smooth, [0.24, 0.38, 0.60, 0.74], [90, 0, 0, -70]);
  const p2Rotate = useTransform(smooth, [0.24, 0.38, 0.60, 0.74], [-3, 0, 0, 2.5]);

  const p3Opacity = useTransform(smooth, [0.60, 0.74, 1], [0, 1, 1]);
  const p3Scale = useTransform(smooth, [0.60, 0.74, 1], [0.80, 1, 1]);
  const p3Y = useTransform(smooth, [0.60, 0.74, 1], [90, 0, 0]);
  const p3Rotate = useTransform(smooth, [0.60, 0.74, 1], [3.5, 0, 0]);

  const highlightPct = useTransform(smooth, [0.74, 0.96], [0, 100]);
  const progressBar = useTransform(smooth, [0, 1], [0.08, 1]);

  const current = CHAPTERS[chapterIdx];

  return (
    <div ref={trackRef} className="relative mt-12 hidden h-[240vh] lg:block">
      <div className="sticky top-[80px] flex h-[calc(100vh-100px)] max-h-[740px] min-h-[520px] items-center">
        <div className="grid w-full grid-cols-12 items-center gap-10">
          {/* Left: Vertical scrubbed progress + live chapter switcher */}
          <div className="col-span-5 flex gap-6">
            <div className="relative w-[4px] shrink-0 self-stretch overflow-hidden rounded-full bg-[#DDD2F2]">
              <motion.div
                style={{ scaleY: progressBar, transformOrigin: 'top center' }}
                className="h-full w-full bg-gradient-to-b from-[#7C5CD6] via-[#FF98C1] to-[#16A37A] will-change-transform"
              />
            </div>

            <div className="flex-1">
              <div className="mb-5 flex flex-wrap gap-2">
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
                          className="absolute inset-0 rounded-full border-[1.5px] border-[#181719] bg-white shadow-[2px_2px_0_#D9CEF5]"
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
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.28, ease: EASE_PAPER }}
                >
                  <span className="font-mono text-xs font-bold text-[#4A2E8F]">
                    Step {current.index} / 03
                  </span>
                  <h3 className="mt-2 text-balance text-3xl font-bold leading-[1.15] tracking-tight text-[#171717]">
                    {current.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#575161]">{current.body}</p>
                </motion.div>
              </AnimatePresence>

              {chapterIdx === 0 && (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {CONTEXT_CARDS.map((c, idx) => (
                    <button
                      key={c.title}
                      type="button"
                      aria-pressed={activeCard === idx}
                      onClick={() => setActiveCard(idx)}
                      className={cn(
                        'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                        activeCard === idx
                          ? 'border-[#181719] bg-white text-[#171717]'
                          : 'border-[#CFC4E6] bg-white/50 text-[#575161] hover:bg-white'
                      )}
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              )}

              <p className="mt-6 text-xs font-medium text-[#6B6573]">
                Keep scrolling to zoom through each step, or click 01–03.
              </p>
            </div>
          </div>

          {/* Right: 3D-zooming morph stage */}
          <div className="relative col-span-7 h-[460px]" style={{ perspective: 1300 }}>
            <motion.div
              style={{ opacity: p1Opacity, scale: p1Scale, y: p1Y, rotate: p1Rotate }}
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
              style={{ opacity: p2Opacity, scale: p2Scale, y: p2Y, rotate: p2Rotate }}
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
              style={{ opacity: p3Opacity, scale: p3Scale, y: p3Y, rotate: p3Rotate }}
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
 * Editorial 3-part "How CreatorIQ works" section.
 * Uses a sticky scroll-pinned zoom showcase on desktop and bold
 * scroll-connected card zooms on mobile/tablet (and reduced-motion fallback).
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
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2
              id="workflow-heading"
              className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[44px] lg:leading-[1.1]"
            >
              <TextMaskReveal>
                From an open question to a filmed-and-scheduled plan.
              </TextMaskReveal>
            </h2>
            <Reveal x={-16} y={14} delay={0.12}>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-[#575161] sm:text-lg">
                Three honest steps — built around real creator habits instead of generic prompt boxes.
              </p>
            </Reveal>
          </div>

          <ScrollSettleCard
            fromX={34}
            fromY={60}
            fromRotate={2.4}
            fromRotateX={8}
            fromScale={0.8}
            fromOpacity={0.2}
            offset={['start 100%', 'start 48%']}
            className="lg:col-span-7"
          >
            <CreatorWorkflowBeam />
          </ScrollSettleCard>
        </div>

        {/* Desktop: Sticky scroll-pinned zoom choreography */}
        {!prefersReducedMotion && (
          <PinnedStoryDesktop
            activeCard={activeCard}
            setActiveCard={setActiveCard}
            receiptsOpen={receiptsOpen}
            setReceiptsOpen={setReceiptsOpen}
            prefersReducedMotion={prefersReducedMotion}
          />
        )}

        {/* Mobile/Tablet + Reduced Motion: Clean stacked vertical cards with scroll zooms */}
        <div className={cn('mt-16 space-y-16', !prefersReducedMotion && 'lg:hidden')}>
          <div className="space-y-6">
            <div>
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">01</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                <TextMaskReveal>{CHAPTERS[0].title}</TextMaskReveal>
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#575161]">{CHAPTERS[0].body}</p>
            </div>
            <ScrollSettleCard fromY={64} fromScale={0.86} fromOpacity={0.25}>
              <ContextDeckPanel
                activeCard={activeCard}
                setActiveCard={setActiveCard}
                prefersReducedMotion={prefersReducedMotion}
              />
            </ScrollSettleCard>
          </div>

          <div className="space-y-6">
            <div>
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">02</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                <TextMaskReveal>{CHAPTERS[1].title}</TextMaskReveal>
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#575161]">{CHAPTERS[1].body}</p>
            </div>
            <ScrollSettleCard fromY={64} fromRotate={-1.8} fromScale={0.86} fromOpacity={0.25}>
              <ReceiptsPanel
                receiptsOpen={receiptsOpen}
                setReceiptsOpen={setReceiptsOpen}
                prefersReducedMotion={prefersReducedMotion}
              />
            </ScrollSettleCard>
          </div>

          <div className="space-y-6">
            <div>
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">03</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                <TextMaskReveal>{CHAPTERS[2].title}</TextMaskReveal>
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#575161]">{CHAPTERS[2].body}</p>
            </div>
            <ScrollSettleCard fromY={64} fromRotate={1.8} fromScale={0.86} fromOpacity={0.25}>
              <ScriptPanel />
            </ScrollSettleCard>
          </div>
        </div>
      </div>
    </section>
  );
};
