"""Transparent, feature-engineered YouTube Title & Idea Packaging Scorer.

Replaces the legacy SHA-256 hash placeholder (`_hash_score`) in `ml_service.py` with
deterministic, explainable YouTube packaging heuristics grounded in real title/idea
structure (character budget, specificity, curiosity framing, readability, spam penalties,
and topic alignment).
"""

from __future__ import annotations

import re
from typing import Any

_CURIOSITY_MARKERS = (
    "why",
    "how",
    "truth",
    "mistake",
    "mistakes",
    "secret",
    "tested",
    "tried",
    "actually",
    "nobody",
    "stopped",
    "changed",
    "vs",
    "versus",
    "before",
    "after",
    "without",
    "real",
    "hidden",
    "worth",
    "fix",
    "build",
    "built",
)

_STOPWORDS = {
    "the", "a", "an", "and", "or", "to", "of", "in", "on", "for", "with", "is", "are", "this", "that", "it",
}


def _extract_keywords(text: str) -> set[str]:
    tokens = re.findall(r"[a-zA-Z0-9]+", (text or "").lower())
    return {t for t in tokens if len(t) >= 3 and t not in _STOPWORDS}


def score_single_title(title: str, *, topic: str = "") -> dict[str, Any]:
    """Evaluate a single YouTube video title across 6 transparent packaging dimensions."""
    clean = (title or "").strip()
    if not clean:
        return {
            "title": "",
            "score": 0.0,
            "estimated_ctr": 0.015,
            "breakdown": {},
            "suggestions": ["Provide a concrete video title to evaluate."],
        }

    chars = len(clean)
    words = clean.split()
    word_count = len(words)
    lower = clean.lower()

    # 1. Character budget (YouTube mobile/browse sweet spot: 42–65 chars)
    if 42 <= chars <= 65:
        length_score = 1.0
    elif 30 <= chars < 42 or 65 < chars <= 78:
        length_score = 0.78
    elif 18 <= chars < 30 or 78 < chars <= 95:
        length_score = 0.50
    else:
        length_score = 0.25

    # 2. Word economy (6–12 words is punchy and scannable)
    if 6 <= word_count <= 12:
        readability_score = 1.0
    elif 4 <= word_count < 6 or 12 < word_count <= 16:
        readability_score = 0.72
    else:
        readability_score = 0.40

    # 3. Curiosity & framing signal (questions, contrast, stakes, proof)
    marker_hits = sum(1 for m in _CURIOSITY_MARKERS if re.search(rf"\b{re.escape(m)}\b", lower))
    has_question = "?" in clean
    has_contrast_sep = any(sep in clean for sep in (" — ", " - ", ": ", " vs "))
    curiosity_score = min(1.0, 0.25 + 0.30 * marker_hits + (0.20 if has_question else 0.0) + (0.15 if has_contrast_sep else 0.0))

    # 4. Concrete specificity (numbers, dollar/rupee amounts, timeframes, percentages)
    has_number = bool(re.search(r"\b\d+(?:[.,]\d+)?\s*(?:%|x|k|m|days?|hours?|mins?|weeks?|months?|years?|\$|₹)?\b", lower))
    specificity_score = 0.92 if has_number else 0.48

    # 5. Topic alignment (if topic provided)
    topic_kws = _extract_keywords(topic)
    title_kws = _extract_keywords(clean)
    if topic_kws:
        overlap = len(topic_kws & title_kws) / max(1, len(topic_kws))
        topic_alignment = min(1.0, 0.35 + 0.65 * overlap)
    else:
        topic_alignment = 0.75

    # 6. Anti-spam / clickbait penalty (excessive ALL CAPS or !!!)
    alpha_words = [w for w in words if any(c.isalpha() for c in w)]
    caps_words = [w for w in alpha_words if len(w) >= 3 and w.isupper()]
    caps_ratio = len(caps_words) / max(1, len(alpha_words))
    excess_punct = len(re.findall(r"[!?]{2,}", clean))
    spam_penalty = 0.0
    if caps_ratio > 0.45:
        spam_penalty += 0.22
    elif caps_ratio > 0.25:
        spam_penalty += 0.08
    if excess_punct > 0:
        spam_penalty += min(0.18, 0.09 * excess_punct)

    composite = (
        0.24 * length_score
        + 0.16 * readability_score
        + 0.26 * curiosity_score
        + 0.18 * specificity_score
        + 0.16 * topic_alignment
        - spam_penalty
    )
    normalized = max(0.05, min(0.98, composite))
    score_100 = round(normalized * 100.0, 1)

    # Map normalized packaging quality onto realistic YouTube browse CTR prior range [0.022, 0.095]
    est_ctr = round(0.022 + normalized * 0.073, 4)

    suggestions: list[str] = []
    if chars > 68:
        suggestions.append(f"Trim from {chars} chars to 45–65 chars so mobile browse doesn't truncate the hook.")
    elif chars < 32:
        suggestions.append("Add clearer stakes or context — titles under 32 chars often feel vague on browse feeds.")
    if not has_number:
        suggestions.append("Consider adding a concrete number, timeframe, or measurable outcome to boost specificity.")
    if marker_hits == 0 and not has_question:
        suggestions.append("Introduce a clearer curiosity gap or tension (e.g., comparison, test, or counter-intuitive outcome).")
    if caps_ratio > 0.35 or excess_punct > 0:
        suggestions.append("Reduce ALL-CAPS words and repeated punctuation; keep emphasis to 1–2 focal words.")
    if topic_kws and topic_alignment < 0.55:
        suggestions.append("Mirror at least one core keyword from the target topic for search + browse clarity.")

    return {
        "title": clean,
        "score": score_100,
        "estimated_ctr": est_ctr,
        "breakdown": {
            "length_fit": round(length_score * 100.0, 1),
            "readability": round(readability_score * 100.0, 1),
            "curiosity_gap": round(curiosity_score * 100.0, 1),
            "specificity": round(specificity_score * 100.0, 1),
            "topic_alignment": round(topic_alignment * 100.0, 1),
            "spam_penalty": round(spam_penalty * 100.0, 1),
            "char_count": chars,
            "word_count": word_count,
        },
        "suggestions": suggestions,
    }


def evaluate_title_set(titles: list[str], *, topic: str = "") -> dict[str, Any]:
    """Evaluate a list of candidate titles and return both aggregate CTR prior and per-title diagnostics."""
    cleaned = [str(t).strip() for t in (titles or []) if str(t).strip()]
    if not cleaned:
        return {
            "predicted_ctr": 0.025,
            "best_title": None,
            "title_scores": [],
            "scoring_method": "packaging_feature_scorer_v1",
        }

    evaluated = [score_single_title(t, topic=topic) for t in cleaned]
    evaluated.sort(key=lambda x: x["score"], reverse=True)
    best = evaluated[0]

    return {
        "predicted_ctr": best["estimated_ctr"],
        "best_title": best["title"],
        "best_score": best["score"],
        "title_scores": evaluated,
        "scoring_method": "packaging_feature_scorer_v1",
    }


def evaluate_video_idea(topic: str, ideas: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    """Score a video concept/idea using explicit structural completeness & packaging quality signals."""
    topic_clean = (topic or "").strip()
    idea_list = ideas or []

    # Score topic phrasing clarity
    topic_eval = score_single_title(topic_clean, topic=topic_clean) if topic_clean else {"score": 30.0, "breakdown": {}}
    base_score = float(topic_eval.get("score", 30.0))

    # If structured ideas are supplied, score their title/hook completeness
    evaluated_ideas: list[dict[str, Any]] = []
    for item in idea_list:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or item.get("headline") or topic_clean)
        hook = str(item.get("hook") or item.get("angle") or "").strip()
        t_eval = score_single_title(title, topic=topic_clean)
        hook_bonus = 10.0 if len(hook) >= 25 else (4.0 if len(hook) >= 10 else 0.0)
        combined = min(98.0, round(0.85 * t_eval["score"] + hook_bonus, 1))
        evaluated_ideas.append(
            {
                "title": title,
                "score": combined,
                "has_structured_hook": len(hook) >= 25,
                "breakdown": t_eval["breakdown"],
                "suggestions": t_eval["suggestions"],
            }
        )

    if evaluated_ideas:
        evaluated_ideas.sort(key=lambda x: x["score"], reverse=True)
        performance_score = evaluated_ideas[0]["score"]
    else:
        performance_score = round(base_score, 2)

    return {
        "performance_score": round(performance_score, 2),
        "scoring_method": "packaging_feature_scorer_v1",
        "topic_breakdown": topic_eval.get("breakdown", {}),
        "evaluated_ideas": evaluated_ideas,
        "suggestions": topic_eval.get("suggestions", []),
    }
