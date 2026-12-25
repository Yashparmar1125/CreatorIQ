import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Activity, TrendingUp } from 'lucide-react';
import logo from '../../assets/logo.png';
import {
  GoogleCalendarLogo,
  GoogleDriveLogo,
  NotionLogo,
  YouTubeLogo,
} from '../brand/ConnectorIcons';
import { cn } from '../../lib/utils';

type NodeId = 'youtube' | 'radar' | 'outliers' | 'docs' | 'notion' | 'calendar';

interface FlowNode {
  id: NodeId;
  side: 'left' | 'right';
  label: string;
  sub: string;
  note: string;
  color: string;
  y: number;
  icon: React.ReactNode;
}

const LEFT_NODES: FlowNode[] = [
  {
    id: 'youtube',
    side: 'left',
    label: 'YouTube',
    sub: 'Your channel',
    note: 'Reads your uploads, retention, and baseline views (read-only OAuth).',
    color: '#FF98C1',
    y: 52,
    icon: <YouTubeLogo className="h-5 w-5" />,
  },
  {
    id: 'radar',
    side: 'left',
    label: 'Trends radar',
    sub: 'Rising topics',
    note: 'Clusters rising topics and scores how well they fit your channel.',
    color: '#91F5D3',
    y: 138,
    icon: <TrendingUp size={18} className="text-[#167A59]" aria-hidden="true" />,
  },
  {
    id: 'outliers',
    side: 'left',
    label: 'Small breakouts',
    sub: 'Beating average',
    note: 'Spots smaller channels getting far more views than their usual baseline.',
    color: '#C9BCF0',
    y: 224,
    icon: <Activity size={18} className="text-[#4A2E8F]" aria-hidden="true" />,
  },
];

const RIGHT_NODES: FlowNode[] = [
  {
    id: 'docs',
    side: 'right',
    label: 'Google Docs',
    sub: 'Full scripts',
    note: 'Exports structured briefs, hooks, and timestamped outlines in one click.',
    color: '#C9BCF0',
    y: 52,
    icon: <GoogleDriveLogo className="h-5 w-5" />,
  },
  {
    id: 'notion',
    side: 'right',
    label: 'Notion',
    sub: 'Notes & series',
    note: 'Saves video series plans and outlines straight into your workspace.',
    color: '#FF98C1',
    y: 138,
    icon: <NotionLogo className="h-5 w-5" />,
  },
  {
    id: 'calendar',
    side: 'right',
    label: 'Calendar',
    sub: 'Filming slots',
    note: 'Books filming mornings and deadlines directly onto Google Calendar.',
    color: '#91F5D3',
    y: 224,
    icon: <GoogleCalendarLogo className="h-5 w-5" />,
  },
];

const ALL_NODES = [...LEFT_NODES, ...RIGHT_NODES];

/**
 * Live Animated Beam Integration Hub adapted from 21st.dev patterns
 * (`Animated Beam` id 919 / `Animated Beam integration` id 52018),
 * styled in CreatorIQ's crisp ink-and-pastel system.
 */
export const CreatorWorkflowBeam: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<NodeId>('radar');

  const activeNode = ALL_NODES.find((n) => n.id === selectedId) ?? LEFT_NODES[1];

  return (
    <div className="rounded-3xl border-[1.5px] border-[#181719] bg-white p-4 shadow-[6px_6px_0_#E6DEFA] sm:p-6">
      <div className="flex items-center justify-between gap-2 pb-3 text-[11px] font-bold text-[#625D68]">
        <span className="whitespace-nowrap">Signals in</span>
        <span className="hidden font-mono text-[#4A2E8F] sm:inline">Hover or click a tool</span>
        <span className="whitespace-nowrap">Plans land in</span>
      </div>

      {/* Mobile stacked flow (< sm) for crisp readability at 320px */}
      <div className="space-y-3 sm:hidden">
        <div className="grid grid-cols-3 gap-2">
          {LEFT_NODES.map((node) => {
            const active = selectedId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(node.id)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] bg-white px-1.5 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                  active ? 'border-[#181719] bg-[#F6F3FF]' : 'border-[#E5E0E8]'
                )}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EFEAF3] bg-[#FBFAF8]">
                  {node.icon}
                </span>
                <span className="text-[10px] font-bold leading-tight text-[#171717]">
                  {node.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-2 py-1">
          <span className="h-px flex-1 bg-[#D9CEF5]" aria-hidden="true" />
          <span className="flex items-center gap-2 rounded-xl border-[1.5px] border-[#181719] bg-white px-3 py-1.5 shadow-[3px_3px_0_#D9CEF5]">
            <img src={logo} alt="CreatorIQ hub" className="h-5 w-5 object-contain" />
            <span className="text-xs font-bold text-[#171717]">CreatorIQ</span>
          </span>
          <span className="h-px flex-1 bg-[#D9CEF5]" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {RIGHT_NODES.map((node) => {
            const active = selectedId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(node.id)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] bg-white px-1.5 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                  active ? 'border-[#181719] bg-[#F6F3FF]' : 'border-[#E5E0E8]'
                )}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EFEAF3] bg-[#FBFAF8]">
                  {node.icon}
                </span>
                <span className="text-[10px] font-bold leading-tight text-[#171717]">
                  {node.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tablet & Desktop Animated Beam Canvas */}
      <div className="relative hidden h-[276px] w-full sm:block">
        {/* SVG Bezier Curves + Flowing Beams */}
        <svg
          viewBox="0 0 480 276"
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {LEFT_NODES.map((node, idx) => {
            const d = `M 92 ${node.y} C 165 ${node.y}, 178 138, 240 138`;
            const active = selectedId === node.id;
            return (
              <g key={node.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={active ? '#181719' : '#DFD8E8'}
                  strokeWidth={active ? 2.2 : 1.5}
                />
                {!prefersReducedMotion && (
                  <motion.path
                    d={d}
                    fill="none"
                    stroke={node.color === '#C9BCF0' ? '#7C5CD6' : node.color === '#91F5D3' ? '#167A59' : '#E0548A'}
                    strokeWidth={active ? 3 : 2.2}
                    strokeLinecap="round"
                    initial={{ pathLength: 0.22, pathOffset: 0, opacity: 0.85 }}
                    animate={{ pathOffset: [0, 1] }}
                    transition={{
                      duration: 2.3 + idx * 0.35,
                      repeat: Infinity,
                      ease: 'linear',
                      delay: idx * 0.3,
                    }}
                  />
                )}
              </g>
            );
          })}

          {RIGHT_NODES.map((node, idx) => {
            const d = `M 240 138 C 302 138, 315 ${node.y}, 388 ${node.y}`;
            const active = selectedId === node.id;
            return (
              <g key={node.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={active ? '#181719' : '#DFD8E8'}
                  strokeWidth={active ? 2.2 : 1.5}
                />
                {!prefersReducedMotion && (
                  <motion.path
                    d={d}
                    fill="none"
                    stroke={node.color === '#C9BCF0' ? '#7C5CD6' : node.color === '#91F5D3' ? '#167A59' : '#E0548A'}
                    strokeWidth={active ? 3 : 2.2}
                    strokeLinecap="round"
                    initial={{ pathLength: 0.22, pathOffset: 0, opacity: 0.85 }}
                    animate={{ pathOffset: [0, 1] }}
                    transition={{
                      duration: 2.4 + idx * 0.3,
                      repeat: Infinity,
                      ease: 'linear',
                      delay: 0.5 + idx * 0.35,
                    }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Left Nodes (exact vertical match to SVG y = 52, 138, 224) */}
        <div className="absolute inset-y-0 left-0 w-[144px]">
          {LEFT_NODES.map((node) => {
            const active = selectedId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                aria-pressed={active}
                onMouseEnter={() => setSelectedId(node.id)}
                onFocus={() => setSelectedId(node.id)}
                onClick={() => setSelectedId(node.id)}
                style={{
                  top: `${node.y}px`,
                  boxShadow: active ? `3px 3px 0 ${node.color}` : undefined,
                }}
                className={cn(
                  'absolute left-0 z-10 flex w-full -translate-y-1/2 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] bg-white px-2.5 py-2 text-left transition-[border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                  active
                    ? 'border-[#181719] scale-[1.02]'
                    : 'border-[#E5E0E8] hover:border-[#181719]'
                )}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#EFEAF3] bg-[#FBFAF8]">
                  {node.icon}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-xs font-bold text-[#171717]">
                    {node.label}
                  </span>
                  <span className="block truncate text-[10px] text-[#625D68]">
                    {node.sub}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Center CreatorIQ Hub (pulses gently when switching nodes) */}
        <div className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
          <motion.div
            key={selectedId}
            initial={prefersReducedMotion ? false : { scale: 0.94 }}
            animate={{ scale: [0.94, 1.05, 1] }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-[74px] w-[74px] flex-col items-center justify-center rounded-2xl border-[1.5px] border-[#181719] bg-white shadow-[5px_5px_0_#D9CEF5]"
          >
            <img src={logo} alt="CreatorIQ hub" className="h-9 w-9 object-contain" />
          </motion.div>
          <span className="mt-2 block text-center text-[11px] font-bold text-[#171717]">
            CreatorIQ
          </span>
        </div>

        {/* Right Nodes (exact vertical match to SVG y = 52, 138, 224) */}
        <div className="absolute inset-y-0 right-0 w-[144px]">
          {RIGHT_NODES.map((node) => {
            const active = selectedId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                aria-pressed={active}
                onMouseEnter={() => setSelectedId(node.id)}
                onFocus={() => setSelectedId(node.id)}
                onClick={() => setSelectedId(node.id)}
                style={{
                  top: `${node.y}px`,
                  boxShadow: active ? `3px 3px 0 ${node.color}` : undefined,
                }}
                className={cn(
                  'absolute right-0 z-10 flex w-full -translate-y-1/2 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] bg-white px-2.5 py-2 text-left transition-[border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                  active
                    ? 'border-[#181719] scale-[1.02]'
                    : 'border-[#E5E0E8] hover:border-[#181719]'
                )}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#EFEAF3] bg-[#FBFAF8]">
                  {node.icon}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-xs font-bold text-[#171717]">
                    {node.label}
                  </span>
                  <span className="block truncate text-[10px] text-[#625D68]">
                    {node.sub}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive live description bar */}
      <div
        className="mt-3 min-h-[42px] overflow-hidden rounded-xl border border-[#ECE6F0] bg-[#FBFAF8] px-3.5 py-2.5 text-xs"
        aria-live="polite"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeNode.id}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="flex items-center gap-2.5"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#181719]/40"
              style={{ backgroundColor: activeNode.color }}
              aria-hidden="true"
            />
            <span className="text-[#3F3A45]">
              <strong className="text-[#171717]">{activeNode.label}:</strong> {activeNode.note}
            </span>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
