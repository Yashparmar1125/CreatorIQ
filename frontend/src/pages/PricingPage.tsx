import React, { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Crown,
  Mail,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PublicLayout } from '../components/organisms/PublicLayout';
import {
  SubpageCtaCard,
  SubpageHero,
} from '../components/marketing/SubpageChrome';
import { PRIMARY_INK_BTN, SECONDARY_INK_BTN } from '../components/marketing/subpageStyles';
import {
  Reveal,
  ScrollSettleCard,
  TextMaskReveal,
} from '../components/marketing/motionPrimitives';
import { useIsDesktop } from '../components/marketing/useIsDesktop';
import { EASE_PAPER } from '../components/marketing/motionTokens';
import { cn } from '../lib/utils';

const PLANS: {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  href: string;
  popular: boolean;
  external?: boolean;
  icon: LucideIcon;
}[] = [
  {
    name: 'Free',
    price: '$0',
    period: 'forever',
    description: 'For new creators exploring trends and building a content rhythm.',
    features: [
      '1 free trend feed on onboarding',
      '2 feed refreshes per month',
      'Browse feed history',
      'Trend detail & title ideas',
      'Basic channel profile',
    ],
    cta: 'Start free',
    href: '/signup',
    popular: false,
    icon: Zap,
  },
  {
    name: 'Pro',
    price: '$49',
    period: '/month',
    description: 'For creators publishing consistently with data-backed decisions.',
    features: [
      'Everything in Free',
      '20 feed refreshes per month',
      'Unlimited strategy briefs',
      'Priority AI enrichment',
      'Analytics and planner when released',
    ],
    cta: 'Start Pro trial',
    href: '/signup',
    popular: true,
    icon: Crown,
  },
  {
    name: 'Agency',
    price: 'Custom',
    period: '',
    description: 'For teams managing multiple creator channels and client workflows.',
    features: [
      '100+ feed refreshes per month',
      'Multi-channel management',
      'Dedicated support',
      'Custom onboarding',
      'Team permissions when available',
    ],
    cta: 'Contact sales',
    href: 'mailto:yashparmar11y@gmail.com',
    popular: false,
    external: true,
    icon: Building2,
  },
];

const FAQS = [
  {
    q: 'What counts as a feed refresh?',
    a: 'Generating a new Top 5 snapshot uses one credit. Viewing your latest feed and browsing past snapshots is free.',
  },
  {
    q: 'Do I get a feed when I sign up?',
    a: 'Yes. Your first personalized Top 5 feed is generated free when you complete onboarding.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. Cancel from your account settings and keep access until the end of your billing period.',
  },
  {
    q: 'Is there a trial for Pro?',
    a: 'New accounts can explore the Free plan fully. Pro includes a 14-day trial when billing launches.',
  },
];

const COMPARISON = [
  { feature: 'Trend feed (Top 5)', free: true, pro: true, agency: true },
  { feature: 'Monthly refreshes', free: '2', pro: '20', agency: '100+' },
  { feature: 'Feed history', free: true, pro: true, agency: true },
  { feature: 'Strategy briefs', free: 'Limited', pro: 'Unlimited', agency: 'Unlimited' },
  { feature: 'Channel analytics', free: 'In development', pro: 'In development', agency: 'In development' },
  { feature: 'Content planner', free: false, pro: 'In development', agency: 'In development' },
  { feature: 'Multi-channel', free: false, pro: false, agency: true },
];

function FeatureCell({ value }: { value: boolean | string }) {
  if (value === true) {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EBFDF6] text-[#167A59]">
        <Check size={14} aria-label="Included" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="text-[#9B94A5]" aria-label="Not included">
        —
      </span>
    );
  }
  return <span className="text-[13px] font-semibold text-[#3F3A45]">{value}</span>;
}

export const PricingPage: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const [compareOpen, setCompareOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  return (
    <PublicLayout>
      <SubpageHero
        titleId="pricing-hero-title"
        titleBefore="Plans that grow with"
        highlight="your channel"
        highlightColor="mint"
        description="Start free with a personalized trend feed. Upgrade only when you need more refreshes and strategy briefs."
        trustItems={[
          'Cancel anytime — no lock-in',
          'First Top 5 feed free on onboarding',
          'Direct human support via email',
        ]}
      />

      {/* Plan Cards — Only Pro carries the bold ink outline + offset shadow */}
      <section
        className="overflow-x-clip bg-white py-20 lg:py-24"
        aria-label="Subscription plans"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PLANS.map((plan, idx) => {
              const Icon = plan.icon;
              const fromX = isDesktop ? (idx === 0 ? 28 : idx === 2 ? -28 : 0) : 0;
              const fromRotate = isDesktop ? (idx === 0 ? -1.8 : idx === 2 ? 1.8 : 0) : 0;

              return (
                <ScrollSettleCard
                  key={plan.name}
                  fromX={fromX}
                  fromY={idx === 1 ? 42 : 30}
                  fromRotate={fromRotate}
                  fromScale={0.93}
                  fromOpacity={0.45}
                  offset={['start 100%', 'start 58%']}
                  className={cn('h-full', plan.popular && 'relative z-10')}
                >
                  <article
                    className={cn(
                      'relative flex h-full flex-col rounded-2xl bg-white p-7 transition-transform duration-200 hover:-translate-y-1',
                      plan.popular
                        ? 'border-[1.5px] border-[#181719] shadow-[7px_7px_0_#FF98C1] md:-mt-2 md:mb-2'
                        : 'border border-[#E5E0E8] shadow-[0_2px_10px_rgba(23,23,23,0.03)]'
                    )}
                  >
                    {plan.popular && (
                      <span className="absolute -top-3.5 left-6 rounded-full border-[1.5px] border-[#181719] bg-[#FF98C1] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#171717]">
                        Most popular
                      </span>
                    )}

                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'grid h-10 w-10 place-items-center rounded-xl',
                          plan.popular
                            ? 'bg-[#FFE4EE] text-[#A32458]'
                            : 'bg-[#F1ECFF] text-[#4A2E8F]'
                        )}
                      >
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <h2 className="text-lg font-bold text-[#171717]">{plan.name}</h2>
                    </div>

                    <div className="mt-5 flex items-baseline gap-1.5">
                      <strong className="font-cal-sans text-4xl font-bold tracking-tight text-[#171717]">
                        {plan.price}
                      </strong>
                      {plan.period && (
                        <span className="text-[13px] font-semibold text-[#625D68]">
                          {plan.period}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#575161]">
                      {plan.description}
                    </p>

                    <ul className="my-6 flex-1 space-y-2.5 border-t border-[#EFEAF3] pt-5">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-sm leading-normal text-[#3F3A45]"
                        >
                          <Check
                            size={15}
                            aria-hidden="true"
                            className="mt-0.5 shrink-0 text-[#167A59]"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    {plan.external ? (
                      <a href={plan.href} className={cn('w-full', SECONDARY_INK_BTN)}>
                        <Mail size={15} aria-hidden="true" />
                        {plan.cta}
                      </a>
                    ) : (
                      <Link
                        to={plan.href}
                        className={cn(
                          'w-full',
                          plan.popular ? PRIMARY_INK_BTN : SECONDARY_INK_BTN
                        )}
                      >
                        {plan.cta}
                        {plan.popular && <ArrowRight size={15} aria-hidden="true" />}
                      </Link>
                    )}
                  </article>
                </ScrollSettleCard>
              );
            })}
          </div>

          <Reveal delay={0.08} className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#E5E0E8] bg-[#FBFAF8] px-5 py-4 sm:flex-row sm:items-center">
            <p className="text-[13px] leading-relaxed text-[#575161]">
              Analytics and the content planner are still in development. Live workspaces include
              trend discovery, trend detail, strategy briefs, and channel overview.
            </p>
            <button
              type="button"
              aria-expanded={compareOpen}
              onClick={() => setCompareOpen((o) => !o)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#D8D1DF] bg-white px-4 py-2 text-xs font-bold text-[#171717] transition-colors hover:border-[#181719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
            >
              {compareOpen ? 'Hide comparison' : 'Compare all features'}
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={cn(
                  'transition-transform duration-200 motion-reduce:transition-none',
                  compareOpen && 'rotate-180'
                )}
              />
            </button>
          </Reveal>

          <AnimatePresence initial={false}>
            {compareOpen && (
              <motion.div
                key="compare-table"
                initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                transition={{ duration: 0.28, ease: EASE_PAPER }}
                className="overflow-hidden"
              >
                <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E5E0E8] bg-white">
                  <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                    <thead>
                      <tr>
                        <th
                          scope="col"
                          className="border-b border-[#EFEAF3] bg-[#FBFAF8] px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#575161]"
                        >
                          Feature
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#EFEAF3] bg-[#FBFAF8] px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-[#575161]"
                        >
                          Free
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#EFEAF3] bg-[#FFE4EE] px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-[#171717]"
                        >
                          Pro
                        </th>
                        <th
                          scope="col"
                          className="border-b border-[#EFEAF3] bg-[#FBFAF8] px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-[#575161]"
                        >
                          Agency
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARISON.map((row) => (
                        <tr key={row.feature} className="last:[&>td]:border-b-0">
                          <td className="border-b border-[#EFEAF3] px-5 py-3 font-medium text-[#171717]">
                            {row.feature}
                          </td>
                          <td className="border-b border-[#EFEAF3] px-5 py-3 text-center">
                            <FeatureCell value={row.free} />
                          </td>
                          <td className="border-b border-[#EFEAF3] bg-[#FFF8FB] px-5 py-3 text-center">
                            <FeatureCell value={row.pro} />
                          </td>
                          <td className="border-b border-[#EFEAF3] px-5 py-3 text-center">
                            <FeatureCell value={row.agency} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Calm FAQ Accordion */}
      <section
        className="overflow-x-clip border-t border-[#E2D8F2] bg-[#F1ECFF] py-20 lg:py-24"
        aria-labelledby="faq-heading"
      >
        <div className="mx-auto w-full max-w-[780px] px-5 sm:px-8">
          <div className="mb-10 text-center">
            <h2
              id="faq-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl"
            >
              <TextMaskReveal>Common questions</TextMaskReveal>
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className={cn(
                    'overflow-hidden rounded-2xl border bg-white transition-colors duration-150',
                    isOpen ? 'border-[#181719]' : 'border-[#D8D1DF]'
                  )}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq((prev) => (prev === idx ? -1 : idx))}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-bold text-[#171717] transition-colors hover:bg-[#FBFAF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7C5CD6] sm:px-6"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className={cn(
                        'shrink-0 text-[#4A2E8F] transition-transform duration-200 motion-reduce:transition-none',
                        isOpen && 'rotate-180'
                      )}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="faq-body"
                        initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.24, ease: EASE_PAPER }}
                        className="overflow-hidden"
                      >
                        <p className="border-t border-[#EFEAF3] px-5 py-4 text-sm leading-relaxed text-[#575161] sm:px-6">
                          {faq.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          <p className="mt-8 text-center text-sm text-[#575161]">
            Still unsure?{' '}
            <a
              href="mailto:yashparmar11y@gmail.com"
              className="inline-flex items-center gap-1.5 rounded font-bold text-[#4A2E8F] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
            >
              <Mail size={14} aria-hidden="true" />
              Email support
            </a>
          </p>
        </div>
      </section>

      <SubpageCtaCard
        titleId="pricing-cta-title"
        titleBefore="Start with a"
        highlight="free trend feed"
        description="No credit card required. Set your channel profile and see your first Top 5 on day one."
        actions={
          <Link to="/signup" className={PRIMARY_INK_BTN}>
            Create free account
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      />
    </PublicLayout>
  );
};
