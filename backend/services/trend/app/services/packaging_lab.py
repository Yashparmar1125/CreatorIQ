"""Multimodal Packaging Lab (Title + Thumbnail Co-Design & Pre-Publish Evaluation).

Evaluates a creator's Title + Thumbnail pair BEFORE publishing using two complementary layers:
  1. Deterministic Packaging Mechanics (<5ms, zero hallucinations):
     - Title character budget (42–65 char mobile sweet spot), specificity, curiosity framing, spam penalty.
     - Title ↔ Thumbnail Text Synergy: YouTube packaging succeeds when thumbnail overlay text is
       concise (1–4 words) and COMPLEMENTS the title instead of repeating it verbatim!
       Measures Jaccard word overlap (`redundancy_ratio`) and flags word clutter (`> 5` words).
     - Niche Differentiation: measures lexical novelty against live competing video titles.
  2. Optional Vision-LLM Visual Critique (via unified `LLMGateway`):
     - When `thumbnail_url` (or data URI) is supplied and `use_vision_llm=True`, sends a genuine
       multimodal image + text prompt (`image_url`) to Vision-capable models (Gemini / OpenRouter)
       returning a Pydantic-validated `VisionPackagingCritique`.
     - Honestly reports `vision_analysis_status: "skipped_no_image"` or `"vision_unavailable"`
       when no image/vision model is available — NEVER fabricates visual feedback.
"""

from __future__ import annotations

import logging
import re
from typing import Any

from pydantic import BaseModel, Field

from app.core.llm_router import LLMGateway, llm_gateway
from app.services.vector_service import tokenize_multilingual

logger = logging.getLogger(__name__)

_CURIOSITY_CUES = (
    "why", "how", "truth", "mistake", "tested", "tried", "actually", "nobody",
    "stopped", "vs", "without", "real", "hidden", "worth", "fix", "built",
)


class VisionPackagingCritique(BaseModel):
    visual_clarity_score: int = Field(..., ge=0, le=100)
    mobile_readability_score: int = Field(..., ge=0, le=100)
    emotional_curiosity_score: int = Field(..., ge=0, le=100)
    focal_point_verdict: str = Field(..., max_length=250)
    top_visual_fixes: list[str] = Field(default_factory=list, max_length=4)


def evaluate_packaging_deterministic(
    *,
    title: str,
    thumbnail_text: str = "",
    topic: str = "",
    competing_titles: list[str] | None = None,
) -> dict[str, Any]:
    """Fast, deterministic Title + Thumbnail synergy & competitive differentiation evaluator."""
    clean_title = (title or "").strip()
    clean_thumb = (thumbnail_text or "").strip()

    if not clean_title:
        return {
            "overall_packaging_score": 0.0,
            "estimated_ctr_range": "N/A",
            "breakdown": {},
            "suggestions": ["Provide a draft video title to evaluate packaging."],
        }

    chars = len(clean_title)
    words = clean_title.split()
    lower = clean_title.lower()

    # 1. Title length & mobile truncation safety
    if 42 <= chars <= 65:
        title_length_score = 100.0
    elif 30 <= chars < 42 or 65 < chars <= 78:
        title_length_score = 78.0
    else:
        title_length_score = 48.0

    # 2. Curiosity + numeric specificity
    curiosity_hits = sum(1 for c in _CURIOSITY_CUES if re.search(rf"\b{re.escape(c)}\b", lower))
    has_num = bool(re.search(r"\b\d+(?:[.,]\d+)?\s*(?:%|x|k|m|days?|hours?|years?|\$|₹)?\b", lower))
    hook_tension_score = min(100.0, 35.0 + curiosity_hits * 22.0 + (22.0 if has_num else 0.0) + (15.0 if "?" in clean_title else 0.0))

    # 3. Anti-spam check
    alpha_words = [w for w in words if any(ch.isalpha() for ch in w)]
    caps_ratio = sum(1 for w in alpha_words if len(w) >= 3 and w.isupper()) / max(1, len(alpha_words))
    spam_penalty = 24.0 if caps_ratio > 0.45 else (10.0 if caps_ratio > 0.25 else 0.0)
    if re.search(r"[!?]{2,}", clean_title):
        spam_penalty += 10.0

    # 4. Title <-> Thumbnail Text Synergy (complement, NEVER repeat!)
    title_tokens = set(tokenize_multilingual(clean_title))
    thumb_tokens = set(tokenize_multilingual(clean_thumb))
    thumb_word_count = len(clean_thumb.split()) if clean_thumb else 0

    redundancy_ratio = 0.0
    if clean_thumb:
        redundancy_ratio = len(title_tokens & thumb_tokens) / max(1, len(thumb_tokens))
        word_economy = 100.0 if 1 <= thumb_word_count <= 4 else (70.0 if thumb_word_count <= 6 else 35.0)
        complementarity = max(15.0, (1.0 - redundancy_ratio) * 100.0)
        synergy_score = round(0.55 * complementarity + 0.45 * word_economy, 1)
    else:
        synergy_score = 72.0  # Visual-only thumbnail (no text overlay) is often clean and effective

    # 5. Competitive Differentiation against competing titles
    differentiation_score = 80.0
    comp_list = [c.strip() for c in (competing_titles or []) if c and c.strip()]
    if comp_list and title_tokens:
        max_overlap = 0.0
        for ct in comp_list:
            ct_toks = set(tokenize_multilingual(ct))
            if ct_toks:
                ov = len(title_tokens & ct_toks) / max(1, len(title_tokens | ct_toks))
                max_overlap = max(max_overlap, ov)
        differentiation_score = round(max(20.0, (1.0 - max_overlap) * 100.0), 1)

    overall = max(
        5.0,
        min(
            98.0,
            0.28 * title_length_score
            + 0.30 * hook_tension_score
            + 0.24 * synergy_score
            + 0.18 * differentiation_score
            - spam_penalty,
        ),
    )
    overall = round(overall, 1)

    ctr_low = round(2.0 + (overall / 100.0) * 4.5, 1)
    ctr_high = round(ctr_low + 2.2, 1)

    suggestions: list[str] = []
    if chars > 68:
        suggestions.append(f"Title is {chars} chars — trim to 45–65 chars so the core payoff isn't cut off on mobile.")
    if clean_thumb and redundancy_ratio >= 0.50:
        suggestions.append(
            f"Thumbnail text repeats {int(redundancy_ratio * 100)}% of your title words. "
            "Use the thumbnail to show the emotional payoff or visual contrast instead of duplicating the title."
        )
    if thumb_word_count > 5:
        suggestions.append(f"Thumbnail has {thumb_word_count} words — cut to 2–4 large high-contrast words for mobile readability.")
    if spam_penalty > 0:
        suggestions.append("Dial back ALL-CAPS words or repeated punctuation to preserve creator credibility.")
    if differentiation_score < 50.0:
        suggestions.append("Your title closely mirrors competing uploads; introduce a sharper personal stake, test, or contrarian angle.")
    if not has_num and curiosity_hits == 0:
        suggestions.append("Add a concrete number, timeframe, or curiosity gap to increase browse click intent.")

    return {
        "title": clean_title,
        "thumbnail_text": clean_thumb,
        "overall_packaging_score": overall,
        "estimated_ctr_range": f"{ctr_low}% – {ctr_high}%",
        "breakdown": {
            "title_length_fit": round(title_length_score, 1),
            "hook_tension": round(hook_tension_score, 1),
            "title_thumbnail_synergy": round(synergy_score, 1),
            "competitive_differentiation": round(differentiation_score, 1),
            "thumbnail_redundancy_pct": round(redundancy_ratio * 100.0, 1),
            "thumbnail_word_count": thumb_word_count,
            "spam_penalty": round(spam_penalty, 1),
        },
        "suggestions": suggestions,
    }


class MultimodalPackagingLab:
    """Combines deterministic Title+Thumbnail synergy scoring with optional Vision-LLM visual critique."""

    def __init__(self, gateway: LLMGateway | None = None) -> None:
        self.gateway = gateway or llm_gateway

    async def evaluate(
        self,
        *,
        title: str,
        thumbnail_text: str = "",
        thumbnail_url: str | None = None,
        topic: str = "",
        competing_titles: list[str] | None = None,
        use_vision_llm: bool = True,
    ) -> dict[str, Any]:
        result = evaluate_packaging_deterministic(
            title=title,
            thumbnail_text=thumbnail_text,
            topic=topic,
            competing_titles=competing_titles,
        )

        if not thumbnail_url or not use_vision_llm:
            result["vision_analysis_status"] = "skipped_no_image" if not thumbnail_url else "disabled_by_caller"
            result["vision_critique"] = None
            return result

        try:
            multimodal_messages: list[dict[str, Any]] = [
                {
                    "role": "system",
                    "content": (
                        "You are an expert YouTube Thumbnail & Packaging Art Director. "
                        "Inspect the provided thumbnail image alongside its candidate title. "
                        "Evaluate visual focal point clarity, mobile-feed legibility, emotional curiosity, "
                        "and up to 4 concrete visual improvements."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": (
                                f"Candidate Title: {title}\n"
                                f"Target Topic: {topic or 'General'}\n"
                                f"Declared Thumbnail Overlay Text: {thumbnail_text or '(inspect image)'}"
                            ),
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": thumbnail_url},
                        },
                    ],
                },
            ]
            critique = await self.gateway.chat_structured(
                multimodal_messages,
                response_model=VisionPackagingCritique,
                temperature=0.25,
                prefer_provider="gemini",
            )
            result["vision_analysis_status"] = "completed"
            result["vision_critique"] = critique.model_dump()
            # Blend visual clarity into final score when real vision critique succeeded
            vision_avg = (
                critique.visual_clarity_score
                + critique.mobile_readability_score
                + critique.emotional_curiosity_score
            ) / 3.0
            result["overall_packaging_score"] = round(
                0.60 * result["overall_packaging_score"] + 0.40 * vision_avg,
                1,
            )
        except Exception as exc:
            logger.debug("Vision-LLM packaging critique unavailable (%s); returning deterministic report.", exc)
            result["vision_analysis_status"] = "vision_unavailable"
            result["vision_critique"] = None

        return result


packaging_lab = MultimodalPackagingLab()
