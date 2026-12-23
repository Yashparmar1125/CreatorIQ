import { useSyncExternalStore } from 'react';

const subscribeDesktop = (cb: () => void) => {
  const mq = window.matchMedia('(min-width: 768px)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

const getDesktopSnapshot = () =>
  typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true;

const getDesktopServerSnapshot = () => true;

/**
 * Hydration-safe media query hook so wide horizontal scroll deals apply on
 * tablet/desktop grids while phones stay crisp and centered.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeDesktop, getDesktopSnapshot, getDesktopServerSnapshot);
}
