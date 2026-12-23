import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Loader2,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  GoogleCalendarLogo,
  GoogleDriveLogo,
  NotionLogo,
  YouTubeLogo,
} from '../brand/ConnectorIcons';
import { EditorialThumbnail, type EditorialThumbKind } from './EditorialThumbnails';
import { EASE_PAPER, SPRING_PILL } from './motionTokens';
import { cn } from '../../lib/utils';

type StageTab = 'copilot' | 'trends' | 'forecast';

interface Scenario {
  prompt: string;
  steps: { label: string; detail: string }[];
  reply: string;
  video: {
    thumb: EditorialThumbKind;
    duration: string;
    channel: string;
    initials: string;
    avatarBg: string;
    title: string;
    verdict: 'Make it now' | 'Test first';
    reach: string;
    stats: string;
    hook: string;
  };
  exportCard: {
    kind: 'calendar' | 'doc' | 'notion';
    heading: string;
    title: string;
    meta: string;
  };
}

const SCENARIOS: Scenario[] = [
  {
    prompt: 'What should I publish in the next 14 days?',
    steps: [
      { label: 'Channel context', detail: 'Recent uploads, retention & saved topics' },
      { label: 'Trends radar', detail: 'Personal finance concepts rising this week' },
      { label: 'Outlier scan', detail: 'Small channels beating their usual views by 2σ' },
      { label: '90-day trajectory', detail: 'LightGBM range & peak timing check' },
    ],
    reply:
      'One topic clears the bar for the next two weeks — smaller channels are getting steady search views with practical walkthroughs:',
    video: {
      thumb: 'budgeting' as EditorialThumbKind,
      duration: '12:41',
      channel: 'Maya Lin',
      initials: 'ML',
      avatarBg: '#E8FBF4',
      title: 'I rebuilt my monthly budget with one spreadsheet & AI',
      verdict: 'Make it now',
      reach: '2.4× reach',
      stats: '64K views · 26K subs',
      hook: '“Most budgeting videos list ten apps you’ll delete by Friday. Here’s the 90-day export I actually kept.”',
    },
    exportCard: {
      kind: 'calendar',
      heading: 'Added to Google Calendar',
      title: 'Film: monthly budget walkthrough',
      meta: 'Tue 28 · 10:00 AM',
    },
  },
  {
    prompt: 'Give me 5 video ideas with hooks and titles for my niche.',
    steps: [
      { label: 'Creator memory', detail: 'Your pacing, tone & past winning formats' },
      { label: 'Concept clustering', detail: 'Grouped 19 related uploads into 5 topics' },
      { label: 'Web angle check', detail: 'Gaps current tutorials skip over' },
      { label: 'Title & hook draft', detail: 'Tuned to your channel voice' },
    ],
    reply:
      'Here is the top pick from the five-idea brief, with the opening line ready for your script:',
    video: {
      thumb: 'desk' as EditorialThumbKind,
      duration: '09:18',
      channel: 'Dev Patel',
      initials: 'DP',
      avatarBg: '#F1ECFF',
      title: 'My $280 small-apartment desk setup (6 months later)',
      verdict: 'Make it now',
      reach: '1.9× reach',
      stats: '41K views · 21K subs',
      hook: '“Every budget desk video skips the one hinge that wobbles first. Let’s start underneath.”',
    },
    exportCard: {
      kind: 'doc',
      heading: 'Created in Google Docs',
      title: '5 video ideas — titles & opening hooks',
      meta: 'Saved to Google Drive',
    },
  },
  {
    prompt: 'Plan a 2-week series on my strongest topic.',
    steps: [
      { label: 'Past performance', detail: 'Ranked retention across recent uploads' },
      { label: 'Saturation check', detail: 'Room left for head-to-head tests' },
      { label: '90-day trajectory', detail: 'Confirming demand holds across 4 videos' },
      { label: 'Series outline', detail: 'Episodes, timestamps & filming order' },
    ],
    reply:
      'Editing benchmarks are near peak — test a sharp comparison first, then roll out the full four-part run:',
    video: {
      thumb: 'editing' as EditorialThumbKind,
      duration: '14:05',
      channel: 'Rohan Mehta',
      initials: 'RM',
      avatarBg: '#FFE9F2',
      title: 'Offline AI video editing: same timeline, 3 tools timed',
      verdict: 'Test first',
      reach: '2.8× reach',
      stats: '53K views · 19K subs',
      hook: '“Same 4K footage, airplane mode on, stopwatch running. Here’s where each tool stalls.”',
    },
    exportCard: {
      kind: 'notion',
      heading: 'Saved to Notion',
      title: '4-part series: offline editing tests',
      meta: 'Episodes & outlines ready',
    },
  },
];

const FEED_CARDS = [
  {
    thumb: 'budgeting' as EditorialThumbKind,
    duration: '12:41',
    title: 'AI budgeting workflows',
    verdict: 'Make it now' as const,
    fit: 86,
    channel: 'Maya Lin · 26K subs',
    reach: '2.4×',
    barPct: 82,
    note: 'Walkthroughs outperform app roundups',
  },
  {
    thumb: 'desk' as EditorialThumbKind,
    duration: '09:18',
    title: 'Budget small-space desk builds',
    verdict: 'Make it now' as const,
    fit: 81,
    channel: 'Dev Patel · 21K subs',
    reach: '1.9×',
    barPct: 68,
    note: 'Honest 6-month follow-ups rising',
  },
  {
    thumb: 'editing' as EditorialThumbKind,
    duration: '14:05',
    title: 'Offline AI editing benchmarks',
    verdict: 'Test first' as const,
    fit: 74,
    channel: 'Rohan Mehta · 19K subs',
    reach: '2.8×',
    barPct: 76,
    note: 'High reach, more creators entering',
  },
];

const TABS: { key: StageTab; label: string }[] = [
  { key: 'copilot', label: 'Ask & plan' },
  { key: 'trends', label: 'Browse trends' },
  { key: 'forecast', label: 'Check the curve' },
];

/**
 * Flush folder-tab interactive replica of CreatorIQ's workspace.
 * Structure nods to PostHog's tabbed product frame, styled strictly in
 * CreatorIQ's ink-outlined light palette with real photography thumbnails.
 */
export const HeroProductStage: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start 72%', 'start 16%'],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    mass: 0.45,
  });
  const stageScale = useTransform(smoothScroll, [0, 1], [0.84, 1]);
  const stageY = useTransform(smoothScroll, [0, 1], [54, 0]);
  const stageRotateX = useTransform(smoothScroll, [0, 1], [15, 0]);
  const [activeTab, setActiveTab] = useState<StageTab>('copilot');
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  const scenario = SCENARIOS[scenarioIdx];
  const totalSteps = scenario.steps.length + 2;
  const shown = prefersReducedMotion ? totalSteps : progress;

  useEffect(() => {
    if (activeTab !== 'copilot' || prefersReducedMotion || progress >= totalSteps) return;
    const timer = window.setTimeout(
      () => setProgress((p) => p + 1),
      progress === 0 ? 550 : 620
    );
    return () => window.clearTimeout(timer);
  }, [activeTab, progress, totalSteps, prefersReducedMotion, scenarioIdx]);

  const pickScenario = (idx: number) => {
    setScenarioIdx(idx);
    setProgress(0);
  };

  const doneCount = Math.min(shown, scenario.steps.length);
  const stillRunning = shown < scenario.steps.length;
  const showAnswer = shown > scenario.steps.length;
  const showExport = shown > scenario.steps.length + 1;

  return (
    <div
      ref={stageRef}
      id="preview"
      className="mx-auto mt-14 w-full max-w-[1060px] scroll-mt-[96px] text-left sm:mt-16"
      style={prefersReducedMotion ? undefined : { perspective: 1300 }}
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, delay: 0.28, ease: EASE_PAPER }}
        style={
          prefersReducedMotion
            ? undefined
            : {
                scale: stageScale,
                y: stageY,
                rotateX: stageRotateX,
                transformOrigin: 'center top',
              }
        }
        className="will-change-transform"
      >
      {/* Flush folder tabs sitting directly atop the ink-bordered canvas */}
      <div
        role="tablist"
        aria-label="CreatorIQ workspace preview"
        className="flex flex-wrap items-end gap-1.5 pl-2 sm:pl-4"
      >
        {TABS.map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'relative cursor-pointer rounded-t-xl border-[1.5px] border-b-0 px-4 py-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] sm:px-5 sm:text-[13px]',
                selected
                  ? 'z-20 -mb-[1.5px] border-[#181719] bg-white pb-[11px] text-[#171717]'
                  : 'z-10 border-[#D8D1DF] bg-[#F1ECFF]/80 text-[#575161] hover:bg-[#F1ECFF] hover:text-[#171717]'
              )}
            >
              {tab.label}
              {selected && (
                <motion.span
                  layoutId="hero-stage-active-tab-accent"
                  transition={SPRING_PILL}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 top-[-1.5px] h-[3px] rounded-full bg-[#FF98C1]"
                />
              )}
            </button>
          );
        })}

        <span className="ml-auto hidden pb-2 pr-1 text-[11px] font-medium text-[#6B6573] sm:inline">
          Sample workspace · example videos
        </span>
      </div>

      {/* Main tactile ink-bordered window */}
      <div className="relative z-10 overflow-hidden rounded-2xl rounded-tl-none border-[1.5px] border-[#181719] bg-white shadow-[8px_8px_0_#D9CEF5]">
        <AnimatePresence mode="wait">
        {/* ---------------- TAB 1: ASK & PLAN ---------------- */}
        {activeTab === 'copilot' && (
          <motion.div
            key="tab-copilot"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_PAPER }}
            className="grid grid-cols-1 lg:grid-cols-12"
          >
            <div className="border-b border-[#ECE6F0] bg-[#FBFAF8] p-5 sm:p-6 lg:col-span-5 lg:border-b-0 lg:border-r">
              <p className="text-[15px] font-bold text-[#171717]">
                What do you want to plan, <span className="text-[#4A2E8F]">Asha</span>?
              </p>

              {/* Exact .app-field style from DashboardPage */}
              <div className="mt-3 rounded-2xl border-[1.5px] border-[#181719] bg-white p-4 shadow-[4px_4px_0_#B197FC]">
                <p className="min-h-[48px] text-sm leading-relaxed text-[#171717]">
                  {scenario.prompt}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EFEBF2] pt-3">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E0E8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#625D68]">
                    <Plus size={12} aria-hidden="true" />
                    4 connected
                    <ChevronDown size={11} aria-hidden="true" />
                  </span>
                  <button
                    type="button"
                    onClick={() => setProgress(0)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#181719] bg-[#FF98C1] px-3.5 text-xs font-bold text-[#171717] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
                  >
                    {stillRunning ? 'Running…' : 'Research'}
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Connected tools icons row */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                {[
                  { Icon: YouTubeLogo, name: 'YouTube' },
                  { Icon: GoogleCalendarLogo, name: 'Calendar' },
                  { Icon: GoogleDriveLogo, name: 'Docs' },
                  { Icon: NotionLogo, name: 'Notion' },
                ].map(({ Icon, name }) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0E8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3F3A45]"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {name}
                  </span>
                ))}
              </div>

              <div className="mt-6">
                <p className="text-xs font-bold text-[#6B6573]">Try another question</p>
                <div className="mt-2 flex flex-col gap-2">
                  {SCENARIOS.map((s, idx) => {
                    const selected = idx === scenarioIdx;
                    return (
                      <button
                        key={s.prompt}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => pickScenario(idx)}
                        className={cn(
                          'cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                          selected
                            ? 'border-[#181719] bg-[#F1ECFF] text-[#171717]'
                            : 'border-[#E5E0E8] bg-white text-[#575161] hover:border-[#C9BCF0] hover:text-[#171717]'
                        )}
                      >
                        {s.prompt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex min-h-[460px] flex-col gap-3.5 bg-white p-5 sm:p-6 lg:col-span-7" aria-live="polite">
              {/* Prompt bubble */}
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setProgress(0)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E0E8] bg-[#FBFAF8] px-2.5 py-1 text-[11px] font-semibold text-[#625D68] transition-colors hover:border-[#181719] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  Replay
                </button>
                <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-[#F1ECFF] px-3.5 py-2 text-[13px] font-medium text-[#171717]">
                  {scenario.prompt}
                </div>
              </div>

              {/* Research tool receipts */}
              <div className="rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#171717]">
                  {stillRunning ? (
                    <>
                      <Loader2 size={14} className="animate-spin text-[#4A2E8F] motion-reduce:animate-none" aria-hidden="true" />
                      <span>{scenario.steps[doneCount]?.detail}</span>
                    </>
                  ) : (
                    <>
                      <Check size={14} className="text-[#167A59]" aria-hidden="true" />
                      <span>Checked 4 sources side by side</span>
                    </>
                  )}
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-[#ECE6F0] pt-2.5 sm:grid-cols-2">
                  {scenario.steps.map((step, idx) => {
                    const done = idx < doneCount;
                    return (
                      <div
                        key={`${scenarioIdx}-${step.label}`}
                        className={cn(
                          'flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] transition-opacity duration-200',
                          done ? 'bg-white text-[#171717]' : 'text-[#77717F] opacity-55'
                        )}
                      >
                        {done ? (
                          <Check size={12} className="shrink-0 text-[#167A59]" aria-hidden="true" />
                        ) : (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#D9D2E0]" aria-hidden="true" />
                        )}
                        <span className="font-semibold">{step.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Grounded recommendation with REAL photo thumbnail */}
              {showAnswer && (
                <motion.div
                  key={`reply-${scenarioIdx}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-3"
                >
                  <p className="text-[13px] leading-relaxed text-[#3F3A45]">{scenario.reply}</p>

                  <div className="group grid grid-cols-1 gap-3.5 rounded-2xl border-[1.5px] border-[#181719] bg-white p-3 sm:grid-cols-12 sm:p-3.5">
                    <div className="relative aspect-video overflow-hidden rounded-xl border border-[#181719]/20 sm:col-span-5">
                      <EditorialThumbnail kind={scenario.video.thumb} className="h-full w-full" />
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-[#181719]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {scenario.video.duration}
                      </span>
                      <span className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#171717] shadow-sm">
                        <Play size={13} className="ml-0.5 fill-current" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="flex flex-col justify-between sm:col-span-7">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 text-[11px] font-bold',
                              scenario.video.verdict === 'Make it now'
                                ? 'bg-[#91F5D3]/60 text-[#0F5C43]'
                                : 'bg-[#FFF3C4] text-[#7A4F00]'
                            )}
                          >
                            {scenario.video.verdict}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-[#171717]">
                            {scenario.video.reach}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold leading-snug text-[#171717]">
                          {scenario.video.title}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#625D68]">
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#181719]/15 text-[9px] font-bold text-[#171717]"
                            style={{ backgroundColor: scenario.video.avatarBg }}
                            aria-hidden="true"
                          >
                            {scenario.video.initials}
                          </span>
                          <span>{scenario.video.channel}</span>
                          <span>·</span>
                          <span>{scenario.video.stats}</span>
                        </div>
                      </div>

                      <p className="mt-2.5 border-l-2 border-[#FF98C1] pl-2.5 text-xs italic leading-snug text-[#575161]">
                        {scenario.video.hook}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Export action card */}
              {showExport && (
                <motion.div
                  key={`export-${scenarioIdx}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={cn(
                    'mt-auto flex items-center justify-between gap-3 rounded-xl border-[1.5px] border-[#181719] p-3',
                    scenario.exportCard.kind === 'calendar' ? 'bg-[#EBFDF6]' : 'bg-[#F6F3FF]'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E0E8] bg-white">
                      {scenario.exportCard.kind === 'calendar' ? (
                        <Calendar size={16} className="text-[#167A59]" aria-hidden="true" />
                      ) : (
                        <FileText size={16} className="text-[#4A2E8F]" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#171717]">
                        {scenario.exportCard.heading}
                      </p>
                      <p className="truncate text-xs text-[#575161]">
                        {scenario.exportCard.title} · {scenario.exportCard.meta}
                      </p>
                    </div>
                  </div>
                  <span className="hidden shrink-0 items-center gap-1 rounded-lg border border-[#181719] bg-white px-2.5 py-1 text-[11px] font-bold text-[#171717] sm:inline-flex">
                    Open
                    <ExternalLink size={11} aria-hidden="true" />
                  </span>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}

        {/* ---------------- TAB 2: BROWSE TRENDS ---------------- */}
        {activeTab === 'trends' && (
          <motion.div
            key="tab-trends"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_PAPER }}
            className="p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5">
              <div>
                <h3 className="text-lg font-bold text-[#171717]">Your ranked feed this week</h3>
                <p className="text-xs text-[#625D68]">
                  Sorted by niche fit and how far proof videos travel beyond their subscriber count.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#625D68]">
                3 sample topics shown
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {FEED_CARDS.map((card, idx) => (
                <motion.div
                  key={card.title}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.06, ease: EASE_PAPER }}
                  whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                  className="group flex flex-col overflow-hidden rounded-2xl border-[1.5px] border-[#181719] bg-white shadow-[4px_4px_0_#F1ECFF]"
                >
                  <div className="relative aspect-video overflow-hidden border-b border-[#181719]/15">
                    <EditorialThumbnail kind={card.thumb} className="h-full w-full" />
                    <span className="absolute bottom-2 right-2 rounded bg-[#181719]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {card.duration}
                    </span>
                    <span
                      className={cn(
                        'absolute left-2 top-2 rounded-md border border-[#181719] px-2 py-0.5 text-[11px] font-bold',
                        card.verdict === 'Make it now'
                          ? 'bg-[#91F5D3] text-[#171717]'
                          : 'bg-[#FFF3C4] text-[#171717]'
                      )}
                    >
                      {card.verdict}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold leading-snug text-[#171717]">{card.title}</p>
                      <span className="shrink-0 rounded-md bg-[#F1ECFF] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#4A2E8F]">
                        {card.fit}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#625D68]">{card.note}</p>

                    <div className="mt-4 pt-3 border-t border-[#EFEAF3]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#625D68]">{card.channel}</span>
                        <span className="font-mono font-bold text-[#167A59]">{card.reach}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EFEBF2]">
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.55, delay: 0.14 + idx * 0.08, ease: EASE_PAPER }}
                          style={{ width: `${card.barPct}%`, transformOrigin: 'left center' }}
                          className="h-full rounded-full border-r border-[#167A59]/30 bg-[#91F5D3]"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ---------------- TAB 3: CHECK THE CURVE ---------------- */}
        {activeTab === 'forecast' && (
          <motion.div
            key="tab-forecast"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_PAPER }}
            className="grid grid-cols-1 gap-6 p-5 sm:p-7 lg:grid-cols-12"
          >
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-[#171717]">
                    AI budgeting workflows — demand curve
                  </h3>
                  <p className="text-xs text-[#625D68]">
                    Observed daily signals and the projected range are always drawn separately.
                  </p>
                </div>
                <span className="rounded-md bg-[#91F5D3]/60 px-2 py-0.5 text-[11px] font-bold text-[#0F5C43]">
                  Growing
                </span>
              </div>

              <div className="mt-4 rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] p-4">
                <svg
                  viewBox="0 0 600 200"
                  className="h-auto w-full"
                  role="img"
                  aria-label="Sample demand chart separating measured history in lavender from a 90-day projected range in pink"
                >
                  <defs>
                    <clipPath id="hero-forecast-clip">
                      <motion.rect
                        x="336"
                        y="0"
                        height="200"
                        initial={prefersReducedMotion ? false : { width: 0 }}
                        animate={{ width: 264 }}
                        transition={{ duration: 0.52, delay: 0.4, ease: EASE_PAPER }}
                      />
                    </clipPath>
                  </defs>
                  {[30, 70, 110, 150].map((y) => (
                    <line key={y} x1="32" x2="584" y1={y} y2={y} stroke="#E8E2EC" strokeDasharray={y === 150 ? undefined : '4 4'} />
                  ))}
                  <motion.path
                    d="M 32 132 L 96 124 L 160 118 L 224 106 L 288 94 L 340 82 L 340 150 L 32 150 Z"
                    fill="#F1ECFF"
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: 0.15 }}
                  />
                  <motion.path
                    d="M 32 132 L 96 124 L 160 118 L 224 106 L 288 94 L 340 82"
                    fill="none"
                    stroke="#7C5CD6"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.6, ease: EASE_PAPER }}
                  />
                  <motion.path
                    d="M 340 82 C 415 58, 495 36, 584 26 L 584 96 C 495 96, 415 92, 340 82 Z"
                    fill="#FFE4EE"
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.35, delay: 0.38 }}
                  />
                  <path
                    d="M 340 82 C 415 72, 495 62, 584 58"
                    fill="none"
                    stroke="#E0548A"
                    strokeWidth="3"
                    strokeDasharray="7 5"
                    strokeLinecap="round"
                    clipPath="url(#hero-forecast-clip)"
                  />
                  <line x1="340" y1="18" x2="340" y2="150" stroke="#181719" strokeOpacity="0.35" strokeDasharray="3 3" />
                  <text x="340" y="170" textAnchor="middle" fill="#171717" fontSize="11" fontWeight="700">Today</text>
                  <text x="32" y="170" fill="#625D68" fontSize="11">Measured (last 30d)</text>
                  <text x="584" y="170" textAnchor="end" fill="#B33768" fontSize="11">90-day estimate &amp; range</text>
                  <motion.circle
                    cx="340"
                    cy="82"
                    r="4.5"
                    fill="#7C5CD6"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    initial={prefersReducedMotion ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.25, delay: 0.5 }}
                  />
                  <motion.circle
                    cx="584"
                    cy="58"
                    r="4.5"
                    fill="#E0548A"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    initial={prefersReducedMotion ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.25, delay: 0.85 }}
                  />
                </svg>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 lg:col-span-4">
              <div>
                <p className="text-xs font-bold text-[#171717]">Proof uploads behind the signal</p>
                <div className="mt-2.5 space-y-2.5">
                  {FEED_CARDS.slice(0, 2).map((vid) => (
                    <div key={vid.title} className="group flex items-center gap-3 rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] p-2 transition-colors hover:border-[#C9BCF0]">
                      <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-[#181719]/20">
                        <EditorialThumbnail kind={vid.thumb} className="h-full w-full" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#171717]">{vid.title}</p>
                        <p className="text-[11px] text-[#625D68]">{vid.channel} · {vid.reach}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] p-3">
                  <span className="block text-[11px] text-[#625D68]">1-month band</span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-[#171717]">68 – 88</span>
                </div>
                <div className="rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] p-3">
                  <span className="block text-[11px] text-[#625D68]">3-month band</span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-[#171717]">58 – 92</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
        </AnimatePresence>
      </div>
      </motion.div>
    </div>
  );
};
