import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../lib/api';
import { formatCompactNumber } from '../../../lib/viewEstimator';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Plus,
  Radar,
  RefreshCw,
  Trash2,
} from 'lucide-react';

interface TrackedCompetitorItem {
  id: string;
  youtube_channel_id: string;
  channel_name: string;
  handle?: string | null;
  subscriber_count: number;
  median_views_30d: number;
  niche?: string | null;
  last_synced_at?: string | null;
}

interface CompetitorAlertItem {
  id: string;
  channel_name: string;
  youtube_video_id: string;
  video_url: string;
  title: string;
  view_count: number;
  channel_median_views: number;
  reach_multiplier: number;
  is_acknowledged: boolean;
  published_at?: string | null;
}

export const CompetitorRadarPanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(true);
  const [competitors, setCompetitors] = useState<TrackedCompetitorItem[]>([]);
  const [alerts, setAlerts] = useState<CompetitorAlertItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  const [channelIdInput, setChannelIdInput] = useState('');
  const [channelNameInput, setChannelNameInput] = useState('');
  const [nicheInput, setNicheInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRadar = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [compRes, alertRes] = await Promise.all([
        api.get('/competitors'),
        api.get('/competitors/alerts', { params: { min_multiplier: 2.0, limit: 8 } }),
      ]);
      setCompetitors(compRes.data?.data?.competitors || []);
      setAlerts(alertRes.data?.data?.alerts || []);
    } catch {
      setError('Could not load Competitor Breakout Radar.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRadar();
  }, [loadRadar]);

  const handleTrackCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    const cid = channelIdInput.trim();
    if (!cid) return;
    setIsAdding(true);
    setError(null);
    setStatusMessage(null);
    try {
      await api.post('/competitors', {
        youtube_channel_id: cid,
        channel_name: channelNameInput.trim() || undefined,
        niche: nicheInput.trim() || undefined,
      });
      setChannelIdInput('');
      setChannelNameInput('');
      setNicheInput('');
      setShowAddForm(false);
      setStatusMessage('Channel added to radar. Run a breakout scan to fetch recent uploads.');
      await loadRadar();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to track channel. Check the channel ID.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleUntrack = async (id: string) => {
    try {
      await api.delete(`/competitors/${id}`);
      setCompetitors((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError('Could not remove channel.');
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    setError(null);
    setStatusMessage(null);
    try {
      const { data } = await api.post('/competitors/sync', { min_multiplier: 2.5, max_age_days: 14 });
      const s = data?.data || {};
      setStatusMessage(
        `Scanned ${s.competitors_synced ?? 0} channel(s) — ${s.new_breakout_alerts ?? 0} new breakout alert(s) found.`
      );
      await loadRadar();
    } catch {
      setError('Breakout scan failed. Please verify YouTube API connectivity.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAcknowledge = async (alertId: string) => {
    try {
      await api.post(`/competitors/alerts/${alertId}/acknowledge`);
      setAlerts((prev) =>
        prev.map((a) => (a.id === alertId ? { ...a, is_acknowledged: true } : a))
      );
    } catch {
      // Non-blocking
    }
  };

  const unackedCount = alerts.filter((a) => !a.is_acknowledged).length;

  return (
    <section className="mt-8 rounded-2xl border border-[#E5E0E8] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D9CEF5] bg-[#F6F3FF] text-[#4A2E8F]">
            <Radar className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-sora text-sm font-bold text-[#171717]">
                Competitor Breakout Radar
              </h2>
              <span className="rounded-full border border-[#E5E0E8] bg-[#FBFAF8] px-2 py-0.5 text-[10px] font-semibold text-[#625D68]">
                {competitors.length} tracked
              </span>
              {unackedCount > 0 && (
                <span className="rounded-full border border-[#B8EED8] bg-[#E8FBF4] px-2 py-0.5 text-[10px] font-bold text-[#0F5C43]">
                  {unackedCount} breakout{unackedCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#625D68]">
              Tracks peer channels at 2 API units each and flags uploads beating their 30-day median by ≥ 2.5x.
            </p>
          </div>
          <span className="ml-1 text-[#77717F]">
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setShowAddForm((v) => !v);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E0E8] bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] transition-colors hover:border-[#C9BCF0] hover:bg-[#F6F3FF]"
          >
            <Plus className="h-3.5 w-3.5 text-[#4A2E8F]" />
            Track channel
          </button>

          <button
            type="button"
            disabled={isSyncing || competitors.length === 0}
            onClick={handleSync}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F27DA8] bg-[#FF98C1] px-3.5 py-1.5 text-xs font-bold text-[#171717] transition-colors hover:bg-[#FF8AB8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSyncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Scan breakouts
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-[#EFEBF2] px-5 py-4 space-y-4">
          {showAddForm && (
            <form
              onSubmit={handleTrackCompetitor}
              className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#D9CEF5] bg-[#F6F3FF]/70 p-3.5 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                value={channelIdInput}
                onChange={(e) => setChannelIdInput(e.target.value)}
                placeholder="YouTube Channel ID (e.g. UC...)"
                className="rounded-lg border border-[#E5E0E8] bg-white px-3 py-2 text-xs text-[#171717] placeholder-[#9B94A5] focus:border-[#7C5CD6] focus:outline-none"
              />
              <input
                type="text"
                value={channelNameInput}
                onChange={(e) => setChannelNameInput(e.target.value)}
                placeholder="Channel name (optional)"
                className="rounded-lg border border-[#E5E0E8] bg-white px-3 py-2 text-xs text-[#171717] placeholder-[#9B94A5] focus:border-[#7C5CD6] focus:outline-none"
              />
              <input
                type="text"
                value={nicheInput}
                onChange={(e) => setNicheInput(e.target.value)}
                placeholder="Niche (e.g. Tech, Finance)"
                className="rounded-lg border border-[#E5E0E8] bg-white px-3 py-2 text-xs text-[#171717] placeholder-[#9B94A5] focus:border-[#7C5CD6] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isAdding}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#F27DA8] bg-[#FF98C1] px-3 py-2 text-xs font-bold text-[#171717] hover:bg-[#FF8AB8] disabled:opacity-50"
              >
                {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save channel'}
              </button>
            </form>
          )}

          {statusMessage && (
            <p className="rounded-xl border border-[#B8EED8] bg-[#E8FBF4] px-3.5 py-2 text-xs font-medium text-[#0F5C43]">
              {statusMessage}
            </p>
          )}
          {error && (
            <p className="rounded-xl border border-[#F5C6CE] bg-[#FDECEF] px-3.5 py-2 text-xs text-[#B42332]">
              {error}
            </p>
          )}

          {/* Tracked channels pills */}
          {competitors.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {competitors.map((c) => (
                <div
                  key={c.id}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-1 text-xs"
                >
                  <span className="font-semibold text-[#171717]">{c.channel_name}</span>
                  {c.median_views_30d > 0 && (
                    <span className="font-mono text-[11px] text-[#77717F]">
                      med {formatCompactNumber(c.median_views_30d)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleUntrack(c.id)}
                    aria-label={`Untrack ${c.channel_name}`}
                    className="cursor-pointer text-[#A79FB0] hover:text-[#B42332]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Breakout alerts grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-hidden="true">
              <div className="h-28 animate-pulse rounded-xl bg-[#F1EEF5]" />
              <div className="h-28 animate-pulse rounded-xl bg-[#F1EEF5]" />
            </div>
          ) : alerts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E0E8] bg-[#FBFAF8] p-5 text-center">
              <p className="text-xs font-semibold text-[#171717]">No competitor breakouts detected yet</p>
              <p className="mt-1 text-[11px] text-[#77717F]">
                {competitors.length === 0
                  ? 'Add 3–5 peer channels in your niche to automatically catch outlier topics before they saturate.'
                  : 'Click "Scan breakouts" above to check recent uploads against each channel’s trimmed median.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {alerts.map((al) => (
                <article
                  key={al.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                    al.is_acknowledged
                      ? 'border-[#E5E0E8] bg-[#FBFAF8]'
                      : 'border-[#B8EED8] bg-[#F4FDF9]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#625D68]">{al.channel_name}</span>
                      <span className="rounded-full border border-[#B8EED8] bg-[#E8FBF4] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F5C43]">
                        {al.reach_multiplier.toFixed(1)}x median
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-xs font-bold leading-snug text-[#171717]">
                      {al.title}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-[#625D68]">
                      {formatCompactNumber(al.view_count)} views vs. {formatCompactNumber(al.channel_median_views)} baseline
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0E8]/70 pt-2.5">
                    <div className="flex items-center gap-3">
                      <a
                        href={al.video_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#625D68] hover:text-[#171717]"
                      >
                        Watch <ExternalLink className="h-3 w-3" />
                      </a>
                      {!al.is_acknowledged && (
                        <button
                          type="button"
                          onClick={() => void handleAcknowledge(al.id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#167A59] hover:text-[#0F5C43]"
                        >
                          <Check className="h-3 w-3" /> Acknowledge
                        </button>
                      )}
                    </div>

                    <Link
                      to={`/app/planner?tab=hooks&videoId=${encodeURIComponent(al.youtube_video_id)}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4A2E8F] hover:text-[#171717]"
                    >
                      Deconstruct hook <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
