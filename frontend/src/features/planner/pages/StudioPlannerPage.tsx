import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../../../lib/api';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Plus,
  Sparkles,
} from 'lucide-react';

type StudioTab = 'pipeline' | 'packaging' | 'hooks';

interface StudioProjectItem {
  id: string;
  topic: string;
  working_title: string;
  stage: string;
  predicted_opportunity_score?: number | null;
  baseline_channel_median_views?: number | null;
  published_youtube_video_id?: string | null;
  outcome_multiplier?: number | null;
  outcome_verdict: string;
  post_mortem?: {
    observed_views?: number;
    baseline_median_views?: number;
    outcome_multiplier?: number;
    outcome_verdict?: string;
    calibration_note?: string | null;
    diagnoses?: string[];
    next_actions?: string[];
  } | null;
  updated_at?: string;
}

const NEXT_STAGE_MAP: Record<string, { stage: string; label: string }[]> = {
  idea: [{ stage: 'research', label: 'Move to Research' }],
  research: [{ stage: 'script', label: 'Move to Script' }],
  script: [{ stage: 'film', label: 'Move to Film' }],
  film: [{ stage: 'edit', label: 'Move to Edit' }],
  edit: [
    { stage: 'scheduled', label: 'Mark Scheduled' },
    { stage: 'published', label: 'Mark Published' },
  ],
  scheduled: [{ stage: 'published', label: 'Mark Published' }],
  published: [],
  post_mortem: [],
  archived: [{ stage: 'idea', label: 'Restore to Idea' }],
};

const STAGE_BADGE: Record<string, string> = {
  idea: 'border-[#E5E0E8] bg-[#FBFAF8] text-[#625D68]',
  research: 'border-[#D9CEF5] bg-[#F1ECFF] text-[#4A2E8F]',
  script: 'border-[#D9CEF5] bg-[#F1ECFF] text-[#4A2E8F]',
  film: 'border-[#F2C6D8] bg-[#FFF0F6] text-[#8F2453]',
  edit: 'border-[#F2C6D8] bg-[#FFF0F6] text-[#8F2453]',
  scheduled: 'border-[#B8EED8] bg-[#E8FBF4] text-[#0F5C43]',
  published: 'border-[#B8EED8] bg-[#E8FBF4] text-[#0F5C43]',
  post_mortem: 'border-[#B8EED8] bg-[#E8FBF4] text-[#0F5C43]',
  archived: 'border-[#E5E0E8] bg-[#FBFAF8] text-[#77717F]',
};

const MetricBar: React.FC<{ label: string; value: number }> = ({ label, value }) => {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const tone =
    clamped >= 75 ? 'bg-[#167A59]' : clamped >= 50 ? 'bg-[#7C5CD6]' : 'bg-[#B42332]';
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#625D68]">{label}</span>
        <span className="font-mono font-bold text-[#171717]">{Math.round(clamped)}/100</span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#F1EEF5]">
        <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
};

export const StudioPlannerPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as StudioTab) || 'pipeline';
  const [activeTab, setActiveTab] = useState<StudioTab>(
    ['pipeline', 'packaging', 'hooks'].includes(initialTab) ? initialTab : 'pipeline'
  );

  // ── 1. Pipeline & Closed-Loop Attribution State ───────────────────────────
  const [projects, setProjects] = useState<StudioProjectItem[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTopic, setNewTopic] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newBaseline, setNewBaseline] = useState('10000');
  const [isCreating, setIsCreating] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);

  const [postMortemProjectId, setPostMortemProjectId] = useState<string | null>(null);
  const [pmVideoId, setPmVideoId] = useState('');
  const [pmViews, setPmViews] = useState('');
  const [pmCtr, setPmCtr] = useState('');
  const [pmAvp, setPmAvp] = useState('');
  const [isRunningPm, setIsRunningPm] = useState(false);

  // ── 2. Packaging Lab State ────────────────────────────────────────────────
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgThumbText, setPkgThumbText] = useState('');
  const [pkgThumbUrl, setPkgThumbUrl] = useState('');
  const [pkgTopic, setPkgTopic] = useState('');
  const [pkgCompeting, setPkgCompeting] = useState('');
  const [isScoringPkg, setIsScoringPkg] = useState(false);
  const [pkgResult, setPkgResult] = useState<any>(null);
  const [pkgError, setPkgError] = useState<string | null>(null);

  // ── 3. Hook Analyzer State ────────────────────────────────────────────────
  const [hookVideoId, setHookVideoId] = useState(searchParams.get('videoId') || '');
  const [hookScript, setHookScript] = useState('');
  const [hookUseLlm, setHookUseLlm] = useState(false);
  const [isAnalyzingHook, setIsAnalyzingHook] = useState(false);
  const [hookResult, setHookResult] = useState<any>(null);
  const [hookError, setHookError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    setPipelineError(null);
    try {
      const { data } = await api.get('/studio/projects');
      setProjects(data?.data?.projects || []);
    } catch {
      setPipelineError('Unable to load studio projects.');
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as StudioTab | null;
    if (tabParam && ['pipeline', 'packaging', 'hooks'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
    const vid = searchParams.get('videoId');
    if (vid) {
      setHookVideoId(vid);
    }
  }, [searchParams]);

  const switchTab = (tab: StudioTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopic.trim() || !newTitle.trim()) return;
    setIsCreating(true);
    setPipelineError(null);
    try {
      await api.post('/studio/projects', {
        topic: newTopic.trim(),
        working_title: newTitle.trim(),
        baseline_channel_median_views: Number(newBaseline) || undefined,
      });
      setNewTopic('');
      setNewTitle('');
      setShowCreateForm(false);
      await loadProjects();
    } catch (err: any) {
      setPipelineError(err.response?.data?.detail || 'Could not create studio project.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleAdvanceStage = async (projectId: string, nextStage: string) => {
    setPipelineError(null);
    try {
      await api.patch(`/studio/projects/${projectId}/stage`, { stage: nextStage });
      await loadProjects();
    } catch (err: any) {
      setPipelineError(err.response?.data?.detail || 'Stage transition rejected.');
    }
  };

  const handleRunPostMortem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postMortemProjectId || !pmVideoId.trim()) return;
    setIsRunningPm(true);
    setPipelineError(null);
    try {
      await api.post(`/studio/projects/${postMortemProjectId}/post-mortem`, {
        published_youtube_video_id: pmVideoId.trim(),
        observed_views: pmViews.trim() ? Number(pmViews) : undefined,
        ctr_pct: pmCtr.trim() ? Number(pmCtr) : undefined,
        avg_view_pct: pmAvp.trim() ? Number(pmAvp) : undefined,
      });
      setPostMortemProjectId(null);
      setPmVideoId('');
      setPmViews('');
      setPmCtr('');
      setPmAvp('');
      await loadProjects();
    } catch (err: any) {
      setPipelineError(err.response?.data?.detail || 'Failed to compute closed-loop attribution.');
    } finally {
      setIsRunningPm(false);
    }
  };

  const handleEvaluatePackaging = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgTitle.trim()) return;
    setIsScoringPkg(true);
    setPkgError(null);
    try {
      const competingList = pkgCompeting
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const { data } = await api.post('/studio/packaging/evaluate', {
        title: pkgTitle.trim(),
        thumbnail_text: pkgThumbText.trim(),
        thumbnail_url: pkgThumbUrl.trim() || undefined,
        topic: pkgTopic.trim(),
        competing_titles: competingList,
        use_vision_llm: Boolean(pkgThumbUrl.trim()),
      });
      setPkgResult(data?.data || null);
    } catch (err: any) {
      setPkgError(err.response?.data?.detail || 'Packaging evaluation failed.');
    } finally {
      setIsScoringPkg(false);
    }
  };

  const handleAnalyzeHook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hookVideoId.trim() && !hookScript.trim()) return;
    setIsAnalyzingHook(true);
    setHookError(null);
    try {
      const { data } = await api.post('/studio/hooks/analyze', {
        youtube_video_id: hookVideoId.trim() || undefined,
        transcript_text: hookScript.trim() || undefined,
        use_llm_blueprint: hookUseLlm,
      });
      setHookResult(data?.data || null);
    } catch (err: any) {
      setHookError(err.response?.data?.detail || 'Hook analysis failed.');
    } finally {
      setIsAnalyzingHook(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-12">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0E8] pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D9CEF5] bg-[#F1ECFF] px-3 py-1 text-[11px] font-bold text-[#4A2E8F]">
            <Film className="h-3.5 w-3.5" />
            Creator Studio Workspace
          </span>
          <h1 className="mt-2.5 font-sora text-2xl font-extrabold tracking-tight text-[#171717]">
            Plan, Package &amp; Measure Every Upload
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#625D68] sm:text-sm">
            Move video bets from idea to post-mortem, test Title + Thumbnail synergy before filming, and deconstruct opening 30-second hooks.
          </p>
        </div>

        {/* Workspace Tab Selector */}
        <div
          role="tablist"
          aria-label="Studio workspace views"
          className="inline-flex rounded-full border border-[#E5E0E8] bg-white p-1"
        >
          {[
            { id: 'pipeline' as const, label: 'Execution & Attribution', Icon: ClipboardCheck },
            { id: 'packaging' as const, label: 'Packaging Lab', Icon: ImageIcon },
            { id: 'hooks' as const, label: 'Hook Analyzer', Icon: Mic },
          ].map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => switchTab(id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#F1ECFF] text-[#4A2E8F]'
                    : 'text-[#625D68] hover:text-[#171717]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── TAB 1: EXECUTION PIPELINE & CLOSED-LOOP ATTRIBUTION ───────────── */}
      {activeTab === 'pipeline' && (
        <section className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-sora text-base font-bold text-[#171717]">
                Active Content Pipeline ({projects.length})
              </h2>
              <p className="text-xs text-[#625D68]">
                Enforced stage workflow: Idea → Research → Script → Film → Edit → Scheduled → Published → Post-Mortem.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F27DA8] bg-[#FF98C1] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#FF8AB8]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              New video project
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={handleCreateProject}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-[#D9CEF5] bg-[#F6F3FF]/70 p-4 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="Core topic (e.g. Local AI Agents)"
                className="rounded-xl border border-[#E5E0E8] bg-white px-3 py-2 text-xs text-[#171717] placeholder-[#9B94A5] focus:border-[#7C5CD6] focus:outline-none"
              />
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Working video title"
                className="rounded-xl border border-[#E5E0E8] bg-white px-3 py-2 text-xs text-[#171717] placeholder-[#9B94A5] focus:border-[#7C5CD6] focus:outline-none sm:col-span-2"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={newBaseline}
                  onChange={(e) => setNewBaseline(e.target.value)}
                  placeholder="Median views"
                  title="Your channel's typical median views per video"
                  className="w-28 rounded-xl border border-[#E5E0E8] bg-white px-2.5 py-2 text-xs text-[#171717] focus:border-[#7C5CD6] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 cursor-pointer rounded-xl border border-[#F27DA8] bg-[#FF98C1] px-3 py-2 text-xs font-bold text-[#171717] hover:bg-[#FF8AB8] disabled:opacity-50"
                >
                  {isCreating ? 'Creating…' : 'Create'}
                </button>
              </div>
            </form>
          )}

          {pipelineError && (
            <p className="rounded-xl border border-[#F5C6CE] bg-[#FDECEF] px-4 py-2.5 text-xs text-[#B42332]">
              {pipelineError}
            </p>
          )}

          {isLoadingProjects ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="h-36 animate-pulse rounded-2xl bg-[#F1EEF5]" />
              <div className="h-36 animate-pulse rounded-2xl bg-[#F1EEF5]" />
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E0E8] bg-white p-10 text-center">
              <ClipboardCheck className="mx-auto h-6 w-6 text-[#A79FB0]" />
              <p className="mt-2 text-sm font-semibold text-[#171717]">No studio projects yet</p>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#77717F]">
                Create your first project to track production stages and measure whether your published video beat your channel median baseline.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {projects.map((p) => {
                const nextActions = NEXT_STAGE_MAP[p.stage] || [];
                const isPmOpen = postMortemProjectId === p.id;
                return (
                  <article
                    key={p.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E5E0E8] bg-white p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            STAGE_BADGE[p.stage] || STAGE_BADGE.idea
                          }`}
                        >
                          {p.stage.replace('_', ' ')}
                        </span>
                        {p.outcome_multiplier != null && (
                          <span className="rounded-full border border-[#B8EED8] bg-[#E8FBF4] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0F5C43]">
                            {p.outcome_multiplier.toFixed(2)}x baseline · {p.outcome_verdict.replace('_', ' ')}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2.5 text-sm font-bold text-[#171717]">{p.working_title}</h3>
                      <p className="mt-0.5 text-xs text-[#625D68]">Topic: {p.topic}</p>

                      {p.post_mortem?.diagnoses && p.post_mortem.diagnoses.length > 0 && (
                        <div className="mt-3 rounded-xl border border-[#D9CEF5] bg-[#F6F3FF] p-3 text-xs">
                          <p className="font-bold text-[#4A2E8F]">Closed-Loop Diagnosis</p>
                          <p className="mt-1 text-[#171717]">{p.post_mortem.diagnoses[0]}</p>
                          {p.post_mortem.next_actions?.[0] && (
                            <p className="mt-1 text-[#625D68]">
                              Next: {p.post_mortem.next_actions[0]}
                            </p>
                          )}
                        </div>
                      )}

                      {isPmOpen && (
                        <form
                          onSubmit={handleRunPostMortem}
                          className="mt-3 space-y-2 rounded-xl border border-[#D9CEF5] bg-[#FBFAF8] p-3"
                        >
                          <p className="text-[11px] font-bold text-[#171717]">
                            Run Closed-Loop Post-Mortem Attribution
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              value={pmVideoId}
                              onChange={(e) => setPmVideoId(e.target.value)}
                              placeholder="YouTube Video ID *"
                              className="col-span-2 rounded-lg border border-[#E5E0E8] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
                            />
                            <input
                              type="number"
                              min={0}
                              value={pmViews}
                              onChange={(e) => setPmViews(e.target.value)}
                              placeholder="Observed 7d views (opt)"
                              className="rounded-lg border border-[#E5E0E8] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
                            />
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              max={100}
                              value={pmCtr}
                              onChange={(e) => setPmCtr(e.target.value)}
                              placeholder="CTR % (e.g. 6.4)"
                              className="rounded-lg border border-[#E5E0E8] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
                            />
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              max={200}
                              value={pmAvp}
                              onChange={(e) => setPmAvp(e.target.value)}
                              placeholder="Avg View % (e.g. 52)"
                              className="col-span-2 rounded-lg border border-[#E5E0E8] bg-white px-2.5 py-1.5 text-xs text-[#171717]"
                            />
                          </div>
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setPostMortemProjectId(null)}
                              className="cursor-pointer rounded-lg border border-[#E5E0E8] bg-white px-3 py-1 text-xs font-semibold text-[#625D68]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isRunningPm}
                              className="cursor-pointer rounded-lg border border-[#F27DA8] bg-[#FF98C1] px-3 py-1 text-xs font-bold text-[#171717] disabled:opacity-50"
                            >
                              {isRunningPm ? 'Evaluating…' : 'Grade outcome'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEBF2] pt-3">
                      <div className="flex flex-wrap gap-2">
                        {nextActions.map((act) => (
                          <button
                            key={act.stage}
                            type="button"
                            onClick={() => void handleAdvanceStage(p.id, act.stage)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-1 text-xs font-semibold text-[#171717] hover:border-[#C9BCF0] hover:bg-[#F6F3FF]"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="h-3 w-3 text-[#4A2E8F]" />
                          </button>
                        ))}
                      </div>

                      {p.stage === 'published' && !isPmOpen && (
                        <button
                          type="button"
                          onClick={() => {
                            setPostMortemProjectId(p.id);
                            setPmVideoId(p.published_youtube_video_id || '');
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F27DA8] bg-[#FF98C1] px-3 py-1 text-xs font-bold text-[#171717] hover:bg-[#FF8AB8]"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                          Run post-mortem
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ── TAB 2: MULTIMODAL PACKAGING LAB ──────────────────────────────── */}
      {activeTab === 'packaging' && (
        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleEvaluatePackaging}
            className="space-y-4 rounded-2xl border border-[#E5E0E8] bg-white p-5 lg:col-span-5"
          >
            <div>
              <h2 className="font-sora text-base font-bold text-[#171717]">
                Title + Thumbnail Packaging Lab
              </h2>
              <p className="mt-1 text-xs text-[#625D68]">
                Check mobile truncation, curiosity tension, Title ↔ Thumbnail complementarity, and optional Vision-LLM visual critique before publishing.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717]">Candidate Title *</label>
              <input
                type="text"
                required
                value={pkgTitle}
                onChange={(e) => setPkgTitle(e.target.value)}
                placeholder="e.g. Why 90% of AI Agents Fail in Production (7 Fixes)"
                className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#7C5CD6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717]">
                Thumbnail Overlay Text (1–4 words ideal)
              </label>
              <input
                type="text"
                value={pkgThumbText}
                onChange={(e) => setPkgThumbText(e.target.value)}
                placeholder="e.g. SILENT CRASH"
                className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#7C5CD6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717]">
                Thumbnail Image URL (optional — activates Vision-LLM critique)
              </label>
              <input
                type="url"
                value={pkgThumbUrl}
                onChange={(e) => setPkgThumbUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#7C5CD6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717]">
                Target Topic / Keyword (optional)
              </label>
              <input
                type="text"
                value={pkgTopic}
                onChange={(e) => setPkgTopic(e.target.value)}
                placeholder="e.g. AI Coding Agents"
                className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#7C5CD6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717]">
                Competing Niche Titles (optional, one per line)
              </label>
              <textarea
                rows={3}
                value={pkgCompeting}
                onChange={(e) => setPkgCompeting(e.target.value)}
                placeholder="Intro to AI Agents in 2026&#10;How I Built an AI Agent"
                className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#7C5CD6] focus:bg-white focus:outline-none"
              />
            </div>

            {pkgError && (
              <p className="rounded-xl border border-[#F5C6CE] bg-[#FDECEF] px-3 py-2 text-xs text-[#B42332]">
                {pkgError}
              </p>
            )}

            <button
              type="submit"
              disabled={isScoringPkg}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#F27DA8] bg-[#FF98C1] px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#FF8AB8] disabled:opacity-55"
            >
              {isScoringPkg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{isScoringPkg ? 'Evaluating packaging…' : 'Score Title + Thumbnail'}</span>
            </button>
          </form>

          <div className="rounded-2xl border border-[#E5E0E8] bg-white p-5 lg:col-span-7">
            {!pkgResult ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
                <ImageIcon className="h-7 w-7 text-[#A79FB0]" />
                <p className="mt-2 text-sm font-semibold text-[#171717]">
                  Enter a title &amp; thumbnail concept to test click strength
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#77717F]">
                  You&apos;ll see exact complementarity, redundancy %, competitive differentiation, and concrete rewrite suggestions.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF2] pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#77717F]">
                      Overall Packaging Score
                    </p>
                    <p className="mt-1 font-mono text-3xl font-extrabold text-[#171717]">
                      {pkgResult.overall_packaging_score}
                      <span className="text-sm font-semibold text-[#77717F]">/100</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex rounded-full border border-[#B8EED8] bg-[#E8FBF4] px-3 py-1 font-mono text-xs font-bold text-[#0F5C43]">
                      Est. CTR {pkgResult.estimated_ctr_range}
                    </span>
                    <p className="mt-1 text-[11px] text-[#77717F]">
                      Redundancy: {pkgResult.breakdown?.thumbnail_redundancy_pct ?? 0}%
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <MetricBar label="Title length fit (42–65 chars)" value={pkgResult.breakdown?.title_length_fit} />
                  <MetricBar label="Curiosity & specificity tension" value={pkgResult.breakdown?.hook_tension} />
                  <MetricBar label="Title ↔ Thumbnail synergy" value={pkgResult.breakdown?.title_thumbnail_synergy} />
                  <MetricBar label="Competitive differentiation" value={pkgResult.breakdown?.competitive_differentiation} />
                </div>

                {pkgResult.vision_critique && (
                  <div className="rounded-xl border border-[#D9CEF5] bg-[#F6F3FF] p-3.5 text-xs">
                    <p className="font-bold text-[#4A2E8F]">Vision-LLM Thumbnail Critique</p>
                    <p className="mt-1 text-[#171717]">{pkgResult.vision_critique.focal_point_verdict}</p>
                  </div>
                )}

                {pkgResult.suggestions?.length > 0 ? (
                  <div className="rounded-xl border border-[#EFEBF2] bg-[#FBFAF8] p-3.5">
                    <p className="text-xs font-bold text-[#171717]">Actionable packaging improvements</p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#625D68]">
                      {pkgResult.suggestions.map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-[#B8EED8] bg-[#E8FBF4] px-3.5 py-2.5 text-xs font-semibold text-[#0F5C43]">
                    <CheckCircle2 className="h-4 w-4" />
                    Strong complementary packaging — zero major structural flaws detected.
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── TAB 3: FIRST-30s HOOK ANALYZER ───────────────────────────────── */}
      {activeTab === 'hooks' && (
        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAnalyzeHook}
            className="space-y-4 rounded-2xl border border-[#E5E0E8] bg-white p-5 lg:col-span-5"
          >
            <div>
              <h2 className="font-sora text-base font-bold text-[#171717]">
                First-30s Hook Deconstructor
              </h2>
              <p className="mt-1 text-xs text-[#625D68]">
                Analyze a competitor outlier video ID (via captions) or paste your own opening draft script to audit pacing, filler phrases, proof cues, and open loops.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717]">
                YouTube Video ID (optional)
              </label>
              <input
                type="text"
                value={hookVideoId}
                onChange={(e) => setHookVideoId(e.target.value)}
                placeholder="e.g. dQw4w9WgXcQ"
                className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-xs text-[#171717] focus:border-[#7C5CD6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717]">
                Or paste opening script / transcript
              </label>
              <textarea
                rows={6}
                value={hookScript}
                onChange={(e) => setHookScript(e.target.value)}
                placeholder="I spent 14 days testing 5 AI coding agents on a live codebase. 4 crashed within 10 minutes, but here's the catch nobody noticed..."
                className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-[#FBFAF8] px-3 py-2 text-xs leading-relaxed text-[#171717] focus:border-[#7C5CD6] focus:bg-white focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#625D68]">
              <input
                type="checkbox"
                checked={hookUseLlm}
                onChange={(e) => setHookUseLlm(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#E5E0E8]"
              />
              Include AI 15-second rewritten hook blueprint
            </label>

            {hookError && (
              <p className="rounded-xl border border-[#F5C6CE] bg-[#FDECEF] px-3 py-2 text-xs text-[#B42332]">
                {hookError}
              </p>
            )}

            <button
              type="submit"
              disabled={isAnalyzingHook || (!hookVideoId.trim() && !hookScript.trim())}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#F27DA8] bg-[#FF98C1] px-4 py-2.5 text-xs font-bold text-[#171717] hover:bg-[#FF8AB8] disabled:opacity-55"
            >
              {isAnalyzingHook ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
              <span>{isAnalyzingHook ? 'Deconstructing hook…' : 'Deconstruct first 30s'}</span>
            </button>
          </form>

          <div className="rounded-2xl border border-[#E5E0E8] bg-white p-5 lg:col-span-7">
            {!hookResult ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
                <Mic className="h-7 w-7 text-[#A79FB0]" />
                <p className="mt-2 text-sm font-semibold text-[#171717]">
                  Paste a hook or video ID to inspect retention mechanics
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#77717F]">
                  Detects slow throat-clearing intros, opening WPM tempo, concrete proof density, and curiosity open loops.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF2] pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#77717F]">
                      Hook Strength Score
                    </p>
                    <p className="mt-1 font-mono text-3xl font-extrabold text-[#171717]">
                      {hookResult.hook_strength_score}
                      <span className="text-sm font-semibold text-[#77717F]">/100</span>
                    </p>
                  </div>
                  <span className="rounded-full border border-[#D9CEF5] bg-[#F1ECFF] px-3 py-1 text-xs font-bold capitalize text-[#4A2E8F]">
                    Archetype: {String(hookResult.hook_archetype || 'unknown').replace('_', ' ')}
                  </span>
                </div>

                {hookResult.metrics && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-[#EFEBF2] bg-[#FBFAF8] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#77717F]">Opening Pace</p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#171717]">
                        {hookResult.metrics.estimated_opening_wpm} WPM
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFEBF2] bg-[#FBFAF8] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#77717F]">Filler Intros</p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#171717]">
                        {hookResult.metrics.filler_phrases_detected}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFEBF2] bg-[#FBFAF8] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#77717F]">Proof Cues</p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#167A59]">
                        {hookResult.metrics.proof_signals_in_30s}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFEBF2] bg-[#FBFAF8] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#77717F]">Open Loops</p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#4A2E8F]">
                        {hookResult.metrics.open_loops_in_30s}
                      </p>
                    </div>
                  </div>
                )}

                {hookResult.sub_scores && (
                  <div className="space-y-3">
                    <MetricBar label="Time-to-value (zero filler)" value={hookResult.sub_scores.time_to_value} />
                    <MetricBar label="Pacing fit (140–185 WPM)" value={hookResult.sub_scores.pacing_fit} />
                    <MetricBar label="Concrete proof in first 30s" value={hookResult.sub_scores.concrete_proof} />
                    <MetricBar label="Curiosity & open-loop tension" value={hookResult.sub_scores.curiosity_tension} />
                  </div>
                )}

                {hookResult.llm_blueprint && (
                  <div className="rounded-xl border border-[#D9CEF5] bg-[#F6F3FF] p-4 text-xs space-y-1.5">
                    <p className="font-bold text-[#4A2E8F]">AI Rewritten 15-Second Hook</p>
                    <p className="leading-relaxed text-[#171717]">
                      “{hookResult.llm_blueprint.rewritten_opening_15s}”
                    </p>
                    <p className="text-[#625D68]">
                      Visual proof cue: {hookResult.llm_blueprint.visual_proof_cue}
                    </p>
                  </div>
                )}

                {hookResult.suggestions?.length > 0 && (
                  <div className="rounded-xl border border-[#EFEBF2] bg-[#FBFAF8] p-3.5">
                    <p className="text-xs font-bold text-[#171717]">Retention improvements</p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#625D68]">
                      {hookResult.suggestions.map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
