import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { BrandLogo } from '../brand/BrandLogo';
import { cn } from '../../lib/utils';

interface PublicLayoutProps {
  children: React.ReactNode;
}

const NAV_LINKS = [
  { label: 'Product', to: '/product' },
  { label: 'Methodology', to: '/insights' },
  { label: 'Model metrics', to: '/model-performance' },
  { label: 'Pricing', to: '/pricing' },
];

const FOOTER_PRODUCT_LINKS = [
  { label: 'Platform overview', to: '/product' },
  { label: 'How signals work', to: '/insights' },
  { label: 'Model performance', to: '/model-performance' },
  { label: 'Pricing', to: '/pricing' },
];

const FOOTER_LEGAL_LINKS = [
  { label: 'Privacy policy', to: '/privacy' },
  { label: 'Terms of service', to: '/terms' },
];

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  const { pathname, hash } = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const { scrollYProgress } = useScroll();
  const progressScale = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const mobileMenuOpen = openMenuPath === pathname;
  const setMobileMenuOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setOpenMenuPath((prev) => {
      const isOpen = prev === pathname;
      const shouldOpen = typeof next === 'function' ? next(isOpen) : next;
      return shouldOpen ? pathname : null;
    });
  };

  useEffect(() => {
    if (hash) {
      const id = hash.replace('#', '');
      const frame = window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return () => window.cancelAnimationFrame(frame);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuPath(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen bg-[#FBFAF8] text-[#171717] font-sans antialiased selection:bg-[#FF98C1]/30">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:border focus:border-[#7C5CD6] focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#171717] focus:shadow-md focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
      >
        Skip to main content
      </a>

      <header
        className={cn(
          'sticky top-0 z-50 border-b backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200',
          scrolled
            ? 'border-[#DFD8E8] bg-white/95 shadow-[0_6px_20px_rgba(23,23,23,0.05)]'
            : 'border-[#EFEAF3] bg-[#FBFAF8]/90'
        )}
      >
        <div className="mx-auto flex h-[76px] w-full max-w-[1180px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
          <BrandLogo
            to="/"
            size="md"
            className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFAF8]"
          />

          <nav
            className="hidden items-center gap-7 text-[14px] font-medium text-[#625D68] lg:flex"
            aria-label="Main navigation"
          >
            {NAV_LINKS.map((link) => {
              const active = pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative whitespace-nowrap rounded-md px-1 py-1.5 transition-colors hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFAF8]',
                    active &&
                      "font-bold text-[#171717] after:absolute after:inset-x-1 after:-bottom-[2px] after:h-[2px] after:rounded-full after:bg-[#E0548A] after:content-['']"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            {!isAuthenticated ? (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-10 items-center whitespace-nowrap rounded-full px-4 text-[13px] font-bold text-[#4A4552] transition-colors hover:bg-[#F1ECFF] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFAF8]"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F27DA8] bg-[#FF98C1] px-5 text-[13px] font-bold text-[#171717] shadow-xs transition-[background-color,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-[#FF86B7] hover:shadow-[0_6px_16px_rgba(224,84,138,0.2)] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFAF8]"
                >
                  Get started
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <Link
                to="/app/dashboard"
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F27DA8] bg-[#FF98C1] px-5 text-[13px] font-bold text-[#171717] shadow-xs transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-[#FF86B7] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBFAF8]"
              >
                Open app
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <Link
              to={isAuthenticated ? '/app/dashboard' : '/signup'}
              className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-full border border-[#F27DA8] bg-[#FF98C1] px-2.5 text-[11px] font-bold text-[#171717] transition-colors hover:bg-[#FF86B7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] sm:px-3.5 sm:text-xs"
            >
              {isAuthenticated ? 'Open app' : 'Start free'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-public-nav"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E0E8] bg-white text-[#171717] transition-colors hover:bg-[#F6F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] sm:h-10 sm:w-10"
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="mobile-public-nav"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="overflow-hidden border-t border-[#EFEAF3] bg-white lg:hidden"
            >
              <nav className="mx-auto flex max-w-[1180px] flex-col gap-1 px-5 py-4" aria-label="Mobile navigation">
                {NAV_LINKS.map((link) => {
                  const active = pathname === link.to;
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={() => setMobileMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-sm font-semibold transition-colors',
                        active
                          ? 'bg-[#F1ECFF] text-[#4A2E8F]'
                          : 'text-[#4A4552] hover:bg-[#FBFAF8] hover:text-[#171717]'
                      )}
                    >
                      {link.label}
                      <ArrowRight size={14} aria-hidden="true" className="opacity-50" />
                    </Link>
                  );
                })}
                <div className="mt-3 flex flex-col gap-2 border-t border-[#EFEAF3] pt-3">
                  {!isAuthenticated ? (
                    <>
                      <Link
                        to="/login"
                        onClick={() => setMobileMenuOpen(false)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#E5E0E8] bg-white px-4 text-sm font-bold text-[#171717] transition-colors hover:bg-[#F6F3FF]"
                      >
                        Sign in
                      </Link>
                      <Link
                        to="/signup"
                        onClick={() => setMobileMenuOpen(false)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#F27DA8] bg-[#FF98C1] px-4 text-sm font-bold text-[#171717] transition-colors hover:bg-[#FF86B7]"
                      >
                        Create free account
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </>
                  ) : (
                    <Link
                      to="/app/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#F27DA8] bg-[#FF98C1] px-4 text-sm font-bold text-[#171717]"
                    >
                      Open dashboard
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle GPU-only scroll progress hairline */}
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX: progressScale, transformOrigin: 'left center' }}
            className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-[2px] bg-gradient-to-r from-[#C9BCF0] via-[#FF98C1] to-[#91F5D3] will-change-transform"
          />
        )}
      </header>

      <main id="main-content">{children}</main>

      <footer className="border-t border-[#EFEAF3] bg-white">
        <div className="mx-auto grid w-full max-w-[1180px] grid-cols-1 gap-10 px-5 py-14 sm:px-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <BrandLogo to="/" size="sm" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#625D68]">
              Evidence-backed trend discovery and strategy briefs built around how YouTube creators
              actually decide what to film next.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#D9CEF5] bg-[#F6F3FF] px-3 py-1 text-xs font-semibold text-[#4A2E8F]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#167A59]" aria-hidden="true" />
              Measured signals separated from model forecasts
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#6B6573]">
              Product
            </h3>
            <ul className="mt-3 flex flex-col gap-1 text-sm text-[#625D68]">
              {FOOTER_PRODUCT_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex py-1.5 transition-colors hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] rounded"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#6B6573]">
              Account
            </h3>
            <ul className="mt-3 flex flex-col gap-1 text-sm text-[#625D68]">
              <li>
                <Link
                  to={isAuthenticated ? '/app/dashboard' : '/login'}
                  className="inline-flex py-1.5 transition-colors hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] rounded"
                >
                  {isAuthenticated ? 'Dashboard' : 'Sign in'}
                </Link>
              </li>
              <li>
                <Link
                  to={isAuthenticated ? '/app/trends' : '/signup'}
                  className="inline-flex py-1.5 font-semibold text-[#171717] transition-colors hover:text-[#4A2E8F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] rounded"
                >
                  {isAuthenticated ? 'Trend feed' : 'Create account'}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#6B6573]">
              Legal
            </h3>
            <ul className="mt-3 flex flex-col gap-1 text-sm text-[#625D68]">
              {FOOTER_LEGAL_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex py-1.5 transition-colors hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6] rounded"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-[#EFEAF3]">
          <div className="mx-auto flex w-full max-w-[1180px] flex-col items-start justify-between gap-3 px-5 py-6 text-xs text-[#6B6573] sm:flex-row sm:items-center sm:px-8">
            <span>© 2026 CreatorIQ. All rights reserved.</span>
            <span>Forecasts are statistical projections, not guaranteed views.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
