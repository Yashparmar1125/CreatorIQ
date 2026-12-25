"""Phase 3 Verification Suite:
- Multilingual content quality gate (English, Hinglish, Hindi/Devanagari, global scripts)
- Multilingual Hybrid Search (Dense semantic + Okapi BM25 + Reciprocal Rank Fusion)
- Creator-DNA Semantic Centroid Personalization (`build_creator_dna_vector` + `semantic_niche_fit_score`)
- Real `competitor_coverage` momentum integration (replacing `0.15 * 0.0` stub)
- Competitor & Breakout Channel Radar (`UU...` playlist derivation, trimmed median, >=2.5x breakout alerts)
- ARQ `sync_competitor_radar_job` & Copilot `get_competitor_breakouts` tool wiring
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.agent.schemas import SPECIALIST_TOOL_MAP, TOOL_SPECS
from app.services.competitor_radar import (
    compute_competitor_coverage_score,
    compute_robust_median,
    derive_uploads_playlist_id,
    detect_breakout_videos,
)
from app.services.quality_filters import (
    is_supported_language_title,
    passes_feed_quality,
    passes_ingest_quality,
)
from app.services.scoring import (
    build_creator_dna_vector,
    compute_raw_momentum,
    opportunity_score,
    semantic_niche_fit_score,
)
from app.services.vector_service import BM25Scorer, hybrid_rrf_rank
from app.worker import WorkerSettings


def test_multilingual_quality_gate_accepts_hindi_hinglish_and_rejects_junk():
    # English, Hinglish, and Hindi Devanagari creator topics must PASS
    assert is_supported_language_title("AI Coding Agents Production Architecture Guide") is True
    assert is_supported_language_title("Suzlon Share Price Kya Hoga 2026 Full Analysis") is True
    assert is_supported_language_title("निफ्टी 50 और एसआईपी कैसे शुरू करें 2026 गाइड") is True
    assert passes_ingest_quality("Suzlon Share Price Kya Hoga 2026 Full Analysis", search_volume=4500) is True
    assert passes_feed_quality("निफ्टी 50 और एसआईपी कैसे शुरू करें 2026 गाइड", search_volume=6000) is True

    # Pure emoji/symbol noise and crime/scandal headlines must still be REJECTED
    assert passes_ingest_quality("🔥🔥🔥 !!! ???", search_volume=5000) is False
    assert passes_ingest_quality("Shocking viral video scandal leaked", search_volume=50000) is False


def test_hybrid_dense_bm25_rrf_ranks_exact_and_multilingual_matches_first():
    candidates = [
        {"concept_id": "1", "title": "Calisthenics Morning Mobility Routine", "niche_tags": ["Fitness"]},
        {"concept_id": "2", "title": "Suzlon Renewable Energy Share Price Analysis India", "niche_tags": ["Finance", "Stocks"]},
        {"concept_id": "3", "title": "Budget Smartphone Camera Comparison 2026", "niche_tags": ["Tech"]},
        {"concept_id": "4", "title": "Nifty 50 Index Fund SIP Strategy", "niche_tags": ["Finance"]},
    ]

    bm25 = BM25Scorer([c["title"] for c in candidates])
    scores = bm25.score_all("Suzlon Share Price Analysis")
    assert scores[1] == max(scores) and scores[1] > 0.0

    ranked = hybrid_rrf_rank("Suzlon Share Price Analysis", candidates, limit=4)
    assert ranked[0]["concept_id"] == "2"
    assert ranked[0]["bm25_score"] > 0.0
    assert ranked[0]["rrf_score"] > ranked[-1]["rrf_score"]


def test_creator_dna_semantic_centroid_personalizes_beyond_static_keywords():
    creator_ctx = {
        "niches": ["Finance"],
        "tone": "analytical",
        "top_outliers": [
            {"title": "Suzlon Renewable Energy Grid Expansion Analysis", "reach_ratio": 4.8},
            {"title": "Tata Power Solar Battery Storage Deep Dive", "reach_ratio": 3.6},
            {"title": "Indian EV Charging Infrastructure Stocks Breakdown", "reach_ratio": 2.9},
        ],
    }
    dna_vec = build_creator_dna_vector(creator_ctx)
    assert dna_vec is not None
    assert len(dna_vec) == 384

    # Concept aligned with creator's actual breakout videos (even without generic word 'finance')
    aligned_fit, aligned_cos = semantic_niche_fit_score(
        user_niches=["Finance"],
        concept_niches=["Energy"],
        title="Tata Power Solar Battery Grid Storage Expansion",
        keywords=["finance", "sip"],
        creator_dna_vector=dna_vec,
    )
    unrelated_fit, unrelated_cos = semantic_niche_fit_score(
        user_niches=["Finance"],
        concept_niches=["Gaming"],
        title="Minecraft Hardcore Survival Base Build Episode 12",
        keywords=["finance", "sip"],
        creator_dna_vector=dna_vec,
    )
    assert aligned_cos > unrelated_cos
    assert aligned_fit > unrelated_fit


def test_competitor_coverage_replaces_zero_stub_in_momentum_and_opportunity():
    without_comp = compute_raw_momentum(
        youtube_video_velocity=60.0,
        youtube_search_velocity=50.0,
        google_trends_growth=40.0,
        search_volume_norm=50.0,
        competitor_coverage=0.0,
    )
    with_comp = compute_raw_momentum(
        youtube_video_velocity=60.0,
        youtube_search_velocity=50.0,
        google_trends_growth=40.0,
        search_volume_norm=50.0,
        competitor_coverage=80.0,
    )
    assert round(with_comp - without_comp, 2) == 12.0  # 0.15 * 80.0

    opp_base = opportunity_score(raw_momentum=65.0, niche_fit=0.8, geo_relevance=0.7, format_fit=1.0)
    opp_boosted = opportunity_score(
        raw_momentum=65.0, niche_fit=0.8, geo_relevance=0.7, format_fit=1.0, competitor_coverage=80.0
    )
    assert opp_boosted > opp_base


def test_competitor_radar_playlist_derivation_trimmed_median_and_breakout_detection():
    assert derive_uploads_playlist_id("UC_x5XG1OV2P6uZZ5FSM9Ttw") == "UU_x5XG1OV2P6uZZ5FSM9Ttw"
    assert derive_uploads_playlist_id("invalid") is None

    # Trimmed median drops mega-outlier (500K) so baseline reflects true normal uploads (~10K)
    median = compute_robust_median([9_000, 10_000, 10_500, 11_000, 12_000, 500_000])
    assert 9_500.0 <= median <= 11_500.0

    now = datetime(2026, 12, 25, 12, 0, tzinfo=timezone.utc)
    uploads = [
        {"video_id": "v1", "title": "Normal Weekly Recap 1", "view_count": 9_500, "published_at": (now - timedelta(days=2)).isoformat()},
        {"video_id": "v2", "title": "Normal Weekly Recap 2", "view_count": 10_200, "published_at": (now - timedelta(days=5)).isoformat()},
        {"video_id": "v3", "title": "Normal Weekly Recap 3", "view_count": 10_800, "published_at": (now - timedelta(days=8)).isoformat()},
        {"video_id": "v4", "title": "Normal Weekly Recap 4", "view_count": 11_000, "published_at": (now - timedelta(days=11)).isoformat()},
        {"video_id": "v5", "title": "AI Coding Agents Killed Traditional SaaS", "view_count": 62_000, "published_at": (now - timedelta(days=3)).isoformat()},
        # Old viral video (>14 days ago) should NOT trigger a fresh breakout alert
        {"video_id": "v6", "title": "Old Viral Hit From Last Quarter", "view_count": 120_000, "published_at": (now - timedelta(days=45)).isoformat()},
    ]

    channel_med, breakouts = detect_breakout_videos(uploads, min_multiplier=2.5, max_age_days=14, now=now)
    assert channel_med > 9_000
    assert len(breakouts) == 1
    assert breakouts[0]["youtube_video_id"] == "v5"
    assert breakouts[0]["reach_multiplier"] >= 5.0

    # Coverage score connects competitor breakout alerts to matching trend concepts
    cov_match = compute_competitor_coverage_score("AI Coding Agents SaaS Disruption", breakouts)
    cov_nomatch = compute_competitor_coverage_score("Mediterranean Pasta Cooking Recipe", breakouts)
    assert cov_match > 30.0
    assert cov_nomatch == 0.0


def test_competitor_radar_wired_into_arq_worker_and_copilot_tools():
    worker_fns = {fn.__name__ for fn in WorkerSettings.functions}
    assert "sync_competitor_radar_job" in worker_fns
    assert "get_competitor_breakouts" in TOOL_SPECS
    assert "get_competitor_breakouts" in SPECIALIST_TOOL_MAP["research"]
    assert "get_competitor_breakouts" in SPECIALIST_TOOL_MAP["analyst"]
