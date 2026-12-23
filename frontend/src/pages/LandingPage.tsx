import React, { useId, useRef } from 'react';
import { Link } from 'react-router';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../stores/useAuthStore';
import { PublicLayout } from '../components/organisms/PublicLayout';
import { HeroLivingRibbons } from '../components/marketing/HeroLivingRibbons';
import { HeroProductStage } from '../components/marketing/HeroProductStage';
import { WorkflowShowcase } from '../components/marketing/WorkflowShowcase';
import { CapabilitiesBento } from '../components/marketing/CapabilitiesBento';
import { EditorialThumbnail, type EditorialThumbKind } from '../components/marketing/EditorialThumbnails';
import { MiniUploadCalendar } from '../components/marketing/MiniUploadCalendar';
import {
  AnimatedNumber,
  HighlightSweep,
  Reveal,
  ScrollParallax,
  ScrollSettleCard,
  ScrollUnderline,
  TextMaskReveal,
} from '../components/marketing/motionPrimitives';
import { useIsDesktop } from '../components/marketing/useIsDesktop';
import { EASE_PAPER, REVEAL_VIEWPORT } from '../components/marketing/motionTokens';
import { CONNECTOR_OPTIONS } from '../lib/connectors';
import { cn } from '../lib/utils';

interface RadarExample {
  thumb: EditorialThumbKind;
  duration: string;
  verdict: 'Make it now' | 'Test first';
  niche: string;
  title: string;
  why: string;
  fit: number;
  channel: string;
  initials: string;
  avatarBg: string;
  reach: string;
  historyPath: string;
  forecastPath: string;
  bandPath: string;
  endPoint: { x: number; y: number };
}

const RADAR_EXAMPLES: RadarExample[] = [
  {
    thumb: 'budgeting',
    duration: '12:41',
    verdict: 'Make it now',
    niche: 'Personal Finance',
    title: 'AI budgeting workflows',
    why: 'Practical walkthroughs are beating generic tool roundups among smaller channels.',
    fit: 86,
    channel: 'Maya Lin',
    initials: 'ML',
    avatarBg: '#E8FBF4',
    reach: '2.4×',
    historyPath: 'M 8 56 L 42 52 L 76 48 L 110 50 L 144 42 L 178 36 L 214 30',
    forecastPath: 'M 214 30 L 252 26 L 292 22 L 332 18',
    bandPath: 'M 214 30 L 252 18 L 292 12 L 332 6 L 332 30 L 292 32 L 252 34 L 214 30 Z',
    endPoint: { x: 332, y: 18 },
  },
  {
    thumb: 'career',
    duration: '08:52',
    verdict: 'Test first',
    niche: 'Career & Design',
    title: 'Portfolio teardowns that get interviews',
    why: 'Strong engagement, though crowded — try a tight niche angle or Short before committing.',
    fit: 71,
    channel: 'Priya Nair',
    initials: 'PN',
    avatarBg: '#F1ECFF',
    reach: '1.6×',
    historyPath: 'M 8 54 L 42 46 L 76 38 L 110 34 L 144 30 L 178 28 L 214 26',
    forecastPath: 'M 214 26 L 252 28 L 292 32 L 332 36',
    bandPath: 'M 214 26 L 252 18 L 292 16 L 332 18 L 332 52 L 292 48 L 252 38 L 214 26 Z',
    endPoint: { x: 332, y: 36 },
  },
  {
    thumb: 'editing',
    duration: '14:05',
    verdict: 'Make it now',
    niche: 'Creator Gear',
    title: 'Offline AI editing benchmarks',
    why: 'Steady search interest and few head-to-head export tests published recently.',
    fit: 82,
    channel: 'Rohan Mehta',
    initials: 'RM',
    avatarBg: '#FFE9F2',
    reach: '2.8×',
    historyPath: 'M 8 58 L 42 56 L 76 52 L 110 48 L 144 44 L 178 38 L 214 32',
    forecastPath: 'M 214 32 L 252 26 L 292 20 L 332 16',
    bandPath: 'M 214 32 L 252 18 L 292 10 L 332 6 L 332 28 L 292 32 L 252 34 L 214 32 Z',
    endPoint: { x: 332, y: 16 },
  },
];

function RadarCard({
  item,
  ctaPath,
  isAuthenticated,
}: {
  item: RadarExample;
  ctaPath: string;
  isAuthenticated: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const sparklineRef = useRef<SVGSVGElement>(null);
  const sparklineInView = useInView(sparklineRef, REVEAL_VIEWPORT);
  const clipId = `radar-forecast-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const positive = item.verdict === 'Make it now';

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border-[1.5px] border-[#181719] bg-white shadow-[5px_5px_0_#F1ECFF] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[7px_7px_0_#D9CEF5]">
      <div className="relative aspect-video overflow-hidden border-b-[1.5px] border-[#181719]">
        <EditorialThumbnail
          kind={item.thumb}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span
          className={cn(
            'absolute left-3 top-3 rounded-md border border-[#181719] px-2.5 py-0.5 text-[11px] font-bold text-[#171717]',
            positive ? 'bg-[#91F5D3]' : 'bg-[#FFF3C4]'
          )}
        >
          {item.verdict}
        </span>
        <span className="absolute bottom-2.5 right-2.5 rounded bg-[#181719]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
          {item.duration}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#4A2E8F]">{item.niche}</span>
          <span className="font-mono font-bold text-[#171717]">
            <AnimatedNumber value={item.fit} />/100 fit
          </span>
        </div>

        <h3 className="mt-1.5 text-lg font-bold leading-snug tracking-tight text-[#171717]">
          {item.title}
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#625D68]">{item.why}</p>

        {/* Compact measured -> projected sparkline */}
        <div className="my-4 rounded-xl border border-[#ECE6F0] bg-[#FBFAF8] px-3 py-2">
          <svg
            ref={sparklineRef}
            viewBox="0 0 344 66"
            className="h-auto w-full"
            role="img"
            aria-label={`Sample measured trend and forecast band for ${item.title}`}
          >
            <defs>
              <clipPath id={clipId}>
                <motion.rect
                  x="210"
                  y="0"
                  height="66"
                  initial={prefersReducedMotion ? false : { width: 0 }}
                  animate={{ width: prefersReducedMotion || sparklineInView ? 134 : 0 }}
                  transition={{ duration: 0.46, delay: 0.52, ease: EASE_PAPER }}
                />
              </clipPath>
            </defs>
            <motion.path
              d={item.bandPath}
              fill="#FFE4EE"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: prefersReducedMotion || sparklineInView ? 1 : 0 }}
              transition={{ duration: 0.45, delay: 0.45, ease: EASE_PAPER }}
            />
            <line x1="214" y1="4" x2="214" y2="62" stroke="#181719" strokeOpacity="0.25" strokeDasharray="3 3" />
            <motion.path
              d={item.historyPath}
              fill="none"
              stroke="#7C5CD6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={prefersReducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: prefersReducedMotion || sparklineInView ? 1 : 0 }}
              transition={{ duration: 0.6, delay: 0.18, ease: EASE_PAPER }}
            />
            <path
              d={item.forecastPath}
              fill="none"
              stroke="#E0548A"
              strokeWidth="2.4"
              strokeDasharray="5 4"
              strokeLinecap="round"
              clipPath={`url(#${clipId})`}
            />
            <motion.circle
              cx={item.endPoint.x}
              cy={item.endPoint.y}
              r="3.5"
              fill="#E0548A"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              initial={prefersReducedMotion ? false : { scale: 0 }}
              animate={{ scale: prefersReducedMotion || sparklineInView ? 1 : 0 }}
              transition={{ duration: 0.25, delay: 0.85, ease: EASE_PAPER }}
              style={{ transformOrigin: `${item.endPoint.x}px ${item.endPoint.y}px` }}
            />
          </svg>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-[#EFEAF3] pt-3.5 text-xs">
          <span className="inline-flex items-center gap-2 text-[#625D68]">
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#181719]/20 text-[9px] font-bold text-[#171717]"
              style={{ backgroundColor: item.avatarBg }}
              aria-hidden="true"
            >
              {item.initials}
            </span>
            {item.channel} · <strong className="font-mono text-[#171717]">{item.reach}</strong>
          </span>

          <Link
            to={ctaPath}
            className="inline-flex items-center gap-0.5 rounded font-bold text-[#4A2E8F] transition-colors hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
          >
            {isAuthenticated ? 'Inspect' : 'Open'}
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const primaryPath = isAuthenticated ? '/app/dashboard' : '/signup';
  const trendsPath = isAuthenticated ? '/app/trends' : '/signup';

  const fadeUp = (delay: number) => ({
    initial: prefersReducedMotion ? false : { opacity: 0, y: 22 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.56, delay, ease: EASE_PAPER },
  });

  return (
    <PublicLayout>
      {/* ---------------- Centered Hero (No Split) ---------------- */}
      <section
        className="relative isolate overflow-hidden bg-[#FBFAF8] pb-20 pt-14 text-center sm:pt-20 lg:pb-24 lg:pt-24"
        aria-labelledby="hero-title"
      >
        <HeroLivingRibbons />

        <div className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col items-center px-5 sm:px-8">
          <ScrollParallax y={[0, -68]} scale={[1, 0.92]} opacity={[1, 0.14]} offset={['start start', 'end start']} className="flex w-full flex-col items-center">
          <h1
            id="hero-title"
            className="mx-auto max-w-[17ch] text-balance font-cal-sans text-[42px] font-bold leading-[1.05] tracking-tight text-[#171717] sm:text-5xl lg:text-[64px]"
          >
            <TextMaskReveal onMount duration={0.68}>
              Plan your next YouTube video with{' '}
              <span className="relative inline-block whitespace-nowrap">
                <span className="relative z-10">real data</span>
                <HighlightSweep
                  onMount
                  delay={0.48}
                  className="absolute inset-x-[-3px] bottom-[4px] z-0 h-[14px] -rotate-1 rounded-sm bg-[#91F5D3] sm:bottom-[6px] sm:h-[18px]"
                />
              </span>
              .
            </TextMaskReveal>
          </h1>

          <motion.p
            {...fadeUp(0.18)}
            className="mx-auto mt-5 max-w-[56ch] text-base leading-relaxed text-[#575161] sm:text-lg"
          >
            Ask what to film next. CreatorIQ checks live YouTube uploads, smaller channels breaking
            out, and your own channel — then drops the brief straight into Docs, Notion, or
            Calendar.
          </motion.p>

          <motion.div
            {...fadeUp(0.28)}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <Link
              to={primaryPath}
              className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full border-[1.5px] border-[#181719] bg-[#FF98C1] px-7 text-[15px] font-bold text-[#171717] shadow-[4px_4px_0_#181719] transition-[transform,box-shadow,background-color] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#FF86B7] hover:shadow-[6px_6px_0_#181719] active:translate-x-0 active:translate-y-0 active:shadow-[2px_2px_0_#181719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFAF8]"
            >
              {isAuthenticated ? 'Open my workspace' : 'Start free'}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <a
              href="#workflow"
              className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full border-[1.5px] border-[#D9D2E0] bg-white px-6 text-[15px] font-bold text-[#171717] transition-colors hover:border-[#181719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFAF8]"
            >
              See how it works
            </a>
          </motion.div>

          <motion.ul
            {...fadeUp(0.36)}
            className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#625D68]"
          >
            {[
              'Optional read-only YouTube link',
              'Forecasts always include a range',
              'Export to Docs, Notion & Calendar',
            ].map((line) => (
              <li key={line} className="inline-flex items-center gap-1.5">
                <Check size={14} className="text-[#167A59]" aria-hidden="true" />
                {line}
              </li>
            ))}
          </motion.ul>
          </ScrollParallax>

          {/* Flush Folder-Tabbed Interactive Product Workspace */}
          <HeroProductStage />
        </div>
      </section>

      {/* ---------------- Connected Tools Strip ---------------- */}
      <section className="overflow-x-clip border-t border-[#EFEAF3] bg-white py-12" aria-labelledby="connectors-title">
        <div className="mx-auto flex w-full max-w-[1180px] flex-col items-start justify-between gap-6 px-5 sm:px-8 lg:flex-row lg:items-center">
          <Reveal x={-20} y={14} className="max-w-xs">
            <h2 id="connectors-title" className="text-lg font-bold tracking-tight text-[#171717]">
              Plugs into your studio stack
            </h2>
            <p className="mt-1 text-sm text-[#625D68]">
              Connect only what you want. Disconnect anytime.
            </p>
          </Reveal>
          <ul className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-4">
            {CONNECTOR_OPTIONS.map((c, idx) => {
              const Icon = c.icon;
              return (
                <ScrollSettleCard
                  key={c.id}
                  as="li"
                  fromY={44 + idx * 18}
                  fromRotate={isDesktop ? -4 + idx * 2.6 : 0}
                  fromScale={0.76}
                  fromOpacity={0.18}
                  offset={['start 100%', 'start 62%']}
                  className="flex items-center gap-3 rounded-2xl border border-[#E5E0E8] bg-[#FBFAF8] px-3.5 py-3 transition-colors hover:border-[#181719]/40 lg:w-[216px]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E0E8] bg-white p-1.5">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#171717]">{c.shortLabel}</p>
                    <p className="truncate text-[11px] text-[#625D68]">{c.label}</p>
                  </div>
                </ScrollSettleCard>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ---------------- Lively 3-Step Story (with Workflow Beam) ---------------- */}
      <WorkflowShowcase />

      {/* ---------------- Tactile Bento Capabilities ---------------- */}
      <CapabilitiesBento />

      {/* ---------------- Trends Radar (Editorial SVG Illustrations) ---------------- */}
      <section id="radar" className="scroll-mt-[76px] overflow-x-clip border-t border-[#EFEAF3] bg-white py-20 lg:py-24" aria-labelledby="radar-title">
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2
                id="radar-title"
                className="max-w-xl text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
              >
                <TextMaskReveal>
                  Prefer to browse? Check the ranked radar.
                </TextMaskReveal>
              </h2>
            </div>
            <Reveal x={20} y={12} delay={0.14}>
              <p className="max-w-[400px] text-sm leading-relaxed text-[#625D68]">
                Every topic comes with a clear verdict — make it now or test it first. Sample cards
                shown with illustrated examples.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {RADAR_EXAMPLES.map((item, idx) => {
              const fromX = isDesktop ? (idx === 0 ? 110 : idx === 2 ? -110 : 0) : 0;
              const fromRotate = isDesktop ? (idx === 0 ? -7 : idx === 2 ? 7 : 0) : idx === 1 ? -1.5 : 1.5;
              const fromY = idx === 1 ? 92 : 68;
              return (
                <ScrollSettleCard
                  key={item.title}
                  fromX={fromX}
                  fromY={fromY}
                  fromRotate={fromRotate}
                  fromScale={idx === 1 ? 0.84 : 0.76}
                  fromOpacity={0.15}
                  offset={['start 100%', 'start 48%']}
                  className={cn('h-full', idx === 1 && 'relative z-10')}
                >
                  <RadarCard
                    item={item}
                    ctaPath={trendsPath}
                    isAuthenticated={isAuthenticated}
                  />
                </ScrollSettleCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------- Closing CTA (with Interactive Upload Calendar) ---------------- */}
      <section className="overflow-x-clip border-t border-[#EFEAF3] bg-[#FBFAF8] py-20 lg:py-24" aria-labelledby="cta-title">
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <ScrollSettleCard
            fromY={84}
            fromScale={0.78}
            fromRotateX={10}
            fromOpacity={0.22}
            offset={['start 100%', 'start 46%']}
            className="w-full"
          >
            <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[28px] border-[1.5px] border-[#181719] bg-[#F5F2FD] p-7 shadow-[8px_8px_0_#91F5D3] sm:p-10 lg:grid-cols-12 lg:p-12">
              <Reveal x={-20} y={12} delay={0.1} duration={0.58} className="lg:col-span-7">
                <h2
                  id="cta-title"
                  className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[46px] lg:leading-[1.08]"
                >
                  <TextMaskReveal delay={0.12}>
                    Stop staring at a blank{' '}
                    <span className="relative inline-block">
                      <span className="relative z-10">upload calendar</span>
                      <ScrollUnderline className="absolute inset-x-[-2px] bottom-[3px] z-0 h-[12px] bg-[#FF98C1]/70 sm:bottom-[5px] sm:h-[14px]" />
                    </span>
                    .
                  </TextMaskReveal>
                </h2>
                <p className="mt-4 max-w-lg text-base leading-relaxed text-[#575161]">
                  Set your channel profile in a couple of minutes, ask your first question, and leave
                  with a video plan you can actually shoot this week.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to={primaryPath}
                    className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full border-[1.5px] border-[#181719] bg-[#FF98C1] px-7 text-[15px] font-bold text-[#171717] shadow-[4px_4px_0_#181719] transition-[transform,box-shadow,background-color] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#FF86B7] hover:shadow-[6px_6px_0_#181719] active:translate-x-0 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F2FD]"
                  >
                    {isAuthenticated ? 'Open my workspace' : 'Start free'}
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/insights"
                    className="inline-flex h-[52px] items-center justify-center rounded-full border-[1.5px] border-[#181719]/25 bg-white px-6 text-[15px] font-bold text-[#171717] transition-colors hover:border-[#181719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F2FD]"
                  >
                    How signals work
                  </Link>
                </div>
              </Reveal>

              <ScrollParallax
                y={[56, -24]}
                scale={[0.84, 1.02]}
                rotate={[5.5, -0.5]}
                className="mx-auto w-full max-w-[380px] lg:col-span-5 lg:max-w-none"
              >
                <MiniUploadCalendar />
              </ScrollParallax>
            </div>
          </ScrollSettleCard>
        </div>
      </section>
    </PublicLayout>
  );
};
