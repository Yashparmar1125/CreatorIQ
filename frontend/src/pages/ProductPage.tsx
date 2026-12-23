import React, { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BarChart2,
  Calendar,
  Check,
  Lightbulb,
  Shield,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { PublicLayout } from '../components/organisms/PublicLayout';
import {
  SubpageCtaCard,
  SubpageHero,
} from '../components/marketing/SubpageChrome';
import { PRIMARY_INK_BTN, SECONDARY_INK_BTN } from '../components/marketing/subpageStyles';
import { ModulePreviewSvg } from '../components/marketing/SubpageIllustrations';
import { CreatorWorkflowBeam } from '../components/marketing/CreatorWorkflowBeam';
import { EditorialThumbnail } from '../components/marketing/EditorialThumbnails';
import {
  Reveal,
  ScrollSettleCard,
  TextMaskReveal,
} from '../components/marketing/motionPrimitives';
import { useIsDesktop } from '../components/marketing/useIsDesktop';
import { EASE_PAPER, SPRING_PILL } from '../components/marketing/motionTokens';
import { cn } from '../lib/utils';

const MODULES = [
  {
    icon: TrendingUp,
    kind: 'trends' as const,
    title: 'Trend Engine',
    status: 'Available' as const,
    accent: '#91F5D3',
    description:
      'A personalized Top 5 feed built from public YouTube upload signals, niche fit and your channel profile.',
    benefits: ['Niche-fit scoring', 'Evidence on every card', 'Feed history'],
  },
  {
    icon: Lightbulb,
    kind: 'strategy' as const,
    title: 'Strategy Architect',
    status: 'Available' as const,
    accent: '#FF98C1',
    description:
      'Turn a trend into titles, a hook, a script outline, retention beats, CTAs and SEO tags — grounded in your channel context.',
    benefits: ['Copy-ready titles', 'Structured script outline', 'Channel-aware tone'],
  },
  {
    icon: BarChart2,
    kind: 'analytics' as const,
    title: 'Channel analytics',
    status: 'In development' as const,
    accent: '#D9CEF5',
    description:
      'Retention, traffic sources and audience composition. YouTube analytics access depends on the permissions granted during channel connection.',
    benefits: ['Retention overview', 'Traffic breakdown', 'Audience composition'],
  },
  {
    icon: Calendar,
    kind: 'planner' as const,
    title: 'Content planner',
    status: 'In development' as const,
    accent: '#F1ECFF',
    description:
      'A production calendar for moving a strategy brief into a draft, a slot and a publishing rhythm.',
    benefits: ['Monthly view', 'Draft slots', 'Publishing rhythm'],
  },
];

const SIGNAL_SOURCES = [
  {
    id: 'velocity',
    name: 'YouTube video velocity',
    role: 'Primary',
    badgeBg: '#91F5D3',
    detail:
      'Recent public uploads ranked relative to each channel’s subscriber count, surfacing real breakouts rather than recycled keyword volume.',
  },
  {
    id: 'web',
    name: 'Web search corroboration',
    role: 'Supporting',
    badgeBg: '#F1ECFF',
    detail:
      'Checks wider search interest and recent coverage to confirm whether a topic is gathering durable attention beyond a single viral video.',
  },
  {
    id: 'profile',
    name: 'Channel profile & geography',
    role: 'Personalization',
    badgeBg: '#FFE4EE',
    detail:
      'Filters candidates against your selected niche, format, tone and target country so every shortlist stays relevant to your audience.',
  },
] as const;

const REFRESH_STEPS = [
  'Filter concepts by niche fit and quality',
  'Score by opportunity and audience geography',
  'Apply freshness so repeat feeds stay useful',
  'Add generated angles and title ideas where available',
];

const PILLARS = [
  {
    icon: Zap,
    accent: '#91F5D3',
    title: 'Real signals',
    body: 'Recommendations are built from public YouTube video momentum, not just search strings.',
  },
  {
    icon: Target,
    accent: '#D9CEF5',
    title: 'Niche-first',
    body: 'Trends are filtered against your niche and format before they are ranked for your channel.',
  },
  {
    icon: Shield,
    accent: '#FF98C1',
    title: 'Privacy-first',
    body: 'YouTube access uses OAuth. We only read what you explicitly grant.',
  },
];

export const ProductPage: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const [activeSourceId, setActiveSourceId] = useState<(typeof SIGNAL_SOURCES)[number]['id']>('velocity');

  const activeSource =
    SIGNAL_SOURCES.find((s) => s.id === activeSourceId) ?? SIGNAL_SOURCES[0];

  return (
    <PublicLayout>
      <SubpageHero
        titleId="product-hero-title"
        titleBefore="The intelligence layer for"
        highlight="YouTube creators"
        highlightColor="mint"
        description="CreatorIQ connects trend discovery, strategy and channel context — so every video starts with a signal you can inspect."
        actions={
          <>
            <Link to="/signup" className={PRIMARY_INK_BTN}>
              Start free
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/pricing" className={SECONDARY_INK_BTN}>
              See pricing
            </Link>
          </>
        }
        trustItems={[
          'Trend Engine & Strategy available now',
          'Analytics & Planner labelled honestly',
          'Read-only YouTube OAuth',
        ]}
        visual={<CreatorWorkflowBeam />}
      />

      {/* Four Modules Grid */}
      <section
        id="how"
        className="scroll-mt-[76px] overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
        aria-labelledby="modules-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-12 max-w-2xl">
            <h2
              id="modules-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>Four modules, one workflow</TextMaskReveal>
            </h2>
            <Reveal x={-16} y={12} delay={0.1}>
              <p className="mt-3 text-base leading-relaxed text-[#575161]">
                Each part answers a specific question in your content pipeline. Anything still in
                development is labelled honestly.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const available = mod.status === 'Available';
              const fromX = isDesktop ? (idx % 2 === 0 ? -42 : 42) : 0;
              const fromRotate = isDesktop ? (idx % 2 === 0 ? -2.2 : 2.2) : 0;

              return (
                <ScrollSettleCard
                  key={mod.title}
                  fromX={fromX}
                  fromY={60 + (idx % 2) * 18}
                  fromRotate={fromRotate}
                  fromScale={0.86}
                  fromOpacity={0.22}
                  offset={['start 100%', 'start 54%']}
                  className="h-full"
                >
                  <article
                    style={{ boxShadow: `6px 6px 0 ${mod.accent}` }}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border-[1.5px] border-[#181719] bg-white p-6 transition-transform duration-200 hover:-translate-y-1 sm:p-7"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl border-[1.5px] border-[#181719] bg-[#F1ECFF] text-[#4A2E8F]">
                          <Icon size={18} aria-hidden="true" />
                        </span>
                        <h3 className="text-xl font-bold tracking-tight text-[#171717]">
                          {mod.title}
                        </h3>
                      </div>

                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide',
                          available
                            ? 'border-[#181719] bg-[#91F5D3] text-[#171717]'
                            : 'border-[#D8D1DF] bg-[#F2EFF4] text-[#575161]'
                        )}
                      >
                        {mod.status}
                      </span>
                    </div>

                    <div className="mt-5 overflow-hidden rounded-xl border border-[#E5E0E8]">
                      <ModulePreviewSvg kind={mod.kind} />
                    </div>

                    <p className="mt-5 text-[15px] leading-relaxed text-[#575161]">
                      {mod.description}
                    </p>

                    <ul className="mt-auto grid grid-cols-1 gap-2 border-t border-[#EFEAF3] pt-4 text-sm text-[#3F3A45] sm:grid-cols-3">
                      {mod.benefits.map((b) => (
                        <li key={b} className="flex items-center gap-1.5 text-[13px] font-medium">
                          <Check size={14} aria-hidden="true" className="shrink-0 text-[#167A59]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                </ScrollSettleCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* How Trends Are Ranked — Lavender Band matching WorkflowShowcase */}
      <section
        className="overflow-x-clip border-y border-[#E2D8F2] bg-[#F1ECFF] py-20 lg:py-24"
        aria-labelledby="ranking-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-12 max-w-2xl">
            <h2
              id="ranking-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>How trends are ranked</TextMaskReveal>
            </h2>
            <Reveal x={-16} y={12} delay={0.1}>
              <p className="mt-3 text-base leading-relaxed text-[#575161]">
                The opportunity score combines momentum, niche fit, geography and format alignment.
                Every input comes from data the platform already has.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <ScrollSettleCard
              fromX={isDesktop ? -34 : 0}
              fromY={48}
              fromRotate={isDesktop ? -1.8 : 0}
              fromScale={0.9}
              fromOpacity={0.28}
              className="lg:col-span-7"
            >
              <article className="flex h-full flex-col rounded-2xl border-[1.5px] border-[#181719] bg-white p-6 shadow-[7px_7px_0_#D9CEF5] sm:p-7">
                <h3 className="text-xl font-bold tracking-tight text-[#171717]">Signal sources</h3>
                <p className="mt-1 text-sm text-[#625D68]">Select a source to inspect its role.</p>

                <div className="mt-5 space-y-2.5">
                  {SIGNAL_SOURCES.map((source) => {
                    const selected = source.id === activeSource.id;
                    return (
                      <button
                        key={source.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setActiveSourceId(source.id)}
                        className={cn(
                          'relative flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border-[1.5px] px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                          selected
                            ? 'border-[#181719] bg-[#FBFAF8]'
                            : 'border-[#E5E0E8] bg-white hover:border-[#C9BCF0]'
                        )}
                      >
                        <span className="text-sm font-bold text-[#171717]">{source.name}</span>
                        <span
                          style={{ backgroundColor: source.badgeBg }}
                          className="shrink-0 rounded-full border border-[#181719]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#171717]"
                        >
                          {source.role}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 min-h-[76px] rounded-xl border border-[#EFEAF3] bg-[#F6F3FF] p-4">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={activeSource.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EASE_PAPER }}
                      className="text-sm leading-relaxed text-[#3F3A45]"
                    >
                      <strong className="text-[#171717]">{activeSource.name}:</strong>{' '}
                      {activeSource.detail}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </article>
            </ScrollSettleCard>

            <ScrollSettleCard
              fromX={isDesktop ? 34 : 0}
              fromY={60}
              fromRotate={isDesktop ? 1.8 : 0}
              fromScale={0.9}
              fromOpacity={0.28}
              className="lg:col-span-5"
            >
              <article className="flex h-full flex-col rounded-2xl border-[1.5px] border-[#181719] bg-[#EBFDF6] p-6 shadow-[7px_7px_0_#91F5D3] sm:p-7">
                <h3 className="text-xl font-bold tracking-tight text-[#171717]">On every refresh</h3>
                <p className="mt-1 text-sm text-[#17453A]/90">
                  Four predictable checks run before a topic hits your shortlist.
                </p>

                <ol className="mt-6 space-y-4">
                  {REFRESH_STEPS.map((step, i) => (
                    <li key={step} className="flex items-start gap-3">
                      <motion.span
                        initial={prefersReducedMotion ? false : { scale: 0.85 }}
                        whileInView={{ scale: 1 }}
                        viewport={{ once: true, amount: 'some' }}
                        transition={{ delay: i * 0.06, ...SPRING_PILL }}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] border-[#181719] bg-white font-mono text-xs font-bold text-[#171717]"
                      >
                        {i + 1}
                      </motion.span>
                      <span className="pt-0.5 text-sm font-medium leading-relaxed text-[#17453A]">
                        {step}
                      </span>
                    </li>
                  ))}
                </ol>
              </article>
            </ScrollSettleCard>
          </div>
        </div>
      </section>

      {/* Principles Strip */}
      <section
        className="overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
        aria-labelledby="principles-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <h2
            id="principles-heading"
            className="mb-12 text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
          >
            <TextMaskReveal>Built on principles that matter</TextMaskReveal>
          </h2>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PILLARS.map((p, idx) => {
              const Icon = p.icon;
              const fromX = isDesktop ? (idx === 0 ? 70 : idx === 2 ? -70 : 0) : 0;
              const fromRotate = isDesktop ? (idx === 0 ? -4 : idx === 2 ? 4 : 0) : 0;
              return (
                <ScrollSettleCard
                  key={p.title}
                  fromX={fromX}
                  fromY={idx === 1 ? 66 : 48}
                  fromRotate={fromRotate}
                  fromScale={0.84}
                  fromOpacity={0.2}
                  offset={['start 100%', 'start 52%']}
                  className={cn('h-full', idx === 1 && 'relative z-10')}
                >
                  <article
                    style={{ boxShadow: `5px 5px 0 ${p.accent}` }}
                    className="flex h-full flex-col rounded-2xl border-[1.5px] border-[#181719] bg-white p-7 transition-transform duration-200 hover:-translate-y-1"
                  >
                    <span className="mb-5 grid h-11 w-11 place-items-center rounded-xl border-[1.5px] border-[#181719] bg-[#F1ECFF] text-[#4A2E8F]">
                      <Icon size={19} aria-hidden="true" />
                    </span>
                    <h3 className="text-xl font-bold tracking-tight text-[#171717]">{p.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#575161]">{p.body}</p>
                  </article>
                </ScrollSettleCard>
              );
            })}
          </div>
        </div>
      </section>

      <SubpageCtaCard
        titleId="product-cta-title"
        titleBefore="See it on your"
        highlight="own channel"
        description="Connect YouTube and get your first personalized trend feed in minutes."
        actions={
          <>
            <Link to="/signup" className={PRIMARY_INK_BTN}>
              Create free account
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/pricing" className={SECONDARY_INK_BTN}>
              View pricing
            </Link>
          </>
        }
        visual={
          <div className="grid grid-cols-2 gap-3 rounded-2xl border-[1.5px] border-[#181719] bg-white p-4 shadow-[6px_6px_0_#D9CEF5]">
            <div className="group overflow-hidden rounded-xl border border-[#181719]/20">
              <div className="aspect-video w-full">
                <EditorialThumbnail kind="budgeting" className="h-full w-full" />
              </div>
              <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
                Top trend · 86 fit
              </p>
            </div>
            <div className="group overflow-hidden rounded-xl border border-[#181719]/20">
              <div className="aspect-video w-full">
                <EditorialThumbnail kind="editing" className="h-full w-full" />
              </div>
              <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
                Breakout · 2.8×
              </p>
            </div>
          </div>
        }
      />
    </PublicLayout>
  );
};
