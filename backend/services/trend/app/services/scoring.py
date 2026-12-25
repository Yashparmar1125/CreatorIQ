"""Trend opportunity scoring — Phase 3 Multilingual Creator-DNA Semantic Fit & Competitor Coverage."""

from __future__ import annotations

from typing import Any

import numpy as np

from app.services.quality_filters import has_creator_topic_signal
from app.services.vector_service import cosine_similarity, generate_semantic_vector

NICHE_FIT_THRESHOLD = 0.45
GEO_RELEVANCE_THRESHOLD = 0.15
GLOBAL_FALLBACK_GEO = {"US": 0.55, "IN": 0.35, "UK": 0.10}

# Tag match alone is weak — title or semantic DNA must reinforce niche relevance
_TAG_ONLY_CAP = 0.55


def normalize_weights(weights: dict[str, float]) -> dict[str, float]:
    total = sum(float(v) for v in weights.values() if v)
    if total <= 0:
        return {}
    return {k.upper(): round(float(v) / total, 4) for k, v in weights.items() if v}


def build_creator_dna_vector(creator_context: dict[str, Any]) -> list[float] | None:
    """
    Build a reach-weighted Creator DNA Centroid Embedding from the creator's ACTUAL top-performing
    videos (`top_outliers`) combined with their niches and tone.

    This replaces rigid 19-niche keyword buckets with true semantic audience-DNA matching:
    a channel whose breakout uploads cover renewable energy stocks automatically aligns with
    related emerging topics even when exact niche keywords don't appear in the title.
    """
    weighted_vectors: list[tuple[float, np.ndarray]] = []

    outliers = creator_context.get("top_outliers") or []
    for ov in outliers[:10]:
        if not isinstance(ov, dict):
            continue
        title = str(ov.get("title") or "").strip()
        if not title:
            continue
        rr = float(ov.get("reach_ratio") or 1.0)
        weight = max(1.0, min(5.0, rr))
        vec = np.asarray(generate_semantic_vector(title, is_query=True), dtype=np.float64)
        if np.linalg.norm(vec) > 0:
            weighted_vectors.append((weight, vec))

    niches = [str(n).strip() for n in (creator_context.get("niches") or []) if str(n).strip()]
    tone = str(creator_context.get("tone") or "").strip()
    if niches:
        profile_text = f"YouTube niches: {', '.join(niches)}. Tone: {tone}"
        p_vec = np.asarray(generate_semantic_vector(profile_text, niches, is_query=True), dtype=np.float64)
        if np.linalg.norm(p_vec) > 0:
            # Give profile anchors lower weight when real outlier history exists, higher on cold-start
            profile_weight = 1.5 if weighted_vectors else 3.0
            weighted_vectors.append((profile_weight, p_vec))

    if not weighted_vectors:
        return None

    total_w = sum(w for w, _ in weighted_vectors)
    centroid = sum(w * v for w, v in weighted_vectors) / max(1e-8, total_w)
    norm = float(np.linalg.norm(centroid))
    if norm <= 0.0:
        return None
    return (centroid / norm).tolist()


def niche_fit_score(*, user_niches: list[str], concept_niches: list[str], title: str, keywords: list[str]) -> float:
    """Lexical niche & tag fit baseline."""
    user = [n.lower().strip() for n in user_niches if n]
    tags = [t.lower() for t in concept_niches if t]
    title_l = title.lower()
    if not user:
        return 0.5

    tag_hit = False
    title_hits = 0.0

    for niche in user:
        if any(niche in t or t in niche for t in tags):
            tag_hit = True
        if niche in title_l:
            title_hits += 1.5
        for kw in keywords:
            if len(kw) < 3:
                continue
            if kw in title_l:
                title_hits += 1.0
            elif niche in kw and kw in title_l:
                title_hits += 0.5

    max_title = max(len(user) * 2.0, 1)
    title_score = min(1.0, title_hits / max_title)

    if not tag_hit:
        return title_score * 0.7

    if has_creator_topic_signal(title) and title_score >= 0.25:
        return min(1.0, 0.45 + 0.55 * title_score)

    if title_score < 0.2:
        return min(_TAG_ONLY_CAP, title_score + 0.3)

    return min(1.0, 0.35 + 0.65 * title_score)


def semantic_niche_fit_score(
    *,
    user_niches: list[str],
    concept_niches: list[str],
    title: str,
    keywords: list[str],
    creator_dna_vector: list[float] | None = None,
    concept_vector: list[float] | None = None,
) -> tuple[float, float]:
    """
    Hybrid Creator-DNA Semantic + Lexical Niche Fit.

    Returns `(blended_fit, raw_semantic_similarity)` both in `[0.0, 1.0]`.
    When `creator_dna_vector` is available, combines:
      - 55% semantic cosine similarity against the creator's top-video DNA centroid
      - 45% lexical tag/keyword fit
    """
    lexical = niche_fit_score(
        user_niches=user_niches,
        concept_niches=concept_niches,
        title=title,
        keywords=keywords,
    )
    if not creator_dna_vector:
        return round(lexical, 4), 0.0

    c_vec = concept_vector or generate_semantic_vector(title, concept_niches, is_query=False)
    raw_cos = max(0.0, cosine_similarity(creator_dna_vector, c_vec))
    # Calibrate cosine range [0.15, 0.75] smoothly onto [0.0, 1.0] semantic affinity
    sem_calibrated = float(np.clip((raw_cos - 0.12) / 0.58, 0.0, 1.0))

    blended = max(lexical, 0.55 * sem_calibrated + 0.45 * lexical)
    return round(float(np.clip(blended, 0.0, 1.0)), 4), round(raw_cos, 4)


def geo_weighted_relevance(
    *,
    audience_weights: dict[str, float],
    concept_geo: dict[str, float],
    geo_source: str,
) -> float:
    audience = normalize_weights(audience_weights) or GLOBAL_FALLBACK_GEO
    concept = normalize_weights(concept_geo) if concept_geo else {k: 0.5 for k in audience}

    if not concept:
        return 0.5 if geo_source == "global_default" else 0.4

    score = 0.0
    for country, weight in audience.items():
        score += weight * float(concept.get(country, concept.get(country.lower(), 0.1)))
    return min(1.0, score)


def format_fit_score(*, user_format: str, supported: list[str]) -> float:
    if not supported or user_format == "both":
        return 1.0
    if user_format in supported or "both" in supported:
        return 1.0
    return 0.6


def compute_raw_momentum(
    *,
    youtube_video_velocity: float,
    youtube_search_velocity: float,
    google_trends_growth: float,
    search_volume_norm: float,
    competitor_coverage: float = 0.0,
    news_boost: float = 0.0,
) -> float:
    """
    Composite multi-source raw momentum score in [0, 100].
    Phase 3 replaces the former `0.15 * 0.0` stub with real tracked `competitor_coverage` (0-100).
    """
    comp_norm = max(0.0, min(100.0, float(competitor_coverage or 0.0)))
    return min(
        100.0,
        0.40 * youtube_video_velocity
        + 0.15 * youtube_search_velocity
        + 0.15 * comp_norm
        + 0.15 * google_trends_growth
        + 0.10 * search_volume_norm
        + 0.05 * min(news_boost, 20.0),
    )


def opportunity_score(
    *,
    raw_momentum: float,
    niche_fit: float,
    geo_relevance: float,
    format_fit: float,
    competitor_coverage: float = 0.0,
) -> float:
    base = (
        0.50 * (raw_momentum / 100.0)
        + 0.25 * niche_fit
        + 0.20 * geo_relevance
        + 0.05 * format_fit
    ) * 100.0
    # Optional bounded boost (up to +6 pts) when tracked peer channels are actively breaking out on this topic
    comp_lift = min(6.0, max(0.0, float(competitor_coverage or 0.0)) * 0.06)
    return min(100.0, base + comp_lift)


def detect_momentum_outliers(concepts: list[Any], *, sigma: float = 2.0) -> set[str]:
    """Returns IDs of concepts whose raw_momentum is > mu + sigma*std of the pool."""
    if len(concepts) < 3:
        return set()
    values = [float(getattr(c, "raw_momentum", 0.0) or 0.0) for c in concepts]
    mean = float(np.mean(values))
    std = float(np.std(values))
    if std == 0.0:
        return set()
    threshold = mean + sigma * std
    return {
        str(getattr(c, "id"))
        for c in concepts
        if float(getattr(c, "raw_momentum", 0.0) or 0.0) > threshold
    }


def classify_creator_tier(
    search_volume: int,
    all_volumes: list[int],
) -> str:
    """Classifies channel/concept size relative to the pool using Q25/Q75 percentiles."""
    if not all_volumes or len(all_volumes) < 2:
        return "medium"
    q25 = float(np.percentile(all_volumes, 25))
    q75 = float(np.percentile(all_volumes, 75))
    if search_volume < q25:
        return "small"
    if search_volume < q75:
        return "medium"
    return "big"
