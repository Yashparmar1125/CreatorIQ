import React from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../stores/useAuthStore';
import { PublicLayout } from '../components/organisms/PublicLayout';
import { HeroLivingRibbons } from '../components/marketing/HeroLivingRibbons';
import { HeroProductStage } from '../components/marketing/HeroProductStage';
import { CreatorWorkflowBeam } from '../components/marketing/CreatorWorkflowBeam';
import { WorkflowShowcase } from '../components/marketing/WorkflowShowcase';
import { CapabilitiesBento } from '../components/marketing/CapabilitiesBento';
import {
  EditorialThumbnail,
  type EditorialThumbKind,
} from '../components/marketing/EditorialThumbnails';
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
import { EASE_PAPER } from '../components/marketing/motionTokens';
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
}

const RADAR_EXAMPLES: RadarExample[] = [
  {
    thumb: 'desk',
    duration: '09:18',
    verdict: 'Make it now',
    niche: 'Productivity & Setup',
    title: '6-month budget desk follow-ups',
    why: 'Honest durability updates are outperforming fresh unboxing videos among smaller channels.',
    fit: 84,
    channel: 'Dev Patel',
    initials: 'DP',
    avatarBg: '#F1ECFF',
    reach: '1.9×',
  },
  {
    thumb: 'career',
    duration: '08:52',
    verdict: 'Test first',
    niche: 'Career & Design',
    title: 'Portfolio teardowns that get interviews',
    why: 'Strong engagement, though crowded — test a tight niche angle or Short first.',
    fit: 71,
    channel: 'Priya Nair',
    initials: 'PN',
    avatarBg: '#E8FBF4',
    reach: '1.6×',
  },
  {
    thumb: 'editing',
    duration: '14:05',
    verdict: 'Make it now',
    niche: 'Creator Gear',
    title: 'Offline AI editing benchmarks',
    why: 'Steady search interest with few head-to-head export tests published recently.',
    fit: 82,
    channel: 'Rohan Mehta',
    initials: 'RM',
    avatarBg: '#FFE9F2',
    reach: '2.8×',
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
  const positive = item.verdict === 'Make it now';

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E5E0E8] bg-white shadow-[0_2px_10px_rgba(23,23,23,0.03)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[#C9BCF0] hover:shadow-[0_10px_24px_rgba(74,46,143,0.08)]">
      <div className="relative aspect-video overflow-hidden border-b border-[#EFEAF3]">
        <EditorialThumbnail
          kind={item.thumb}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span
          className={cn(
            'absolute left-3 top-3 rounded-md border border-[#181719]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#171717]',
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

        <h3 className="mt-2 text-lg font-bold leading-snug tracking-tight text-[#171717]">
          {item.title}
        </h3>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#625D68]">{item.why}</p>

        <div className="mt-auto flex items-center justify-between border-t border-[#EFEAF3] pt-4 text-xs">
          <span className="inline-flex items-center gap-2 text-[#625D68]">
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#181719]/15 text-[9px] font-bold text-[#171717]"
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
    initial: prefersReducedMotion ? false : { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay, ease: EASE_PAPER },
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
          <ScrollParallax
            y={[0, -52]}
            scale={[1, 0.94]}
            opacity={[1, 0.2]}
            offset={['start start', 'end start']}
            className="flex w-full flex-col items-center"
          >
            <h1
              id="hero-title"
              className="mx-auto max-w-[17ch] text-balance font-cal-sans text-[42px] font-bold leading-[1.05] tracking-tight text-[#171717] sm:text-5xl lg:text-[64px]"
            >
              <TextMaskReveal onMount duration={0.64}>
                Plan your next YouTube video with{' '}
                <span className="relative inline-block whitespace-nowrap">
                  <span className="relative z-10">real data</span>
                  <HighlightSweep
                    onMount
                    delay={0.44}
                    className="absolute inset-x-[-3px] bottom-[4px] z-0 h-[14px] -rotate-1 rounded-sm bg-[#91F5D3] sm:bottom-[6px] sm:h-[18px]"
                  />
                </span>
                .
              </TextMaskReveal>
            </h1>

            <motion.p
              {...fadeUp(0.16)}
              className="mx-auto mt-5 max-w-[54ch] text-base leading-relaxed text-[#575161] sm:text-lg"
            >
              Ask what to film next. CreatorIQ checks rising uploads, smaller channels breaking out,
              and your own channel — then turns the best idea into a ready brief.
            </motion.p>

            <motion.div
              {...fadeUp(0.24)}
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
              {...fadeUp(0.32)}
              className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#625D68]"
            >
              {[
                'Optional read-only YouTube link',
                'Forecasts always include a range',
                'First Top 5 feed free',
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

      {/* ---------------- Single Unified Flow (Replaces Duplicate Connectors + Beam) ---------------- */}
      <section
        className="overflow-x-clip border-t border-[#EFEAF3] bg-white py-16 lg:py-20"
        aria-labelledby="connectors-title"
      >
        <div className="mx-auto grid w-full max-w-[1180px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12">
          <Reveal x={-16} y={12} className="lg:col-span-5">
            <h2
              id="connectors-title"
              className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:leading-[1.12]"
            >
              <TextMaskReveal>Connect once. Work in the tools you already use.</TextMaskReveal>
            </h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[#575161]">
              Signals flow in from YouTube and niche data; finished briefs land straight in Google
              Docs, Notion, or Calendar. Disconnect anytime.
            </p>
          </Reveal>

          <ScrollSettleCard
            fromX={isDesktop ? 24 : 0}
            fromY={32}
            fromScale={0.94}
            fromOpacity={0.45}
            offset={['start 100%', 'start 58%']}
            className="lg:col-span-7"
          >
            <CreatorWorkflowBeam />
          </ScrollSettleCard>
        </div>
      </section>

      {/* ---------------- Simplified Pinned 3-Step Story ---------------- */}
      <WorkflowShowcase />

      {/* ---------------- Focused 4-Card Proof Bento ---------------- */}
      <CapabilitiesBento />

      {/* ---------------- Clean Trends Radar (No Duplicate Sparklines) ---------------- */}
      <section
        id="radar"
        className="scroll-mt-[76px] overflow-x-clip border-t border-[#EFEAF3] bg-white py-20 lg:py-24"
        aria-labelledby="radar-title"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h2
              id="radar-title"
              className="max-w-xl text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>Prefer to browse? Check the ranked radar.</TextMaskReveal>
            </h2>
            <Reveal x={14} y={10} delay={0.08}>
              <p className="max-w-[380px] text-sm leading-relaxed text-[#625D68]">
                Every topic carries a plain verdict — make it now or test it first. Sample cards
                shown below.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {RADAR_EXAMPLES.map((item, idx) => {
              const fromX = isDesktop ? (idx === 0 ? 32 : idx === 2 ? -32 : 0) : 0;
              const fromRotate = isDesktop ? (idx === 0 ? -1.8 : idx === 2 ? 1.8 : 0) : 0;
              return (
                <ScrollSettleCard
                  key={item.title}
                  fromX={fromX}
                  fromY={idx === 1 ? 44 : 32}
                  fromRotate={fromRotate}
                  fromScale={0.93}
                  fromOpacity={0.45}
                  offset={['start 100%', 'start 58%']}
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
      <section
        className="overflow-x-clip border-t border-[#EFEAF3] bg-[#FBFAF8] py-20 lg:py-24"
        aria-labelledby="cta-title"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <ScrollSettleCard
            fromY={42}
            fromScale={0.93}
            fromRotateX={6}
            fromOpacity={0.45}
            offset={['start 100%', 'start 56%']}
            className="w-full"
          >
            <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[28px] border-[1.5px] border-[#181719] bg-[#F5F2FD] p-7 shadow-[8px_8px_0_#91F5D3] sm:p-10 lg:grid-cols-12 lg:p-12">
              <Reveal x={-16} y={10} delay={0.08} duration={0.52} className="lg:col-span-7">
                <h2
                  id="cta-title"
                  className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[46px] lg:leading-[1.08]"
                >
                  <TextMaskReveal delay={0.1}>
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
                  with a video plan you can shoot this week.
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
                y={[28, -14]}
                scale={[0.93, 1.01]}
                rotate={[2.2, -0.4]}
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
