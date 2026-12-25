import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../../lib/api';
import {
  ArrowRight,
  Bell,
  Check,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

interface ProactiveBriefItem {
  id: string;
  brief_type: string;
  title: string;
  summary: string;
  payload: {
    generated_for_week?: string;
    top_opportunity_bets?: {
      rank: number;
      topic: string;
      opportunity_score: number;
      lifecycle: string;
      why_now?: string;
    }[];
    competitor_breakout_highlights?: {
      channel_name: string;
      title: string;
      reach_multiplier: number;
      view_count: number;
      video_url?: string;
    }[];
    active_pipeline_focus?: {
      project_id: string;
      working_title: string;
      stage: string;
    }[];
  };
  is_read: boolean;
  created_at?: string;
}

const BRIEF_TYPE_LABELS: Record<string, { label: string; className: string }> = {
  weekly_opportunity: {
    label: 'Weekly Brief',
    className: 'border-[#D9CEF5] bg-[#F1ECFF] text-[#4A2E8F]',
  },
  breakout_digest: {
    label: 'Breakout Alert',
    className: 'border-[#B8EED8] bg-[#E8FBF4] text-[#0F5C43]',
  },
  post_mortem_alert: {
    label: 'Post-Mortem',
    className: 'border-[#F2C6D8] bg-[#FFF0F6] text-[#8F2453]',
  },
};

export const ProactiveBriefsPanel: React.FC = () => {
  const navigate = useNavigate();
  const [briefs, setBriefs] = useState<ProactiveBriefItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBriefs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/studio/briefs', { params: { limit: 6 } });
      setBriefs(data?.data?.briefs || []);
    } catch {
      setError('Unable to load executive briefs right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBriefs();
  }, [loadBriefs]);

  const handleGenerateWeekly = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const { data } = await api.post('/studio/briefs/generate-weekly');
      const created = data?.data as ProactiveBriefItem | undefined;
      if (created) {
        setBriefs((prev) => [created, ...prev.filter((b) => b.id !== created.id)].slice(0, 6));
      } else {
        await loadBriefs();
      }
    } catch {
      setError('Could not generate your weekly brief. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleMarkRead = async (briefId: string) => {
    try {
      await api.post(`/studio/briefs/${briefId}/read`);
      setBriefs((prev) => prev.map((b) => (b.id === briefId ? { ...b, is_read: true } : b)));
    } catch {
      // Non-blocking
    }
  };

  const unreadCount = briefs.filter((b) => !b.is_read).length;

  return (
    <section className="mt-12" aria-label="Executive creator briefs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-sora text-base font-bold text-[#171717]">
              Executive opportunity briefs
            </h2>
            {unreadCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-[#D9CEF5] bg-[#F1ECFF] px-2 py-0.5 text-[10px] font-bold text-[#4A2E8F]">
                {unreadCount} new
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#625D68]">
            Proactive Monday opportunity summaries, competitor breakouts, and closed-loop post-mortems.
          </p>
        </div>

        <button
          type="button"
          disabled={isGenerating}
          onClick={handleGenerateWeekly}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F27DA8] bg-[#FF98C1] px-3.5 py-1.5 text-xs font-bold text-[#171717] transition-colors hover:bg-[#FF8AB8] disabled:opacity-55"
        >
          {isGenerating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>{isGenerating ? 'Generating…' : 'Generate weekly brief'}</span>
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-xl border border-[#F5C6CE] bg-[#FDECEF] px-3.5 py-2 text-xs text-[#B42332]">
          {error}
        </p>
      )}

      {isLoading ? (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2" aria-hidden="true">
          <div className="h-36 animate-pulse rounded-2xl bg-[#F1EEF5]" />
          <div className="h-36 animate-pulse rounded-2xl bg-[#F1EEF5]" />
        </div>
      ) : briefs.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[#E5E0E8] bg-white p-7 text-center">
          <Bell className="mx-auto h-5 w-5 text-[#A79FB0]" />
          <p className="mt-2 text-sm font-semibold text-[#171717]">No briefs generated yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#77717F]">
            Generate your first weekly brief to combine your top trend bets, competitor breakouts,
            and active production projects into one scannable digest.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {briefs.slice(0, 4).map((brief) => {
            const meta = BRIEF_TYPE_LABELS[brief.brief_type] || {
              label: 'Brief',
              className: 'border-[#E5E0E8] bg-[#FBFAF8] text-[#625D68]',
            };
            const topBets = brief.payload?.top_opportunity_bets || [];
            const topBetTopic = topBets[0]?.topic;

            return (
              <article
                key={brief.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  brief.is_read
                    ? 'border-[#E5E0E8] bg-white'
                    : 'border-[#D9CEF5] bg-[#F6F3FF]/65'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                    {brief.created_at && (
                      <span className="text-[11px] text-[#77717F]">
                        {new Date(brief.created_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2.5 text-[13.5px] font-bold leading-snug text-[#171717]">
                    {brief.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#625D68]">{brief.summary}</p>

                  {topBets.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-xl border border-[#EFEBF2] bg-white p-2.5">
                      {topBets.slice(0, 2).map((bet) => (
                        <div
                          key={bet.rank}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="flex items-center gap-1.5 truncate font-semibold text-[#171717]">
                            <TrendingUp className="h-3 w-3 shrink-0 text-[#167A59]" />
                            <span className="truncate">{bet.topic}</span>
                          </span>
                          <span className="shrink-0 rounded-md border border-[#B8EED8] bg-[#E8FBF4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0F5C43]">
                            {Math.round(bet.opportunity_score)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEBF2] pt-3">
                  {!brief.is_read ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(brief.id)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#625D68] hover:text-[#171717]"
                    >
                      <Check className="h-3.5 w-3.5 text-[#167A59]" />
                      Mark read
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#77717F]">Reviewed</span>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      navigate('/app/strategy', {
                        state: {
                          prompt: topBetTopic
                            ? `Build a high-conviction video strategy and opening hook for '${topBetTopic}' from my weekly brief.`
                            : `Help me prioritize my weekly brief: ${brief.title}`,
                        },
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#4A2E8F] hover:text-[#171717]"
                  >
                    <span>Plan in Copilot</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
