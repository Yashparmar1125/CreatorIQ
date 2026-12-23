import React from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../stores/useAuthStore';
import { PublicLayout } from '../components/organisms/PublicLayout';
import { HeroLivingRibbons } from '../components/marketing/HeroLivingRibbons';
import { HeroProductStage } from '../components/marketing/HeroProductStage';
import { WorkflowShowcase } from '../components/marketing/WorkflowShowcase';
import { CapabilitiesBento } from '../components/marketing/CapabilitiesBento';
import { EditorialThumbnail, type EditorialThumbKind } from '../components/marketing/EditorialThumbnails';
import { MiniUploadCalendar } from '../components/marketing/MiniUploadCalendar';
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
          <span className="font-mono font-bold text-[#171717]">{item.fit}/100 fit</span>
        </div>

        <h3 className="mt-1.5 text-lg font-bold leading-snug tracking-tight text-[#171717]">
          {item.title}
        </h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#625D68]">{item.why}</p>

        {/* Compact measured -> projected sparkline */}
        <div className="my-4 rounded-xl border border-[#ECE6F0] bg-[#FBFAF8] px-3 py-2">
          <svg
            viewBox="0 0 344 66"
            className="h-auto w-full"
            role="img"
            aria-label={`Sample measured trend and forecast band for ${item.title}`}
          >
            <path d={item.bandPath} fill="#FFE4EE" />
            <line x1="214" y1="4" x2="214" y2="62" stroke="#181719" strokeOpacity="0.25" strokeDasharray="3 3" />
            <path d={item.historyPath} fill="none" stroke="#7C5CD6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={item.forecastPath} fill="none" stroke="#E0548A" strokeWidth="2.4" strokeDasharray="5 4" strokeLinecap="round" />
            <circle cx={item.endPoint.x} cy={item.endPoint.y} r="3.5" fill="#E0548A" stroke="#FFFFFF" strokeWidth="1.2" />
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
  const primaryPath = isAuthenticated ? '/app/dashboard' : '/signup';
  const trendsPath = isAuthenticated ? '/app/trends' : '/signup';

  const fadeUp = (delay: number) => ({
    initial: prefersReducedMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] as const },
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
          <motion.h1
            id="hero-title"
            {...fadeUp(0)}
            className="mx-auto max-w-[17ch] text-balance font-cal-sans text-[42px] font-bold leading-[1.05] tracking-tight text-[#171717] sm:text-5xl lg:text-[64px]"
          >
            Plan your next YouTube video with{' '}
            <span className="relative inline-block whitespace-nowrap">
              <span className="relative z-10">real data</span>
              <span
                aria-hidden="true"
                className="absolute inset-x-[-3px] bottom-[4px] z-0 h-[14px] -rotate-1 rounded-sm bg-[#91F5D3] sm:bottom-[6px] sm:h-[18px]"
              />
            </span>
            .
          </motion.h1>

          <motion.p
            {...fadeUp(0.08)}
            className="mx-auto mt-5 max-w-[56ch] text-base leading-relaxed text-[#575161] sm:text-lg"
          >
            Ask what to film next. CreatorIQ checks live YouTube uploads, smaller channels breaking
            out, and your own channel — then drops the brief straight into Docs, Notion, or
            Calendar.
          </motion.p>

          <motion.div
            {...fadeUp(0.14)}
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
            {...fadeUp(0.2)}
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

          {/* Flush Folder-Tabbed Interactive Product Workspace */}
          <HeroProductStage />
        </div>
      </section>

      {/* ---------------- Connected Tools Strip ---------------- */}
      <section className="border-t border-[#EFEAF3] bg-white py-12" aria-labelledby="connectors-title">
        <div className="mx-auto flex w-full max-w-[1180px] flex-col items-start justify-between gap-6 px-5 sm:px-8 lg:flex-row lg:items-center">
          <div className="max-w-xs">
            <h2 id="connectors-title" className="text-lg font-bold tracking-tight text-[#171717]">
              Plugs into your studio stack
            </h2>
            <p className="mt-1 text-sm text-[#625D68]">
              Connect only what you want. Disconnect anytime.
            </p>
          </div>
          <ul className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-4">
            {CONNECTOR_OPTIONS.map((c) => {
              const Icon = c.icon;
              return (
                <li
                  key={c.id}
                  className="flex items-center gap-3 rounded-2xl border border-[#E5E0E8] bg-[#FBFAF8] px-3.5 py-3 lg:w-[216px]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E0E8] bg-white p-1.5">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#171717]">{c.shortLabel}</p>
                    <p className="truncate text-[11px] text-[#625D68]">{c.label}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ---------------- Lively 3-Step Story (with hero-desk.jpg Illustration) ---------------- */}
      <WorkflowShowcase />

      {/* ---------------- Tactile Bento Capabilities ---------------- */}
      <CapabilitiesBento />

      {/* ---------------- Trends Radar (Editorial SVG Illustrations) ---------------- */}
      <section className="border-t border-[#EFEAF3] bg-white py-20 lg:py-24" aria-labelledby="radar-title">
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2
                id="radar-title"
                className="max-w-xl text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
              >
                Prefer to browse? Check the ranked radar.
              </h2>
            </div>
            <p className="max-w-[400px] text-sm leading-relaxed text-[#625D68]">
              Every topic comes with a clear verdict — make it now or test it first. Sample cards
              shown with illustrated examples.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {RADAR_EXAMPLES.map((item) => (
              <RadarCard
                key={item.title}
                item={item}
                ctaPath={trendsPath}
                isAuthenticated={isAuthenticated}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- Closing CTA (with cta-workflow.jpg Illustration) ---------------- */}
      <section className="border-t border-[#EFEAF3] bg-[#FBFAF8] py-20 lg:py-24" aria-labelledby="cta-title">
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[28px] border-[1.5px] border-[#181719] bg-[#F5F2FD] p-7 shadow-[8px_8px_0_#91F5D3] sm:p-10 lg:grid-cols-12 lg:p-12">
            <div className="lg:col-span-7">
              <h2
                id="cta-title"
                className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[46px] lg:leading-[1.08]"
              >
                Stop staring at a blank{' '}
                <span className="relative inline-block">
                  <span className="relative z-10">upload calendar</span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-[-2px] bottom-[3px] z-0 h-[12px] bg-[#FF98C1]/65 sm:bottom-[5px] sm:h-[14px]"
                  />
                </span>
                .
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
            </div>

            <div className="mx-auto w-full max-w-[380px] lg:col-span-5 lg:max-w-none">
              <MiniUploadCalendar />
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
