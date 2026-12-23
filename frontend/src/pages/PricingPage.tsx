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
import { MiniUploadCalendar } from '../components/marketing/MiniUploadCalendar';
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
  accent: string;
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
    accent: '#D9CEF5',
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
    accent: '#FF98C1',
    description: 'For creators publishing consistently and scaling with data-backed decisions.',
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
    accent: '#91F5D3',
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
    a: 'Each time you refresh the feed to generate a new Top 5 snapshot, it uses one credit. Viewing your latest feed and browsing history is free.',
  },
  {
    q: 'Do I get a feed when I sign up?',
    a: 'Yes. Your first personalized Top 5 feed is generated free when you complete onboarding.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. Cancel from your account settings. You keep access until the end of your billing period.',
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
  { feature: 'Analytics', free: 'Planned', pro: 'Planned', agency: 'Planned' },
  { feature: 'Planner', free: false, pro: 'Planned', agency: 'Planned' },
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
  const [openFaq, setOpenFaq] = useState<number>(0);

  return (
    <PublicLayout>
      <SubpageHero
        titleId="pricing-hero-title"
        titleBefore="Plans that grow with"
        highlight="your channel"
        highlightColor="mint"
        description="Start free with a personalized trend feed. Upgrade when you need more refreshes, strategy and channel context."
        trustItems={[
          'Cancel anytime — no lock-in',
          'First Top 5 feed free on onboarding',
          'Direct human support via email',
        ]}
      />

      {/* Plan Cards — Outward Card Deal matching LandingPage Radar */}
      <section
        className="overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
        aria-label="Subscription plans"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PLANS.map((plan, idx) => {
              const Icon = plan.icon;
              const fromX = isDesktop ? (idx === 0 ? 96 : idx === 2 ? -96 : 0) : 0;
              const fromRotate = isDesktop ? (idx === 0 ? -5.5 : idx === 2 ? 5.5 : 0) : 0;
              const fromY = idx === 1 ? 82 : 58;

              return (
                <ScrollSettleCard
                  key={plan.name}
                  fromX={fromX}
                  fromY={fromY}
                  fromRotate={fromRotate}
                  fromScale={idx === 1 ? 0.84 : 0.78}
                  fromOpacity={0.18}
                  offset={['start 100%', 'start 50%']}
                  className={cn('h-full', plan.popular && 'relative z-10')}
                >
                  <article
                    style={{
                      boxShadow: plan.popular
                        ? `8px 8px 0 ${plan.accent}`
                        : `5px 5px 0 ${plan.accent}`,
                    }}
                    className={cn(
                      'relative flex h-full flex-col rounded-2xl border-[1.5px] border-[#181719] bg-white p-7 transition-transform duration-200 hover:-translate-y-1',
                      plan.popular && 'md:-mt-2 md:mb-2'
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
                          'grid h-11 w-11 place-items-center rounded-xl border-[1.5px] border-[#181719]',
                          plan.popular
                            ? 'bg-[#FFE4EE] text-[#A32458]'
                            : 'bg-[#F1ECFF] text-[#4A2E8F]'
                        )}
                      >
                        <Icon size={19} aria-hidden="true" />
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
                      <a
                        href={plan.href}
                        className={cn(
                          'w-full',
                          plan.popular ? PRIMARY_INK_BTN : SECONDARY_INK_BTN
                        )}
                      >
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

          <Reveal delay={0.1} className="mt-8">
            <p className="rounded-xl border-[1.5px] border-[#E5E0E8] bg-white px-4 py-3 text-[13px] leading-relaxed text-[#575161]">
              Analytics and the content planner are still in development. Current workspaces include
              trend discovery, trend detail, strategy briefs and channel overview.
            </p>
          </Reveal>
        </div>
      </section>

      {/* Compare Plans — Lavender Band */}
      <section
        className="overflow-x-clip border-y border-[#E2D8F2] bg-[#F1ECFF] py-20 lg:py-24"
        aria-labelledby="compare-heading"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
          <div className="mb-10 max-w-xl">
            <h2
              id="compare-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>Compare plans</TextMaskReveal>
            </h2>
            <p className="mt-3 text-base text-[#575161]">See what is included at each tier.</p>
          </div>

          <ScrollSettleCard fromY={48} fromScale={0.92} fromOpacity={0.28}>
            <div className="overflow-x-auto rounded-2xl border-[1.5px] border-[#181719] bg-white shadow-[7px_7px_0_#D9CEF5]">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="border-b-[1.5px] border-[#181719] bg-[#FBFAF8] px-5 py-4 text-xs font-bold uppercase tracking-wider text-[#575161]"
                    >
                      Feature
                    </th>
                    <th
                      scope="col"
                      className="border-b-[1.5px] border-[#181719] bg-[#FBFAF8] px-5 py-4 text-center text-xs font-bold uppercase tracking-wider text-[#575161]"
                    >
                      Free
                    </th>
                    <th
                      scope="col"
                      className="border-b-[1.5px] border-[#181719] bg-[#FFE4EE] px-5 py-4 text-center text-xs font-bold uppercase tracking-wider text-[#171717]"
                    >
                      Pro
                    </th>
                    <th
                      scope="col"
                      className="border-b-[1.5px] border-[#181719] bg-[#FBFAF8] px-5 py-4 text-center text-xs font-bold uppercase tracking-wider text-[#575161]"
                    >
                      Agency
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON.map((row) => (
                    <tr
                      key={row.feature}
                      className="transition-colors hover:bg-[#FBFAF8] last:[&>td]:border-b-0"
                    >
                      <td className="border-b border-[#EFEAF3] px-5 py-3.5 font-semibold text-[#171717]">
                        {row.feature}
                      </td>
                      <td className="border-b border-[#EFEAF3] px-5 py-3.5 text-center">
                        <FeatureCell value={row.free} />
                      </td>
                      <td className="border-b border-[#EFEAF3] bg-[#FFF8FB] px-5 py-3.5 text-center">
                        <FeatureCell value={row.pro} />
                      </td>
                      <td className="border-b border-[#EFEAF3] px-5 py-3.5 text-center">
                        <FeatureCell value={row.agency} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ScrollSettleCard>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section
        className="overflow-x-clip bg-[#FBFAF8] py-20 lg:py-24"
        aria-labelledby="faq-heading"
      >
        <div className="mx-auto w-full max-w-[820px] px-5 sm:px-8">
          <div className="mb-10 text-center">
            <h2
              id="faq-heading"
              className="text-balance font-cal-sans text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            >
              <TextMaskReveal>Frequently asked questions</TextMaskReveal>
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className={cn(
                    'overflow-hidden rounded-2xl border-[1.5px] border-[#181719] bg-white transition-shadow duration-150',
                    isOpen ? 'shadow-[5px_5px_0_#91F5D3]' : 'shadow-[3px_3px_0_#F1ECFF]'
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
                        transition={{ duration: 0.26, ease: EASE_PAPER }}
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
            Questions?{' '}
            <a
              href="mailto:yashparmar11y@gmail.com"
              className="inline-flex items-center gap-1.5 font-bold text-[#4A2E8F] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] rounded"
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
        description="No credit card required. Connect YouTube and get your Top 5 on day one."
        actions={
          <Link to="/signup" className={PRIMARY_INK_BTN}>
            Create free account
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
        visual={<MiniUploadCalendar />}
      />
    </PublicLayout>
  );
};
