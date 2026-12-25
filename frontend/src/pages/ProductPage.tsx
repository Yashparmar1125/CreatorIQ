import React from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  BarChart2,
  Calendar,
  Check,
  Lightbulb,
  Minus,
  TrendingUp,
} from 'lucide-react';
import { PublicLayout } from '../components/organisms/PublicLayout';
import {
  SubpageCtaCard,
  SubpageHero,
} from '../components/marketing/SubpageChrome';
import { PRIMARY_INK_BTN, SECONDARY_INK_BTN } from '../components/marketing/subpageStyles';
import { ModulePreviewSvg } from '../components/marketing/SubpageIllustrations';
import {
  Reveal,
  ScrollSettleCard,
  TextMaskReveal,
} from '../components/marketing/motionPrimitives';
import { useIsDesktop } from '../components/marketing/useIsDesktop';
import { cn } from '../lib/utils';

const MODULES = [
  {
    icon: TrendingUp,
    kind: 'trends' as const,
    title: 'Trend Engine',
    status: 'Available now' as const,
    description:
      'A personalized Top 5 feed built from rising public YouTube uploads, niche fit, and your channel profile.',
    benefits: ['Niche-fit scoring', 'Evidence on every card', 'Feed history'],
  },
  {
    icon: Lightbulb,
    kind: 'strategy' as const,
    title: 'Strategy Briefs & Copilot',
    status: 'Available now' as const,
    description:
      'Turn any topic into titles, an opening hook, script outline, retention beats, CTA, and SEO tags in your channel voice.',
    benefits: ['Copy-ready titles', 'Timestamped outlines', 'Channel-aware tone'],
  },
  {
    icon: BarChart2,
    kind: 'analytics' as const,
    title: 'Channel Analytics',
    status: 'In development' as const,
    description:
      'Retention, traffic sources, and audience breakdown pulled through optional read-only YouTube permissions.',
    benefits: ['Retention overview', 'Traffic breakdown', 'Audience summary'],
  },
  {
    icon: Calendar,
    kind: 'planner' as const,
    title: 'Content Planner',
    status: 'In development' as const,
    description:
      'A production calendar for moving a strategy brief into a draft slot and steady publishing rhythm.',
    benefits: ['Monthly view', 'Draft slots', 'Publishing rhythm'],
  },
];

const MANUAL_VS_CREATORIQ = [
  {
    manual: 'Scroll YouTube incognito and guess which topics aren’t already crowded',
    iq: 'See small channels already beating their own average views, grouped into clean topics',
  },
  {
    manual: 'Copy titles into a blank doc and wonder if demand will hold past Friday',
    iq: 'Check a 90-day estimate with a clear uncertainty range before filming',
  },
  {
    manual: 'Re-explain your niche, format, and voice inside a generic chat prompt',
    iq: 'Start every brief with your channel context, saved ideas, and past wins ready',
  },
];

export const ProductPage: React.FC = () => {
  const isDesktop = useIsDesktop();

  return (
    <PublicLayout>
      <SubpageHero
        titleId="product-hero-title"
        titleBefore="What you can use"
        highlight="today"
        highlightColor="mint"
        description="One calm workspace for trend discovery, strategy briefs, and channel context — with upcoming features labelled honestly."
        actions={
          <>
            <Link to="/signup" className={PRIMARY_INK_BTN}>
              Start free
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/insights" className={SECONDARY_INK_BTN}>
              How signals work
            </Link>
          </>
        }
        trustItems={[
          'Trend Engine & Strategy available now',
          'Analytics & Planner in development',
          'Read-only YouTube OAuth',
        ]}
      />

      {/* Module Status Map */}
      <section
        id="how"
        className="scroll-mt-[76px] overflow-x-clip bg-white py-20 lg:py-24"
        aria-labelledby="modules-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-10 max-w-2xl">
            <h2
              id="modules-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>Four modules, honest status</TextMaskReveal>
            </h2>
            <Reveal x={-12} y={10} delay={0.08}>
              <p className="mt-3 text-base leading-relaxed text-[#575161]">
                Core research and strategy workflows are live today; deeper analytics and calendar
                views are actively being built.
              </p>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const available = mod.status === 'Available now';
              const fromX = isDesktop ? (idx % 2 === 0 ? -20 : 20) : 0;

              return (
                <ScrollSettleCard
                  key={mod.title}
                  fromX={fromX}
                  fromY={34}
                  fromScale={0.94}
                  fromOpacity={0.45}
                  offset={['start 100%', 'start 60%']}
                  className="h-full"
                >
                  <article className="flex h-full flex-col rounded-2xl border border-[#E5E0E8] bg-white p-6 shadow-[0_2px_10px_rgba(23,23,23,0.03)] transition-[border-color,box-shadow] duration-200 hover:border-[#C9BCF0] hover:shadow-[0_10px_24px_rgba(74,46,143,0.07)] sm:p-7">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#F1ECFF] text-[#4A2E8F]">
                          <Icon size={18} aria-hidden="true" />
                        </span>
                        <h3 className="text-xl font-bold tracking-tight text-[#171717]">
                          {mod.title}
                        </h3>
                      </div>

                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                          available
                            ? 'bg-[#E8FBF4] text-[#0F5C43]'
                            : 'bg-[#F2EFF4] text-[#575161]'
                        )}
                      >
                        {mod.status}
                      </span>
                    </div>

                    <div className="mt-5 overflow-hidden rounded-xl border border-[#EFEAF3]">
                      <ModulePreviewSvg kind={mod.kind} />
                    </div>

                    <p className="mt-5 text-[15px] leading-relaxed text-[#575161]">
                      {mod.description}
                    </p>

                    <ul className="mt-auto grid grid-cols-1 gap-2 border-t border-[#EFEAF3] pt-4 text-[13px] font-medium text-[#3F3A45] sm:grid-cols-3">
                      {mod.benefits.map((b) => (
                        <li key={b} className="flex items-center gap-1.5">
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

      {/* Quiet Before vs With CreatorIQ comparison */}
      <section
        className="overflow-x-clip border-y border-[#E2D8F2] bg-[#F1ECFF] py-20 lg:py-24"
        aria-labelledby="compare-workflow-heading"
      >
        <div className="mx-auto w-full max-w-[1000px] px-5 sm:px-8">
          <div className="mb-10 max-w-xl">
            <h2
              id="compare-workflow-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl"
            >
              <TextMaskReveal>Manual research vs. CreatorIQ</TextMaskReveal>
            </h2>
          </div>

          <ScrollSettleCard fromY={34} fromScale={0.95} fromOpacity={0.45}>
            <div className="overflow-hidden rounded-2xl border border-[#D8D1DF] bg-white">
              <div className="grid grid-cols-1 border-b border-[#EFEAF3] bg-[#FBFAF8] px-6 py-3 text-xs font-bold uppercase tracking-wider sm:grid-cols-2">
                <span className="text-[#6B6573]">Doing it manually</span>
                <span className="hidden text-[#0F5C43] sm:block">With CreatorIQ</span>
              </div>

              <div className="divide-y divide-[#EFEAF3]">
                {MANUAL_VS_CREATORIQ.map((row) => (
                  <div key={row.manual} className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2 sm:gap-8">
                    <p className="flex items-start gap-2.5 text-sm leading-relaxed text-[#625D68]">
                      <Minus size={15} className="mt-1 shrink-0 text-[#9B94A5]" aria-hidden="true" />
                      <span>{row.manual}</span>
                    </p>
                    <p className="flex items-start gap-2.5 text-sm font-medium leading-relaxed text-[#171717]">
                      <Check size={15} className="mt-1 shrink-0 text-[#167A59]" aria-hidden="true" />
                      <span>{row.iq}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </ScrollSettleCard>
        </div>
      </section>

      <SubpageCtaCard
        titleId="product-cta-title"
        titleBefore="Try it on your"
        highlight="own channel"
        description="Set your niche in a couple of minutes and get your first personalized Top 5 feed free."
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
      />
    </PublicLayout>
  );
};
