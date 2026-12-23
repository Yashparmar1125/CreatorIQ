import React, { useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowUp, ArrowUpRight, Check, Copy } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { BrandLogo } from '../brand/BrandLogo';

const CONTACT_EMAIL = 'yashparmar11y@gmail.com';
const GITHUB_URL = 'https://github.com/Yashparmar1125/CreatorIQ';

interface FooterLink {
  label: string;
  to: string;
  external?: boolean;
}

const PRODUCT_LINKS: FooterLink[] = [
  { label: 'Overview', to: '/product' },
  { label: 'How it works', to: '/#workflow' },
  { label: 'Interactive preview', to: '/#preview' },
  { label: 'Ranked radar', to: '/#radar' },
];

const RESOURCE_LINKS: FooterLink[] = [
  { label: 'Methodology', to: '/insights' },
  { label: 'Model metrics', to: '/model-performance' },
  { label: 'Signal engine', to: '/#signals' },
  { label: 'Pricing', to: '/pricing' },
];

const LEGAL_LINKS: FooterLink[] = [
  { label: 'Privacy policy', to: '/privacy' },
  { label: 'Terms of service', to: '/terms' },
  { label: 'YouTube Terms', to: 'https://www.youtube.com/t/terms', external: true },
  { label: 'Google Privacy', to: 'https://policies.google.com/privacy', external: true },
  {
    label: 'Revoke access',
    to: 'https://security.google.com/settings/security/permissions',
    external: true,
  },
];

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function FooterLinkItem({ link }: { link: FooterLink }) {
  const cls =
    'group inline-flex items-center gap-1 rounded py-0.5 text-[13.5px] font-medium text-[#575161] transition-colors hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]';

  if (link.external) {
    return (
      <a href={link.to} target="_blank" rel="noopener noreferrer" className={cls}>
        <span>{link.label}</span>
        <ArrowUpRight
          size={12}
          aria-hidden="true"
          className="text-[#8B8494] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#171717]"
        />
      </a>
    );
  }

  return (
    <Link to={link.to} className={cls}>
      <span>{link.label}</span>
    </Link>
  );
}

function CompactWordmark() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end end'],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 26,
    mass: 0.4,
  });
  const y = useTransform(smooth, [0, 1], [28, 0]);
  const scale = useTransform(smooth, [0, 1], [0.96, 1]);
  const opacity = useTransform(smooth, [0, 1], [0.45, 1]);

  return (
    <div ref={ref} className="overflow-hidden pt-1 pb-3 sm:pb-4">
      <motion.div
        style={{ y, scale, opacity, transformOrigin: 'center bottom' }}
        className="flex select-none items-baseline justify-center will-change-transform"
        aria-hidden="true"
      >
        <span className="bg-gradient-to-b from-[#171717]/[0.18] to-[#171717]/[0.05] bg-clip-text font-cal-sans text-[clamp(3.2rem,13vw,10.5rem)] font-bold leading-[0.94] tracking-[-0.045em] text-transparent">
          CreatorIQ
        </span>
        <span className="ml-[0.04em] inline-block h-[clamp(0.6rem,1.9vw,1.5rem)] w-[clamp(0.6rem,1.9vw,1.5rem)] rounded-full border border-[#167A59]/30 bg-[#91F5D3]/85" />
      </motion.div>
    </div>
  );
}

/**
 * Compact single-viewport SaaS footer with zero repeated links, CTAs, emails,
 * or disclaimers. Every link maps to a verified route or external policy URL.
 */
export const ModernFooter: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const prefersReducedMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`;
    }
  };

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <footer className="relative overflow-x-clip border-t-[1.5px] border-[#181719]/15 bg-white">
      {/* Main row: Brand + 3 non-overlapping columns */}
      <div className="mx-auto grid w-full max-w-[1180px] grid-cols-2 gap-x-8 gap-y-8 px-5 py-10 sm:grid-cols-3 sm:px-8 lg:grid-cols-12 lg:py-11">
        <div className="col-span-2 flex flex-col justify-between gap-5 sm:col-span-3 lg:col-span-5 lg:pr-8">
          <div>
            <BrandLogo to="/" size="md" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#575161]">
              Evidence-backed YouTube planning with real channel signals, small-channel outliers,
              and honest forecast ranges.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmail}
              aria-label={`Copy contact email ${CONTACT_EMAIL}`}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E0E8] bg-[#FBFAF8] px-3.5 font-mono text-[11.5px] font-semibold text-[#171717] transition-colors hover:border-[#181719] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
            >
              {copied ? (
                <>
                  <Check size={13} className="text-[#167A59]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={12} className="text-[#625D68]" aria-hidden="true" />
                  {CONTACT_EMAIL}
                </>
              )}
            </button>

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="CreatorIQ GitHub repository"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E0E8] bg-[#FBFAF8] text-[#171717] transition-colors hover:border-[#181719] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
            >
              <GitHubIcon className="h-[16px] w-[16px]" />
            </a>

            <Link
              to={isAuthenticated ? '/app/dashboard' : '/login'}
              className="inline-flex h-9 items-center rounded-full border border-[#E5E0E8] bg-white px-3.5 text-xs font-bold text-[#171717] transition-colors hover:border-[#181719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
            >
              {isAuthenticated ? 'Dashboard' : 'Sign in'}
            </Link>
          </div>
        </div>

        <nav aria-label="Footer product links" className="lg:col-span-2">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B6573]">
            Product
          </h3>
          <ul className="mt-3 space-y-1.5">
            {PRODUCT_LINKS.map((link) => (
              <li key={link.label}>
                <FooterLinkItem link={link} />
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Footer resource links" className="lg:col-span-2">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B6573]">
            Resources
          </h3>
          <ul className="mt-3 space-y-1.5">
            {RESOURCE_LINKS.map((link) => (
              <li key={link.label}>
                <FooterLinkItem link={link} />
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Footer legal links" className="col-span-2 sm:col-span-1 lg:col-span-3 lg:pl-2">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B6573]">
            Legal
          </h3>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-1">
            {LEGAL_LINKS.map((link) => (
              <li key={link.label}>
                <FooterLinkItem link={link} />
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Bottom compliance bar + compact scroll-settled wordmark */}
      <div className="border-t border-[#E5DEEE] bg-[#F6F3FF]">
        <div className="mx-auto flex w-full max-w-[1180px] flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-2 text-xs text-[#575161] sm:px-8">
          <p className="leading-relaxed">
            <span className="font-semibold text-[#171717]">© 2026 CreatorIQ</span>
            <span className="mx-2 text-[#B8AEC7]" aria-hidden="true">·</span>
            Uses YouTube API Services. Forecasts are estimates, not guaranteed views.
          </p>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#D8D1DF] bg-white px-3 py-1 text-[11.5px] font-bold text-[#171717] transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-[#181719] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
          >
            Top
            <ArrowUp size={12} aria-hidden="true" />
          </button>
        </div>

        {prefersReducedMotion ? (
          <div className="overflow-hidden pt-1 pb-3 sm:pb-4">
            <div className="flex select-none items-baseline justify-center" aria-hidden="true">
              <span className="bg-gradient-to-b from-[#171717]/[0.18] to-[#171717]/[0.05] bg-clip-text font-cal-sans text-[clamp(3.2rem,13vw,10.5rem)] font-bold leading-[0.94] tracking-[-0.045em] text-transparent">
                CreatorIQ
              </span>
              <span className="ml-[0.04em] inline-block h-[clamp(0.6rem,1.9vw,1.5rem)] w-[clamp(0.6rem,1.9vw,1.5rem)] rounded-full border border-[#167A59]/30 bg-[#91F5D3]/85" />
            </div>
          </div>
        ) : (
          <CompactWordmark />
        )}
      </div>
    </footer>
  );
};
