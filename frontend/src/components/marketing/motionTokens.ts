export const EASE_PAPER = [0.22, 1, 0.36, 1] as const;

export const SPRING_PILL = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};

/**
 * Shared scroll-reveal viewport config.
 * Triggers once an element travels ~64px into the viewport (instead of at 1px)
 * so reveals happen in the active reading zone while `amount: 'some'` still
 * protects tall mobile sections from getting stuck invisible.
 */
export const REVEAL_VIEWPORT = {
  once: true,
  amount: 'some' as const,
  margin: '0px 0px -64px 0px' as const,
};
