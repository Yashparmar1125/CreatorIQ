import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type UseScrollOptions,
  type Variants,
} from 'framer-motion';
import { cn } from '../../lib/utils';
import { EASE_PAPER, REVEAL_VIEWPORT } from './motionTokens';

const SCROLL_SPRING = {
  stiffness: 140,
  damping: 24,
  mass: 0.45,
  restDelta: 0.001,
};

type ScrollOffset = NonNullable<UseScrollOptions['offset']>;

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  x?: number;
  y?: number;
  scale?: number;
  duration?: number;
  rotate?: number;
}

/**
 * Tactile scroll-entry reveal matching CreatorIQ's paper-and-ink motion.
 * Uses directional slide + subtle scale lift triggered ~64px inside the viewport
 * so the user actually witnesses sections arrive and lock into place.
 */
export const Reveal: React.FC<RevealProps> = ({
  children,
  className,
  delay = 0,
  x = 0,
  y = 28,
  scale = 0.965,
  duration = 0.62,
  rotate = 0,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, x, y, scale, rotate }}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
      viewport={REVEAL_VIEWPORT}
      transition={{ duration, delay, ease: EASE_PAPER }}
      className={cn('will-change-transform', className)}
    >
      {children}
    </motion.div>
  );
};

interface TextMaskRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  onMount?: boolean;
}

const TextMaskScrollInner: React.FC<Omit<TextMaskRevealProps, 'onMount'>> = ({
  children,
  className,
}) => {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const { scrollYProgress } = useScroll({
    target: wrapRef,
    offset: ['start 98%', 'start 56%'],
  });
  const smooth = useSpring(scrollYProgress, SCROLL_SPRING);
  const y = useTransform(smooth, [0, 1], ['105%', '0%']);
  const scale = useTransform(smooth, [0, 1], [0.92, 1]);
  const opacity = useTransform(smooth, [0, 0.72, 1], [0.1, 0.95, 1]);

  return (
    <span ref={wrapRef} className={cn('block overflow-hidden py-[0.14em] -my-[0.14em]', className)}>
      <motion.span style={{ y, scale, opacity, transformOrigin: 'left bottom' }} className="block will-change-transform">
        {children}
      </motion.span>
    </span>
  );
};

/**
 * Editorial baseline clip-up mask reveal for display headings.
 * Above the fold (`onMount`) animates on load; below the fold tracks scroll
 * progress on the OUTER wrapper so the clipped child can never deadlock invisible.
 */
export const TextMaskReveal: React.FC<TextMaskRevealProps> = ({
  children,
  className,
  delay = 0,
  duration = 0.64,
  onMount = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <span className={cn('block', className)}>{children}</span>;
  }

  if (onMount) {
    return (
      <span className={cn('block overflow-hidden py-[0.12em] -my-[0.12em]', className)}>
        <motion.span
          className="block will-change-transform"
          initial={{ y: '108%', opacity: 0.25 }}
          animate={{ y: '0%', opacity: 1 }}
          transition={{ duration, delay, ease: EASE_PAPER }}
        >
          {children}
        </motion.span>
      </span>
    );
  }

  return <TextMaskScrollInner className={className}>{children}</TextMaskScrollInner>;
};

interface RevealGroupProps {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
  as?: 'div' | 'ul';
}

const makeGroupVariants = (stagger: number, delayChildren: number): Variants => ({
  hidden: {},
  visible: {
    transition: {
      staggerChildren: stagger,
      delayChildren,
    },
  },
});

/**
 * Synchronized stagger container driven by a single intersection observer.
 * Guarantees child RevealItems cascade reliably together in order.
 */
export const RevealGroup: React.FC<RevealGroupProps> = ({
  children,
  className,
  stagger = 0.1,
  delayChildren = 0.04,
  as = 'div',
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }

  const variants = makeGroupVariants(stagger, delayChildren);

  if (as === 'ul') {
    return (
      <motion.ul
        variants={variants}
        initial="hidden"
        whileInView="visible"
        viewport={REVEAL_VIEWPORT}
        className={className}
      >
        {children}
      </motion.ul>
    );
  }

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={REVEAL_VIEWPORT}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface RevealItemProps {
  children: React.ReactNode;
  className?: string;
  x?: number;
  y?: number;
  scale?: number;
  duration?: number;
  as?: 'div' | 'li';
}

/**
 * Child item orchestrated by an ancestor RevealGroup.
 */
export const RevealItem: React.FC<RevealItemProps> = ({
  children,
  className,
  x = 0,
  y = 26,
  scale = 0.96,
  duration = 0.56,
  as = 'div',
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }

  const itemVariants: Variants = {
    hidden: { opacity: 0, x, y, scale },
    visible: {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      transition: { duration, ease: EASE_PAPER },
    },
  };

  if (as === 'li') {
    return (
      <motion.li variants={itemVariants} className={cn('will-change-transform', className)}>
        {children}
      </motion.li>
    );
  }

  return (
    <motion.div variants={itemVariants} className={cn('will-change-transform', className)}>
      {children}
    </motion.div>
  );
};

interface HighlightSweepProps {
  className?: string;
  delay?: number;
  onMount?: boolean;
}

/**
 * Sweeps a pastel highlighter stroke cleanly left-to-right behind key copy.
 */
export const HighlightSweep: React.FC<HighlightSweepProps> = ({
  className,
  delay = 0.35,
  onMount = false,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <span aria-hidden="true" className={className} />;
  }

  return (
    <motion.span
      aria-hidden="true"
      initial={{ scaleX: 0 }}
      {...(onMount
        ? { animate: { scaleX: 1 } }
        : { whileInView: { scaleX: 1 }, viewport: REVEAL_VIEWPORT })}
      transition={{ duration: 0.62, delay, ease: EASE_PAPER }}
      style={{ transformOrigin: 'left center' }}
      className={cn('will-change-transform', className)}
    />
  );
};

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  duration?: number;
}

/**
 * Smooth GPU-friendly tabular count-up when entering view or changing value.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
  duration = 550,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 'some' });
  const prevRef = useRef<number>(0);
  const [display, setDisplay] = useState<number>(prefersReducedMotion ? value : 0);

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion) {
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    prevRef.current = value;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (value - from) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, inView, duration, prefersReducedMotion]);

  const shown = prefersReducedMotion ? value : display;

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {prefix}
      {shown.toFixed(decimals)}
      {suffix}
    </span>
  );
};

interface ScrollParallaxProps {
  children: React.ReactNode;
  className?: string;
  y?: [number, number];
  x?: [number, number];
  rotate?: [number, number];
  scale?: [number, number];
  opacity?: [number, number];
  offset?: ScrollOffset;
}

const ScrollParallaxInner: React.FC<ScrollParallaxProps> = ({
  children,
  className,
  y = [24, -24],
  x = [0, 0],
  rotate = [0, 0],
  scale = [1, 1],
  opacity = [1, 1],
  offset = ['start end', 'end start'],
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset });
  const smooth = useSpring(scrollYProgress, SCROLL_SPRING);
  const yVal = useTransform(smooth, [0, 1], y);
  const xVal = useTransform(smooth, [0, 1], x);
  const rVal = useTransform(smooth, [0, 1], rotate);
  const sVal = useTransform(smooth, [0, 1], scale);
  const oVal = useTransform(smooth, [0, 1], opacity);

  return (
    <div ref={ref} className={className}>
      <motion.div
        style={{ y: yVal, x: xVal, rotate: rVal, scale: sVal, opacity: oVal }}
        className="h-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

/**
 * Continuous scroll-scrubbed parallax layer (motion.dev style).
 * Responds smoothly to scroll position in both directions.
 */
export const ScrollParallax: React.FC<ScrollParallaxProps> = (props) => {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) {
    return <div className={props.className}>{props.children}</div>;
  }
  return <ScrollParallaxInner {...props} />;
};

interface ScrollSettleCardProps {
  children: React.ReactNode;
  className?: string;
  fromX?: number;
  fromY?: number;
  fromRotate?: number;
  fromRotateX?: number;
  fromScale?: number;
  fromOpacity?: number;
  offset?: ScrollOffset;
  as?: 'div' | 'li';
}

const ScrollSettleInner: React.FC<ScrollSettleCardProps> = ({
  children,
  className,
  fromX = 0,
  fromY = 72,
  fromRotate = 0,
  fromRotateX = 0,
  fromScale = 0.82,
  fromOpacity = 0.12,
  offset = ['start 100%', 'start 48%'],
  as = 'div',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset });
  const smooth = useSpring(scrollYProgress, SCROLL_SPRING);
  const x = useTransform(smooth, [0, 1], [fromX, 0]);
  const y = useTransform(smooth, [0, 1], [fromY, 0]);
  const rotate = useTransform(smooth, [0, 1], [fromRotate, 0]);
  const rotateX = useTransform(smooth, [0, 1], [fromRotateX, 0]);
  const scale = useTransform(smooth, [0, 1], [fromScale, 1]);
  const opacity = useTransform(smooth, [0, 0.72, 1], [fromOpacity, 0.94, 1]);

  if (as === 'li') {
    return (
      <li ref={ref as unknown as React.RefObject<HTMLLIElement>} className="list-none">
        <motion.div
          style={{ x, y, rotate, scale, opacity }}
          className={cn('will-change-transform', className)}
        >
          {children}
        </motion.div>
      </li>
    );
  }

  return (
    <div
      ref={ref}
      className={className}
      style={fromRotateX !== 0 ? { perspective: 1200 } : undefined}
    >
      <motion.div
        style={{
          x,
          y,
          rotate,
          ...(fromRotateX !== 0 ? { rotateX, transformOrigin: 'center top' } : {}),
          scale,
          opacity,
        }}
        className="h-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

/**
 * Scroll-scrubbed settle card: glides, tilts flat, and scales into alignment
 * directly driven by scroll progress (and reverses cleanly when scrolling up).
 */
export const ScrollSettleCard: React.FC<ScrollSettleCardProps> = (props) => {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) {
    const Tag = props.as ?? 'div';
    return <Tag className={props.className}>{props.children}</Tag>;
  }
  return <ScrollSettleInner {...props} />;
};

interface ScrollStoryRailProps {
  targetRef: React.RefObject<HTMLElement | null>;
  className?: string;
}

const ScrollStoryRailInner: React.FC<ScrollStoryRailProps> = ({ targetRef, className }) => {
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start 72%', 'end 68%'],
  });
  const scaleY = useSpring(scrollYProgress, SCROLL_SPRING);

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none hidden lg:block absolute bottom-6 left-0 top-6 w-[3px] overflow-hidden rounded-full bg-[#DDD2F2]',
        className
      )}
    >
      <motion.div
        style={{ scaleY, transformOrigin: 'top center' }}
        className="h-full w-full bg-gradient-to-b from-[#7C5CD6] via-[#FF98C1] to-[#16A37A] will-change-transform"
      />
    </div>
  );
};

/**
 * Vertical progress rail that physically draws down through the workflow story
 * in sync with scroll position.
 */
export const ScrollStoryRail: React.FC<ScrollStoryRailProps> = (props) => {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) return null;
  return <ScrollStoryRailInner {...props} />;
};

interface ScrollHighlightTextProps {
  children: React.ReactNode;
  className?: string;
  color?: string;
}

const ScrollHighlightTextInner: React.FC<ScrollHighlightTextProps> = ({
  children,
  className,
  color = 'rgba(255, 152, 193, 0.5)',
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 88%', 'start 48%'],
  });
  const smooth = useSpring(scrollYProgress, SCROLL_SPRING);
  const pct = useTransform(smooth, [0, 1], [0, 100]);
  const backgroundSize = useMotionTemplate`${pct}% 100%`;

  return (
    <motion.span
      ref={ref}
      style={{
        backgroundImage: `linear-gradient(transparent 0%, ${color} 0%)`,
        backgroundRepeat: 'no-repeat',
        backgroundSize,
      }}
      className={cn('px-1 py-0.5 box-decoration-clone', className)}
    >
      {children}
    </motion.span>
  );
};

/**
 * Scroll-scrubbed highlighter marker that literally paints across wrapped lines
 * as you scroll down and un-paints smoothly when you scroll back up.
 */
export const ScrollHighlightText: React.FC<ScrollHighlightTextProps> = ({
  children,
  className,
  color = 'rgba(255, 152, 193, 0.5)',
}) => {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) {
    return (
      <span style={{ backgroundColor: color }} className={cn('px-1 py-0.5 box-decoration-clone', className)}>
        {children}
      </span>
    );
  }
  return (
    <ScrollHighlightTextInner color={color} className={className}>
      {children}
    </ScrollHighlightTextInner>
  );
};

interface ScrollUnderlineProps {
  className?: string;
}

const ScrollUnderlineInner: React.FC<ScrollUnderlineProps> = ({ className }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 96%', 'start 66%'],
  });
  const scaleX = useSpring(scrollYProgress, SCROLL_SPRING);

  return (
    <motion.span
      ref={ref}
      aria-hidden="true"
      style={{ scaleX, transformOrigin: 'left center' }}
      className={cn('will-change-transform', className)}
    />
  );
};

/**
 * Scroll-scrubbed underline bar tied directly to scrollbar progress.
 */
export const ScrollUnderline: React.FC<ScrollUnderlineProps> = ({ className }) => {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) {
    return <span aria-hidden="true" className={className} />;
  }
  return <ScrollUnderlineInner className={className} />;
};
