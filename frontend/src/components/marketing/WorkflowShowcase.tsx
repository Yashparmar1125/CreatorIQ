import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import {
  GoogleCalendarLogo,
  GoogleDriveLogo,
  NotionLogo,
} from '../brand/ConnectorIcons';
import { EditorialThumbnail } from './EditorialThumbnails';
import { CreatorWorkflowBeam } from './CreatorWorkflowBeam';
import { cn } from '../../lib/utils';

const CONTEXT_CARDS = [
  {
    title: 'Channel identity',
    detail: 'Niche, video format, tone and target country — set once during onboarding.',
    bg: '#FFFFFF',
    accent: '#D9CEF5',
  },
  {
    title: 'Measured retention',
    detail: 'Average view percentage pulled from YouTube Analytics when you connect it.',
    bg: '#EBFDF6',
    accent: '#91F5D3',
  },
  {
    title: 'Creator memory',
    detail: 'Preferences you mention in chat stay remembered across future planning sessions.',
    bg: '#FFF1F7',
    accent: '#FF98C1',
  },
  {
    title: 'Your recent breakouts',
    detail: 'Past uploads that beat your own average — great starting points for follow-ups.',
    bg: '#F6F3FF',
    accent: '#C9BCF0',
  },
  {
    title: 'Live niche radar',
    detail: 'Rising topics, reach ratios and saturation signals refreshed for your category.',
    bg: '#FFFFFF',
    accent: '#91F5D3',
  },
  {
    title: 'Saved topics & tools',
    detail: 'Bookmarked trends plus whatever Docs, Notion or Calendar accounts you link.',
    bg: '#F6F3FF',
    accent: '#FF98C1',
  },
];

const RECEIPTS = [
  { tool: 'Trends radar', summary: 'Scanned 19 clustered finance topics' },
  { tool: 'Outlier detector', summary: 'Found 4 small channels above 2σ baseline' },
  { tool: 'Trajectory engine', summary: 'Projected 90-day curve with uncertainty band' },
  { tool: 'Web search', summary: 'Checked competitor angles published this week' },
];

/**
 * Editorial 3-part "How CreatorIQ works" section.
 * Replaces sterile boxed tabs with tactile, clickable creator artifacts:
 * a fanned context index-card deck, an expandable research receipt strip,
 * and a highlighted script sheet paired with real calendar/doc cards.
 */
export const WorkflowShowcase: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [activeCard, setActiveCard] = useState(0);
  const [receiptsOpen, setReceiptsOpen] = useState(true);

  return (
    <section
      id="workflow"
      className="scroll-mt-[76px] border-y border-[#E2D8F2] bg-[#F1ECFF] py-20 lg:py-28"
      aria-labelledby="workflow-heading"
    >
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2
              id="workflow-heading"
              className="text-balance text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl lg:text-[44px] lg:leading-[1.1]"
            >
              From an open question to a filmed-and-scheduled plan.
            </h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-[#575161] sm:text-lg">
              Three honest steps — built around real creator habits instead of generic prompt boxes.
            </p>
          </div>

          <div className="lg:col-span-7">
            <CreatorWorkflowBeam />
          </div>
        </div>

        <div className="mt-16 space-y-20 lg:space-y-24">
          {/* Row 1: Fanned Creator Context Index Cards */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">01</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                You don’t have to re-explain your channel every time.
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#575161]">
                Six layers of context ride quietly behind every question — from your audience
                retention to topics you bookmarked last week. Click any card to inspect it.
              </p>
              <div className="mt-5 flex flex-wrap gap-1.5">
                {CONTEXT_CARDS.map((c, idx) => (
                  <button
                    key={c.title}
                    type="button"
                    aria-pressed={activeCard === idx}
                    onClick={() => setActiveCard(idx)}
                    className={cn(
                      'cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                      activeCard === idx
                        ? 'border-[#181719] bg-white text-[#171717]'
                        : 'border-[#CFC4E6] bg-white/50 text-[#575161] hover:bg-white'
                    )}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {CONTEXT_CARDS.map((card, idx) => {
                  const selected = idx === activeCard;
                  const tilt = idx % 2 === 0 ? -1.2 : 1.2;
                  return (
                    <motion.button
                      key={card.title}
                      type="button"
                      onClick={() => setActiveCard(idx)}
                      whileHover={prefersReducedMotion ? undefined : { y: -3, rotate: 0 }}
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { rotate: selected ? 0 : tilt, scale: selected ? 1.02 : 1 }
                      }
                      transition={{ duration: 0.2 }}
                      style={{
                        backgroundColor: card.bg,
                        boxShadow: selected ? `6px 6px 0 ${card.accent}` : `3px 3px 0 ${card.accent}`,
                      }}
                      className={cn(
                        'cursor-pointer rounded-2xl border-[1.5px] border-[#181719] p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                        selected && 'relative z-10'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#171717]">{card.title}</span>
                        <span className="font-mono text-[11px] font-bold text-[#6B6573]">
                          0{idx + 1}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#575161]">{card.detail}</p>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Research Receipts & Real Proof Thumbnails */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="order-2 lg:order-1 lg:col-span-7">
              <div className="rounded-2xl border-[1.5px] border-[#181719] bg-white p-5 shadow-[7px_7px_0_#91F5D3] sm:p-6">
                <button
                  type="button"
                  aria-expanded={receiptsOpen}
                  onClick={() => setReceiptsOpen((o) => !o)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#FBFAF8] px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-[#171717] sm:text-sm">
                    <Check size={15} className="text-[#167A59]" aria-hidden="true" />
                    Used 4 research tools side by side
                  </span>
                  {receiptsOpen ? (
                    <ChevronUp size={16} className="text-[#625D68]" aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} className="text-[#625D68]" aria-hidden="true" />
                  )}
                </button>

                {receiptsOpen && (
                  <ul className="mt-3 divide-y divide-[#EFEAF3]">
                    {RECEIPTS.map((r) => (
                      <li key={r.tool} className="flex items-start justify-between gap-4 py-2.5 text-xs">
                        <span className="inline-flex items-center gap-2 font-bold text-[#171717]">
                          <Check size={13} className="shrink-0 text-[#167A59]" aria-hidden="true" />
                          {r.tool}
                        </span>
                        <span className="text-right text-[#625D68]">{r.summary}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#EFEAF3] pt-4">
                  <div className="overflow-hidden rounded-xl border border-[#181719]/20">
                    <div className="aspect-video w-full">
                      <EditorialThumbnail kind="budgeting" className="h-full w-full" />
                    </div>
                    <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
                      2.4× reach · Maya Lin
                    </p>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-[#181719]/20">
                    <div className="aspect-video w-full">
                      <EditorialThumbnail kind="desk" className="h-full w-full" />
                    </div>
                    <p className="border-t border-[#EFEAF3] px-2.5 py-1.5 text-[11px] font-bold text-[#171717]">
                      1.9× reach · Dev Patel
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5">
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">02</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                Every recommendation shows its receipts.
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#575161]">
                No black-box score handed down from nowhere. Open the research drawer to see which
                tools ran, which real uploads backed the call, and where the forecast range widens.
              </p>
            </div>
          </div>

          {/* Row 3: Highlighted Script Sheet + Tilted Calendar Sticky */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <span className="font-mono text-xs font-bold text-[#4A2E8F]">03</span>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                The plan leaves the chat and lands on your desk.
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#575161]">
                Turn any answer into a structured outline, export the full script to Google Docs or
                Notion, and book your filming morning onto Google Calendar without copying a line.
              </p>
            </div>

            <div className="relative lg:col-span-7">
              {/* Script notebook sheet */}
              <div className="rounded-2xl border-[1.5px] border-[#181719] bg-white p-5 shadow-[7px_7px_0_#FF98C1] sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAF3] pb-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#171717]">
                    <FileText size={16} className="text-[#4A2E8F]" aria-hidden="true" />
                    Script brief: monthly budget walkthrough
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#625D68]">12 min</span>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#171717]">
                  <span className="bg-[#FF98C1]/45 px-1 py-0.5 box-decoration-clone">
                    “Most budgeting videos list ten apps you’ll abandon by Friday. I fed 90 days of
                    real transactions into one simple sheet — here’s what stood out first.”
                  </span>
                </p>

                <ul className="mt-4 space-y-2 text-xs text-[#3F3A45]">
                  {[
                    ['0:00', 'Show the real spending mess vs. clean category chart'],
                    ['1:45', 'Export CSV & strip account details safely'],
                    ['5:10', 'Spot recurring leaks in four minutes flat'],
                    ['9:30', 'Link the reusable template & next-video prompt'],
                  ].map(([time, beat]) => (
                    <li key={time} className="flex items-center gap-3">
                      <span className="w-10 shrink-0 rounded bg-[#F1ECFF] py-0.5 text-center font-mono text-[11px] font-bold text-[#4A2E8F]">
                        {time}
                      </span>
                      <span>{beat}</span>
                    </li>
                  ))}
                </ul>

                {/* Export strip directly attached */}
                <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#EFEAF3] pt-4">
                  <span className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-1.5 text-xs font-bold text-[#171717]">
                    <GoogleDriveLogo className="h-4 w-4" />
                    Google Docs
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-1.5 text-xs font-bold text-[#171717]">
                    <NotionLogo className="h-4 w-4" />
                    Notion
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#181719] bg-[#EBFDF6] px-3 py-1.5 text-xs font-bold text-[#171717]">
                    <GoogleCalendarLogo className="h-4 w-4" />
                    Scheduled · Tue 28
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
