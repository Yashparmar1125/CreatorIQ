import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Restores CreatorIQ's signature translucent mint & pink acrylic ribbon
 * backdrop (`/background.png`) behind the centered hero without the old
 * layout-thrashing spotlights or heavy blur layers.
 */
export const HeroLivingRibbons: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <motion.img
        src="/background.png"
        alt=""
        fetchPriority="high"
        decoding="async"
        initial={prefersReducedMotion ? false : { scale: 1.03, opacity: 0.9 }}
        animate={prefersReducedMotion ? { opacity: 0.92 } : { scale: [1.02, 1.05, 1.02], opacity: 0.94 }}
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
