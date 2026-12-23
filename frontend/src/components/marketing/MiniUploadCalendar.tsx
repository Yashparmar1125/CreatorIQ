import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Calendar, CheckCircle2, FileText, Video } from 'lucide-react';
import { SPRING_PILL } from './motionTokens';
import { cn } from '../../lib/utils';

interface ScheduledSlot {
  day: number;
  weekday: string;
  title: string;
  time: string;
  place: string;
  dot: string;
  chipBg: string;
  kind: 'film' | 'script' | 'publish';
}

const SLOTS: ScheduledSlot[] = [
  {
    day: 12,
    weekday: 'Thu',
    title: 'Script ready: AI budget walkthrough',
    time: '2:00 PM',
    place: 'Google Docs',
    dot: '#7C5CD6',
    chipBg: '#F1ECFF',
    kind: 'script',
  },
  {
    day: 17,
    weekday: 'Tue',
    title: 'Film A-roll + screen capture',
    time: '10:00 AM',
    place: 'Google Calendar',
    dot: '#167A59',
    chipBg: '#EBFDF6',
    kind: 'film',
  },
  {
    day: 21,
    weekday: 'Sat',
    title: 'Publish & track 48h reach ratio',
    time: '9:00 AM',
    place: 'YouTube',
    dot: '#E0548A',
    chipBg: '#FFF1F7',
    kind: 'publish',
  },
];

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
// Compact 3-week preview window (days 9..29) so the CTA card stays balanced and lively.
const DAYS = Array.from({ length: 21 }, (_, i) => i + 9);

/**
 * Interactive upload calendar & event list adapted from 21st.dev's
 * `Calendar With Event List` (id 25353) and `Event Card` (id 45589),
 * rendered in CreatorIQ's light ink-bordered SaaS style.
 */
export const MiniUploadCalendar: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [selectedDay, setSelectedDay] = useState<number>(17);

  const activeSlot = SLOTS.find((s) => s.day === selectedDay) ?? SLOTS[1];

  return (
    <div className="w-full rounded-2xl border-[1.5px] border-[#181719] bg-white p-4 shadow-[6px_6px_0_#D9CEF5] sm:p-5">
      <div className="flex items-center justify-between border-b border-[#EFEAF3] pb-3">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#171717]">
          <Calendar size={14} className="text-[#4A2E8F]" aria-hidden="true" />
          Content schedule
        </span>
        <span className="font-mono text-[11px] font-semibold text-[#625D68]">Sample month</span>
      </div>

      {/* Weekday headers */}
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#6B6573]">
        {WEEKDAYS.map((wd) => (
          <span key={wd}>{wd}</span>
        ))}
      </div>

      {/* Clickable date grid */}
      <div className="mt-1.5 grid grid-cols-7 gap-1" role="group" aria-label="Sample filming dates">
        {DAYS.map((day) => {
          const slot = SLOTS.find((s) => s.day === day);
          const isSelected = day === activeSlot.day;

          if (!slot) {
            return (
              <span
                key={day}
                className="flex h-8 items-center justify-center rounded-lg font-mono text-[11px] text-[#77717F]"
              >
                {day}
              </span>
            );
          }

          return (
            <motion.button
              key={day}
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
              aria-pressed={isSelected}
              aria-label={`${slot.weekday} ${day}: ${slot.title}`}
              onClick={() => setSelectedDay(day)}
              className={cn(
                'relative flex h-8 cursor-pointer flex-col items-center justify-center rounded-lg border font-mono text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                isSelected
                  ? 'border-[#181719] text-white'
                  : 'border-[#E5E0E8] bg-[#FBFAF8] text-[#171717] hover:border-[#181719]'
              )}
            >
              {isSelected && (
                <motion.span
                  layoutId="mini-calendar-active-day"
                  transition={SPRING_PILL}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-[7px] bg-[#181719]"
                />
              )}
              <span className="relative z-10">{day}</span>
              <span
                className="relative z-10 mt-0.5 h-1 w-1 rounded-full"
                style={{ backgroundColor: isSelected ? '#91F5D3' : slot.dot }}
                aria-hidden="true"
              />
            </motion.button>
          );
        })}
      </div>

      {/* Active day event card */}
      <div
        className="mt-3.5 space-y-2 border-t border-[#EFEAF3] pt-3.5"
        aria-live="polite"
      >
        {SLOTS.map((slot) => {
          const selected = slot.day === activeSlot.day;
          return (
            <motion.button
              key={slot.day}
              type="button"
              whileHover={prefersReducedMotion ? undefined : { x: 2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              transition={{ duration: 0.16 }}
              onClick={() => setSelectedDay(slot.day)}
              style={{ backgroundColor: selected ? slot.chipBg : '#FFFFFF' }}
              className={cn(
                'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CD6]',
                selected ? 'border-[#181719]' : 'border-[#EFEAF3] hover:border-[#D9CEF5]'
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white border border-[#181719]/15"
                  style={{ color: slot.dot }}
                >
                  {slot.kind === 'film' ? (
                    <Video size={12} aria-hidden="true" />
                  ) : slot.kind === 'script' ? (
                    <FileText size={12} aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={12} aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-bold text-[#171717]">
                    {slot.title}
                  </span>
                  <span className="block text-[10px] text-[#625D68]">
                    {slot.weekday} {slot.day} · {slot.time} · {slot.place}
                  </span>
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
