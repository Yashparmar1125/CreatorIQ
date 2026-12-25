import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, Shield, TrendingUp, Zap } from 'lucide-react';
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

const PIPELINE_STEPS = [
  {
    num: '01',
    title: 'Gather public uploads',
    summary: 'Views, engagement, publish date, and subscriber count — zero private viewer data.',
  },
  {
    num: '02',
    title: 'Filter out noise',
    summary: 'Removes off-language, thin, or mismatched videos before anything is scored.',
  },
  {
    num: '03',
    title: 'Adjust for channel size',
    summary: 'Compares each upload to its own channel size so small breakouts surface.',
  },
  {
    num: '04',
    title: 'Explain the pick',
    summary: 'Shows the measured signals next to any forecast range or generated idea.',
  },
];

const SIGNALS: {
  title: string;
  mini: SignalMiniKind;
  body: string;
  notMeaning: string;
}[] = [
  {
    title: 'Reach ratio',
    mini: 'reach',
    body: 'Views divided by subscribers. Above 1× means a video travelled beyond the channel’s own audience.',
    notMeaning: 'Not a guarantee for your channel.',
  },
  {
    title: 'Interaction density',
    mini: 'interaction',
    body: 'Likes plus comments divided by views — spots genuine response instead of raw clickbait.',
    notMeaning: 'Not comparable across unrelated niches.',
  },
  {
    title: 'Small-channel wins',
    mini: 'small-wins',
    body: 'How many smaller channels beat their own baseline on this exact topic recently.',
    notMeaning: 'Not a promise of viral views.',
  },
  {
    title: 'Stability',
    mini: 'stability',
    body: 'How consistently videos perform across the topic instead of relying on one lucky hit.',
    notMeaning: 'Hidden when too few uploads exist.',
  },
  {
    title: 'Saturation',
    mini: 'saturation',
    body: 'How crowded the topic already feels. Lower saturation leaves more room for a fresh angle.',
    notMeaning: 'Crowded topics can still win with a better hook.',
  },
  {
    title: 'Forecast band',
    mini: 'forecast',
    body: 'A time-series estimate with lower and upper bounds drawn from measured daily history.',
    notMeaning: 'An estimate range, never a guarantee.',
  },
];

const PRINCIPLES = [
  {
    icon: Shield,
    title: 'Evidence first',
    body: 'Measured signals always stay separate from generated writing.',
  },
  {
    icon: TrendingUp,
    title: 'Honest uncertainty',
    body: 'Forecasts include bounds; missing data stays blank instead of guessed.',
  },
  {
    icon: Zap,
    title: 'Built for action',
    body: 'Every signal leads to a simple next step: save, inspect, or brief.',
  },
];

export const InsightsPage: React.FC = () => {
  const isDesktop = useIsDesktop();

  return (
    <PublicLayout>
      <SubpageHero
        titleId="insights-hero-title"
        titleBefore="How CreatorIQ"
        highlight="reads a trend"
        highlightColor="pink"
        description="Plain-English definitions of every signal we show — plus what each number does not claim."
        actions={
          <>
            <a href="#signals-dictionary" className={PRIMARY_INK_BTN}>
              Jump to the 6 signals
              <ArrowRight size={16} aria-hidden="true" />
            </a>
            <Link to="/model-performance" className={SECONDARY_INK_BTN}>
              Model metrics
            </Link>
          </>
        }
        trustItems={[
          'Public YouTube signals only',
          'Missing data stays missing',
          'Estimates always show bounds',
        ]}
      />

      {/* Compact 4-Step Horizontal Flow (Zero Repeated Diagrams) */}
      <section
        className="overflow-x-clip border-b border-[#EFEAF3] bg-white py-14 lg:py-16"
        aria-labelledby="pipeline-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <h2 id="pipeline-heading" className="text-lg font-bold tracking-tight text-[#171717]">
            Before a topic reaches your feed
          </h2>
          <ol className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STEPS.map((step, idx) => (
              <Reveal key={step.num} delay={idx * 0.05} y={14}>
                <li className="flex h-full flex-col border-t-2 border-[#D9CEF5] pt-4">
                  <span className="font-mono text-xs font-bold text-[#4A2E8F]">{step.num}</span>
                  <h3 className="mt-1.5 text-base font-bold text-[#171717]">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#625D68]">{step.summary}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Signal Dictionary — Each mini-SVG appears ONCE */}
      <section
        id="signals-dictionary"
        className="scroll-mt-[76px] overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
        aria-labelledby="dictionary-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-10 max-w-2xl">
            <h2
              id="dictionary-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>What each signal means</TextMaskReveal>
            </h2>
            <Reveal x={-12} y={10} delay={0.08}>
              <p className="mt-3 text-base leading-relaxed text-[#575161]">
                Six signals you will see on trend cards and detail pages — written without jargon.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {SIGNALS.map((signal, idx) => {
              const col = idx % 3;
              const fromX = isDesktop ? (col === 0 ? -18 : col === 2 ? 18 : 0) : 0;
              return (
                <ScrollSettleCard
                  key={signal.title}
                  fromX={fromX}
                  fromY={32}
                  fromScale={0.94}
                  fromOpacity={0.45}
                  offset={['start 100%', 'start 60%']}
                  className="h-full"
                >
                  <article className="flex h-full flex-col rounded-2xl border border-[#E5E0E8] bg-white p-5 shadow-[0_2px_10px_rgba(23,23,23,0.03)] transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#C9BCF0]">
                    <div className="overflow-hidden rounded-xl border border-[#EFEAF3]">
                      <SignalMiniChart kind={signal.mini} />
                    </div>
                    <h3 className="mt-4 text-lg font-bold tracking-tight text-[#171717]">
                      {signal.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#575161]">{signal.body}</p>
                    <p className="mt-auto border-t border-[#EFEAF3] pt-3 text-xs font-medium text-[#6B6573]">
                      <strong className="text-[#171717]">Does not mean:</strong> {signal.notMeaning}
                    </p>
                  </article>
                </ScrollSettleCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Editorial Principles Row */}
      <section
        className="overflow-x-clip border-t border-[#E2D8F2] bg-[#F1ECFF] py-14 lg:py-16"
        aria-labelledby="editorial-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <h2 id="editorial-heading" className="text-lg font-bold tracking-tight text-[#171717]">
            Our editorial principles
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {PRINCIPLES.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.title} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#4A2E8F]">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#171717]">{p.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#575161]">{p.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <SubpageCtaCard
        titleId="insights-cta-title"
        titleBefore="Put the evidence"
        highlight="to work"
        description="Open your shortlist and see which signals stand out in your niche right now."
        actions={
          <>
            <Link to="/signup" className={PRIMARY_INK_BTN}>
              Get started free
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/model-performance" className={SECONDARY_INK_BTN}>
              Inspect model metrics
            </Link>
          </>
        }
      />
    </PublicLayout>
  );
};
