import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { HeroLivingRibbons } from './HeroLivingRibbons';
import {
  Reveal,
  ScrollParallax,
  ScrollSettleCard,
  ScrollUnderline,
  TextMaskReveal,
} from './motionPrimitives';
import { EASE_PAPER } from './motionTokens';
import { cn } from '../../lib/utils';

interface SubpageHeroProps {
  titleBefore: string;
  highlight: string;
  titleAfter?: string;
  highlightColor?: 'mint' | 'pink' | 'lavender';
  description: string;
  actions?: React.ReactNode;
  trustItems?: string[];
  visual?: React.ReactNode;
  titleId?: string;
}

const HIGHLIGHT_CLASSES = {
  mint: 'bg-[#91F5D3]',
  pink: 'bg-[#FF98C1]/75',
  lavender: 'bg-[#D9CEF5]',
} as const;

/**
 * Centered light-theme marketing hero matching `LandingPage.tsx`:
 * `/background.png` ribbon parallax backdrop, `TextMaskReveal` heading,
 * pastel `HighlightSweep` underline, tactile ink-bordered actions, and
 * optional scroll-parallax visual below.
 */
export const SubpageHero: React.FC<SubpageHeroProps> = ({
  titleBefore,
  highlight,
  titleAfter = '',
  highlightColor = 'mint',
  description,
  actions,
  trustItems,
  visual,
  titleId = 'subpage-hero-title',
}) => {
  const prefersReducedMotion = useReducedMotion();

  const fadeUp = (delay: number) => ({
    initial: prefersReducedMotion ? false : { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.54, delay, ease: EASE_PAPER },
  });

  return (
    <section
      className="relative isolate overflow-hidden border-b border-[#EFEAF3] bg-[#FBFAF8] pb-16 pt-14 text-center sm:pt-20 lg:pb-20 lg:pt-24"
      aria-labelledby={titleId}
    >
      <HeroLivingRibbons />

      <div className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col items-center px-5 sm:px-8">
        <ScrollParallax
          y={[0, -48]}
          scale={[1, 0.94]}
          opacity={[1, 0.25]}
          offset={['start start', 'end start']}
          className="flex w-full flex-col items-center"
        >
          <h1
            id={titleId}
            className="mx-auto max-w-[18ch] text-balance font-cal-sans text-[38px] font-bold leading-[1.06] tracking-tight text-[#171717] sm:text-5xl lg:text-[58px]"
          >
            <TextMaskReveal onMount duration={0.66}>
              {titleBefore}{' '}
              <span className="relative inline-block whitespace-nowrap">
                <span className="relative z-10">{highlight}</span>
                <motion.span
                  aria-hidden="true"
                  initial={prefersReducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.6, delay: 0.44, ease: EASE_PAPER }}
                  style={{ transformOrigin: 'left center' }}
                  className={cn(
                    'absolute inset-x-[-3px] bottom-[3px] z-0 h-[12px] -rotate-1 rounded-sm sm:bottom-[5px] sm:h-[16px] will-change-transform',
                    HIGHLIGHT_CLASSES[highlightColor]
                  )}
                />
              </span>
              {titleAfter}
            </TextMaskReveal>
          </h1>

          <motion.p
            {...fadeUp(0.16)}
            className="mx-auto mt-5 max-w-[58ch] text-base leading-relaxed text-[#575161] sm:text-lg"
          >
            {description}
          </motion.p>

          {actions && (
            <motion.div
              {...fadeUp(0.24)}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              {actions}
            </motion.div>
          )}

          {trustItems && trustItems.length > 0 && (
            <motion.ul
              {...fadeUp(0.32)}
              className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#625D68]"
            >
              {trustItems.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#167A59]"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </motion.ul>
          )}
        </ScrollParallax>

        {visual && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.28, ease: EASE_PAPER }}
            className="mt-12 w-full max-w-[1000px] text-left"
          >
            {visual}
          </motion.div>
        )}
      </div>
    </section>
  );
};

interface SubpageCtaCardProps {
  titleBefore: string;
  highlight: string;
  titleAfter?: string;
  description: string;
  actions: React.ReactNode;
  visual?: React.ReactNode;
  titleId?: string;
}

/**
 * Rounded ink-bordered lavender closing CTA matching `LandingPage.tsx`.
 */
export const SubpageCtaCard: React.FC<SubpageCtaCardProps> = ({
  titleBefore,
  highlight,
  titleAfter = '',
  description,
  actions,
  visual,
  titleId = 'subpage-cta-title',
}) => (
  <section
    className="overflow-x-clip border-t border-[#EFEAF3] bg-[#FBFAF8] py-20 lg:py-24"
    aria-labelledby={titleId}
  >
    <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
      <ScrollSettleCard
        fromY={64}
        fromScale={0.84}
        fromRotateX={8}
        fromOpacity={0.28}
        offset={['start 100%', 'start 52%']}
        className="w-full"
      >
        <div
          className={cn(
            'grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[28px] border-[1.5px] border-[#181719] bg-[#F5F2FD] p-7 shadow-[8px_8px_0_#91F5D3] sm:p-10 lg:p-12',
            visual ? 'lg:grid-cols-12' : 'text-center'
          )}
        >
          <Reveal
            x={visual ? -18 : 0}
            y={12}
            delay={0.08}
            className={cn(visual ? 'lg:col-span-7' : 'mx-auto max-w-2xl')}
          >
            <h2
              id={titleId}
              className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[42px] lg:leading-[1.1]"
            >
              <TextMaskReveal>
                {titleBefore}{' '}
                <span className="relative inline-block">
                  <span className="relative z-10">{highlight}</span>
                  <ScrollUnderline className="absolute inset-x-[-2px] bottom-[3px] z-0 h-[11px] bg-[#FF98C1]/70 sm:bottom-[4px] sm:h-[13px]" />
                </span>
                {titleAfter}
              </TextMaskReveal>
            </h2>
            <p
              className={cn(
                'mt-4 text-base leading-relaxed text-[#575161]',
                visual ? 'max-w-lg' : 'mx-auto max-w-xl'
              )}
            >
              {description}
            </p>
            <div
              className={cn(
                'mt-7 flex flex-wrap items-center gap-3',
                !visual && 'justify-center'
              )}
            >
              {actions}
            </div>
          </Reveal>

          {visual && (
            <ScrollParallax
              y={[38, -16]}
              scale={[0.88, 1.01]}
              rotate={[3.5, -0.4]}
              className="mx-auto w-full max-w-[380px] lg:col-span-5 lg:max-w-none"
            >
              {visual}
            </ScrollParallax>
          )}
        </div>
      </ScrollSettleCard>
    </div>
  </section>
);
