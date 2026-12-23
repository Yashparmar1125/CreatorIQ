import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';

/**
 * Restores CreatorIQ's signature translucent mint & pink acrylic ribbon
 * backdrop (`/background.png`) behind the centered hero with continuous
 * scroll-linked parallax depth.
 */
export const HeroLivingRibbons: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.45,
  });
  const parallaxY = useTransform(smooth, [0, 1], [0, 180]);
  const parallaxScale = useTransform(smooth, [0, 1], [1, 1.24]);
  const parallaxOpacity = useTransform(smooth, [0, 1], [1, 0.3]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : { y: parallaxY, scale: parallaxScale, opacity: parallaxOpacity }
        }
        className="h-full w-full will-change-transform"
      >
        <motion.img
          src="/background.png"
          alt=""
          fetchPriority="high"
          decoding="async"
          initial={prefersReducedMotion ? false : { scale: 1.03, opacity: 0.9 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.92 }
              : { scale: [1.02, 1.05, 1.02], opacity: 0.94 }
          }
          transition={
            prefersReducedMotion
              ? undefined
              : { duration: 16, repeat: Infinity, ease: 'easeInOut' }
          }
          className="h-full w-full object-cover object-center will-change-transform"
          style={{
            maskImage: 'linear-gradient(to bottom, #000 0%, #000 76%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 76%, transparent 100%)',
          }}
        />
      </motion.div>

      {/* Soft cream vignette behind the headline area to keep typography razor-sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 56% 36% at 50% 24%, rgba(251,250,248,0.68) 0%, rgba(251,250,248,0) 75%)',
        }}
      />
    </div>
  );
};
