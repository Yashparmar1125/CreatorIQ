import React, { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BarChart3, Globe, Shield, TrendingUp, Zap } from 'lucide-react';
import { PublicLayout } from '../components/organisms/PublicLayout';
import {
  SubpageCtaCard,
  SubpageHero,
} from '../components/marketing/SubpageChrome';
import { PRIMARY_INK_BTN, SECONDARY_INK_BTN } from '../components/marketing/subpageStyles';
import {
  SignalMiniChart,
  type SignalMiniKind,
} from '../components/marketing/SubpageIllustrations';
import {
  Reveal,
  ScrollSettleCard,
  TextMaskReveal,
} from '../components/marketing/motionPrimitives';
import { useIsDesktop } from '../components/marketing/useIsDesktop';
import { EASE_PAPER, SPRING_PILL } from '../components/marketing/motionTokens';
import { cn } from '../lib/utils';

const STEPS = [
  {
    id: 'collect',
    num: '01',
    icon: Globe,
    mini: 'small-wins' as SignalMiniKind,
    title: 'Collect public uploads',
    body: 'Recent public videos are gathered for each concept, along with views, engagement and subscriber counts. No private viewer data is used for discovery.',
    detail: 'Sample input: views, likes, comments, publish time, and channel subscriber count.',
  },
  {
    id: 'filter',
    num: '02',
    icon: BarChart3,
    mini: 'stability' as SignalMiniKind,
    title: 'Filter before ranking',
    body: 'Uploads pass duration, language and relevance checks. A concept only reaches the feed when enough verified videos support it.',
    detail: 'Thin or noisy topics stay out of your shortlist instead of padding it to five.',
  },
  {
    id: 'measure',
    num: '03',
    icon: TrendingUp,
    mini: 'reach' as SignalMiniKind,
    title: 'Measure against channel size',
    body: 'A video is compared with the size of the channel that published it. That reach ratio shows whether a topic is travelling beyond its usual audience.',
    detail: 'Above 1× indicates views beat the channel’s own subscriber baseline.',
  },
  {
    id: 'rank',
    num: '04',
    icon: Zap,
    mini: 'forecast' as SignalMiniKind,
    title: 'Rank and explain',
    body: 'Niche fit, momentum, geography and format are combined into an opportunity score. The evidence behind the score stays visible on the card and detail page.',
    detail: 'Forecasts always render alongside lower and upper uncertainty bounds.',
  },
] as const;

const SIGNALS: {
  title: string;
  mini: SignalMiniKind;
  accent: string;
  body: string;
  caveat: string;
}[] = [
  {
    title: 'Reach ratio',
    mini: 'reach',
    accent: '#91F5D3',
    body: 'Views divided by subscribers for a tracked upload. Above 1× means the video reached beyond the channel’s own audience.',
    caveat: 'A median, not a guarantee for your channel.',
  },
  {
    title: 'Interaction density',
    mini: 'interaction',
    accent: '#FF98C1',
    body: 'Likes plus comments divided by views. Useful for spotting engagement, not for ranking raw popularity.',
    caveat: 'Different niches have different baselines.',
  },
  {
    title: 'Small-channel wins',
    mini: 'small-wins',
    accent: '#D9CEF5',
    body: 'The number of tracked uploads that beat their channel baseline from smaller channels in the concept.',
    caveat: 'A signal of openness, not a promise of virality.',
  },
  {
    title: 'Stability',
    mini: 'stability',
    accent: '#C9BCF0',
    body: 'How consistent the concept’s performance is across tracked uploads.',
    caveat: 'Shown only when enough uploads exist to measure it.',
  },
  {
    title: 'Saturation',
    mini: 'saturation',
    accent: '#91F5D3',
    body: 'How crowded the topic already is. Lower saturation means more room for a distinct angle.',
    caveat: 'Crowded topics can still work with a better angle.',
  },
  {
    title: 'Forecast band',
    mini: 'forecast',
    accent: '#FF98C1',
    body: 'A time-series projection with lower and upper bounds, using the measured daily series.',
    caveat: 'A projection is not a guarantee of future views.',
  },
];

const PRINCIPLES = [
  {
    icon: Shield,
    accent: '#91F5D3',
    title: 'Evidence first',
    body: 'Every recommendation shows the measured signals behind it. Generated text is labelled as generated.',
  },
  {
    icon: TrendingUp,
    accent: '#D9CEF5',
    title: 'Honest uncertainty',
    body: 'Forecasts appear with their bounds. Missing data is shown as missing, never filled with a guess.',
  },
  {
    icon: Zap,
    accent: '#FF98C1',
    title: 'Built for decisions',
    body: 'The product ends in a next step: save the trend, open the detail, or generate a strategy brief.',
  },
];

export const InsightsPage: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const [activeStepId, setActiveStepId] = useState<(typeof STEPS)[number]['id']>('collect');

  const activeStep = STEPS.find((s) => s.id === activeStepId) ?? STEPS[0];
  const ActiveIcon = activeStep.icon;

  return (
    <PublicLayout>
      <SubpageHero
        titleId="insights-hero-title"
        titleBefore="How CreatorIQ"
        highlight="reads a trend"
        highlightColor="pink"
        description="The signals behind a recommendation, what each one means, and what it does not mean."
        actions={
          <>
            <a href="#signals-dictionary" className={PRIMARY_INK_BTN}>
              Explore the 6 signals
              <ArrowRight size={16} aria-hidden="true" />
            </a>
            <Link to="/model-performance" className={SECONDARY_INK_BTN}>
              Model metrics
            </Link>
          </>
        }
        trustItems={[
          'Public YouTube signals only for discovery',
          'Missing data stays missing',
          'Forecasts show uncertainty bands',
        ]}
      />

      {/* Interactive 4-Step Pipeline */}
      <section
        className="overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
        aria-labelledby="pipeline-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-10 max-w-2xl">
            <h2
              id="pipeline-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>From public uploads to an opportunity</TextMaskReveal>
            </h2>
            <Reveal x={-16} y={12} delay={0.1}>
              <p className="mt-3 text-base leading-relaxed text-[#575161]">
                Four steps happen before a trend reaches your shortlist. Select any step to inspect
                the signal transform.
              </p>
            </Reveal>
          </div>

          <ScrollSettleCard fromY={48} fromScale={0.9} fromOpacity={0.28}>
            <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#181719] bg-white shadow-[7px_7px_0_#D9CEF5]">
              {/* Sliding step tab bar */}
              <div
                role="tablist"
                aria-label="Trend pipeline steps"
                className="grid grid-cols-2 border-b border-[#EFEAF3] bg-[#FBFAF8] p-2 sm:grid-cols-4"
              >
                {STEPS.map((step) => {
                  const selected = step.id === activeStep.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveStepId(step.id)}
                      className={cn(
                        'relative cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                        selected ? 'text-[#171717]' : 'text-[#625D68] hover:text-[#171717]'
                      )}
                    >
                      {selected && !prefersReducedMotion && (
                        <motion.span
                          layoutId="insights-pipeline-tab"
                          transition={SPRING_PILL}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-xl border-[1.5px] border-[#181719] bg-white shadow-[2px_2px_0_#91F5D3]"
                        />
                      )}
                      {selected && prefersReducedMotion && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-xl border-[1.5px] border-[#181719] bg-white shadow-[2px_2px_0_#91F5D3]"
                        />
                      )}
                      <span className="relative z-10 block font-mono text-[11px] font-bold text-[#4A2E8F]">
                        {step.num}
                      </span>
                      <span className="relative z-10 mt-0.5 block text-xs font-bold sm:text-[13px]">
                        {step.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active step visual + copy */}
              <div className="p-6 sm:p-8">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStep.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.24, ease: EASE_PAPER }}
                    className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-6">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[#181719] bg-[#F1ECFF] text-[#4A2E8F]">
                        <ActiveIcon size={20} aria-hidden="true" />
                      </span>
                      <h3 className="mt-4 text-2xl font-bold tracking-tight text-[#171717]">
                        {activeStep.num}. {activeStep.title}
                      </h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-[#575161]">
                        {activeStep.body}
                      </p>
                      <p className="mt-4 inline-flex rounded-lg border border-[#CBEEDF] bg-[#EBFDF6] px-3 py-2 text-xs font-semibold text-[#17453A]">
                        {activeStep.detail}
                      </p>
                    </div>

                    <div className="rounded-2xl border-[1.5px] border-[#181719] bg-[#FBFAF8] p-4 shadow-[4px_4px_0_#F1ECFF] lg:col-span-6">
                      <SignalMiniChart kind={activeStep.mini} />
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </ScrollSettleCard>
        </div>
      </section>

      {/* Signal Dictionary — Lavender Band */}
      <section
        id="signals-dictionary"
        className="scroll-mt-[76px] overflow-x-clip border-y border-[#E2D8F2] bg-[#F1ECFF] py-20 lg:py-24"
        aria-labelledby="dictionary-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-12 max-w-2xl">
            <h2
              id="dictionary-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>What the signals mean</TextMaskReveal>
            </h2>
            <Reveal x={-16} y={12} delay={0.1}>
              <p className="mt-3 text-base leading-relaxed text-[#575161]">
                Each term below matches a value shown in the product — illustrated with flat visual
                diagrams.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {SIGNALS.map((signal, idx) => {
              const col = idx % 3;
              const fromX = isDesktop ? (col === 0 ? -36 : col === 2 ? 36 : 0) : 0;
              const fromRotate = isDesktop ? (col === 0 ? -2.2 : col === 2 ? 2.2 : 0) : 0;
              return (
                <ScrollSettleCard
                  key={signal.title}
                  fromX={fromX}
                  fromY={col === 1 ? 66 : 48}
                  fromRotate={fromRotate}
                  fromScale={0.86}
                  fromOpacity={0.22}
                  offset={['start 100%', 'start 52%']}
                  className="h-full"
                >
                  <article
                    style={{ boxShadow: `5px 5px 0 ${signal.accent}` }}
                    className="flex h-full flex-col rounded-2xl border-[1.5px] border-[#181719] bg-white p-6 transition-transform duration-200 hover:-translate-y-1"
                  >
                    <div className="overflow-hidden rounded-xl border border-[#E5E0E8]">
                      <SignalMiniChart kind={signal.mini} />
                    </div>
                    <h3 className="mt-5 text-lg font-bold tracking-tight text-[#171717]">
                      {signal.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#575161]">{signal.body}</p>
                    <p className="mt-auto border-t border-[#EFEAF3] pt-3.5 text-xs font-medium text-[#6B6573]">
                      {signal.caveat}
                    </p>
                  </article>
                </ScrollSettleCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Editorial Principles */}
      <section
        className="overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
        aria-labelledby="editorial-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <h2
            id="editorial-heading"
            className="mb-12 text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
          >
            <TextMaskReveal>Our editorial principles</TextMaskReveal>
          </h2>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PRINCIPLES.map((p, idx) => {
              const Icon = p.icon;
              const fromX = isDesktop ? (idx === 0 ? 64 : idx === 2 ? -64 : 0) : 0;
              const fromRotate = isDesktop ? (idx === 0 ? -3.5 : idx === 2 ? 3.5 : 0) : 0;
              return (
                <ScrollSettleCard
                  key={p.title}
                  fromX={fromX}
                  fromY={idx === 1 ? 62 : 44}
                  fromRotate={fromRotate}
                  fromScale={0.85}
                  fromOpacity={0.22}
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
        titleId="insights-cta-title"
        titleBefore="Put the evidence"
        highlight="to work"
        description="Open your own shortlist and see which signals are strongest for your niche."
        actions={
          <>
            <Link to="/signup" className={PRIMARY_INK_BTN}>
              Get started free
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/model-performance" className={SECONDARY_INK_BTN}>
              Model performance
            </Link>
          </>
        }
        visual={
          <div className="rounded-2xl border-[1.5px] border-[#181719] bg-white p-5 shadow-[6px_6px_0_#FF98C1]">
            <div className="mb-3 flex items-center justify-between text-xs font-bold">
              <span className="text-[#171717]">Forecast band preview</span>
              <span className="font-mono text-[#4A2E8F]">Sample</span>
            </div>
            <SignalMiniChart kind="forecast" />
          </div>
        }
      />
    </PublicLayout>
  );
};
