"""Transcript & First-30s Hook Deconstruction Pipeline.

Analyzes YouTube outlier transcripts OR a creator's own draft script to measure what actually
drives 0–30s audience retention:
  1. Fetches real captions via `youtube-transcript-api` when `youtube_video_id` is provided
     (supports English, Hindi, auto-captions) OR accepts direct `transcript_text` / `segments`.
  2. Isolates the opening 30 seconds and deterministically measures:
     - Hook Archetype (`direct_proof`, `curiosity_gap`, `bold_claim`, `problem_agitation`, `question_hook`, `story_open`)
     - Opening Pacing (WPM vs. ideal 145–175 WPM YouTube delivery band)
     - Throat-Clearing / Filler Penalty (detects slow "hey guys welcome back, like & subscribe" intros)
     - Open Loops & Pattern Interrupts across the script
     - Concrete Specificity & Proof Markers (numbers, timeframes, comparisons)
     - Composite Hook Strength Score (0–100) + targeted rewrite advice
  3. Optionally runs Pydantic-structured LLM deep deconstruction via `LLMGateway.chat_structured()`
     to extract Visual Proof Cue, Curiosity Bridge, and an adapted hook rewrite.
"""

from __future__ import annotations

import asyncio
import logging
import re
from typing import Any

from pydantic import BaseModel, Field

from app.core.llm_router import LLMGateway, llm_gateway

logger = logging.getLogger(__name__)

_THROAT_CLEARING_PATTERNS = [
    re.compile(r"\bhey guys\b", re.I),
    re.compile(r"\bwelcome back to (?:my|our) channel\b", re.I),
    re.compile(r"\bdon'?t forget to (?:like|subscribe|hit the bell)\b", re.I),
    re.compile(r"\bin today'?s video we are going to\b", re.I),
    re.compile(r"\bbefore we get started\b", re.I),
    re.compile(r"\bsmash that subscribe\b", re.I),
]

_OPEN_LOOP_PATTERNS = [
    re.compile(r"\bbut (?:here'?s|what happened|there'?s a)\b", re.I),
    re.compile(r"\bwait until\b", re.I),
    re.compile(r"\bby the end of\b", re.I),
    re.compile(r"\bthe (?:third|last|real|hidden) (?:one|reason|catch|twist)\b", re.I),
    re.compile(r"\bmost people (?:miss|get wrong|don'?t realize)\b", re.I),
    re.compile(r"\bturned out\b", re.I),
    re.compile(r"\bexcept\b", re.I),
]

_PROOF_PATTERNS = [
    re.compile(r"\b\d+(?:[.,]\d+)?\s*(?:%|x|k|m|days?|hours?|mins?|weeks?|months?|years?|\$|₹)\b", re.I),
    re.compile(r"\b(?:tested|measured|built|spent|analyzed|screen|chart|live|proof|benchmark)\b", re.I),
]


class DeepHookBlueprintLLM(BaseModel):
    visual_proof_cue: str = Field(..., max_length=300)
    curiosity_bridge: str = Field(..., max_length=300)
    pacing_critique: str = Field(..., max_length=300)
    rewritten_opening_15s: str = Field(..., max_length=600)


def _classify_hook_archetype(opening_text: str) -> str:
    low = opening_text.lower()
    if any(p.search(opening_text) for p in _PROOF_PATTERNS) and any(
        w in low for w in ("tested", "built", "spent", "analyzed", "benchmark", "live", "here is", "look at")
    ):
        return "direct_proof"
    if any(p.search(opening_text) for p in _OPEN_LOOP_PATTERNS):
        return "curiosity_gap"
    if "?" in opening_text[:180]:
        return "question_hook"
    if any(w in low for w in ("wrong", "mistake", "failing", "killing", "stop doing", "broken", "losing")):
        return "problem_agitation"
    if any(w in low for w in ("last week", "yesterday", "two years ago", "i tried", "when i started")):
        return "story_open"
    return "bold_claim"


def analyze_hook_structure(
    *,
    transcript_text: str | None = None,
    segments: list[dict[str, Any]] | None = None,
    target_wpm: int = 160,
) -> dict[str, Any]:
    """
    Deterministically analyze the first 30 seconds and full-script retention mechanics.
    Works on either timestamped YouTube caption segments OR raw draft script text.
    """
    opening_words: list[str] = []
    full_text = (transcript_text or "").strip()
    measured_window_sec = 30.0

    if segments:
        full_parts = []
        open_parts = []
        last_open_end = 0.0
        for seg in segments:
            txt = str(seg.get("text") or "").strip()
            if not txt:
                continue
            full_parts.append(txt)
            start = float(seg.get("start") or 0.0)
            dur = float(seg.get("duration") or 0.0)
            if start < 30.0:
                open_parts.append(txt)
                last_open_end = max(last_open_end, min(30.0, start + dur))
        full_text = " ".join(full_parts).strip()
        opening_text = " ".join(open_parts).strip()
        opening_words = opening_text.split()
        measured_window_sec = max(5.0, last_open_end or 30.0)
    else:
        all_words = full_text.split()
        # Estimate 30s window from target speaking tempo (~80 words at 160 WPM)
        est_30s_words = max(25, int(target_wpm * 0.5))
        opening_words = all_words[:est_30s_words]
        opening_text = " ".join(opening_words)
        measured_window_sec = max(5.0, (len(opening_words) / max(100, target_wpm)) * 60.0)

    if not opening_text:
        return {
            "status": "empty_transcript",
            "hook_strength_score": 0.0,
            "hook_archetype": "unknown",
            "suggestions": ["Provide a YouTube video ID with captions or paste a draft script to analyze."],
        }

    word_count_30s = len(opening_words)
    estimated_wpm = round((word_count_30s / max(5.0, measured_window_sec)) * 60.0, 1)

    filler_matches = [p.pattern for p in _THROAT_CLEARING_PATTERNS if p.search(opening_text)]
    open_loops_opening = sum(len(p.findall(opening_text)) for p in _OPEN_LOOP_PATTERNS)
    open_loops_total = sum(len(p.findall(full_text)) for p in _OPEN_LOOP_PATTERNS)
    proof_hits_opening = sum(len(p.findall(opening_text)) for p in _PROOF_PATTERNS)
    archetype = _classify_hook_archetype(opening_text)

    # Sub-scores (0..100)
    # 1. Zero-filler / time-to-value score
    filler_penalty = min(35.0, len(filler_matches) * 18.0)
    ttv_score = max(10.0, 100.0 - filler_penalty)

    # 2. Pacing fit (ideal YouTube hook cadence: 140–185 WPM)
    if 140 <= estimated_wpm <= 185:
        pacing_score = 96.0
    elif 115 <= estimated_wpm < 140 or 185 < estimated_wpm <= 215:
        pacing_score = 76.0
    else:
        pacing_score = 52.0

    # 3. Proof & specificity in opening 30s
    proof_score = min(100.0, 35.0 + proof_hits_opening * 24.0)

    # 4. Curiosity / open-loop tension
    loop_score = min(100.0, 35.0 + open_loops_opening * 32.0 + (15.0 if "?" in opening_text else 0.0))

    hook_strength = round(
        0.30 * ttv_score + 0.20 * pacing_score + 0.25 * proof_score + 0.25 * loop_score,
        1,
    )

    suggestions: list[str] = []
    if filler_matches:
        suggestions.append(
            "Cut throat-clearing intro lines ('hey guys', 'welcome back', 'like & subscribe') from the first 30s — open directly on the tension or visual proof."
        )
    if proof_hits_opening == 0:
        suggestions.append(
            "Add concrete proof in the first 15 seconds (a real number, chart, live screen result, or specific comparison) to validate the title's promise."
        )
    if open_loops_opening == 0 and "?" not in opening_text:
        suggestions.append(
            "Plant at least one explicit curiosity bridge ('but here's the catch...', 'wait until you see the third test') before second 25."
        )
    if estimated_wpm < 130:
        suggestions.append(f"Opening pace is slow ({estimated_wpm} WPM); tighten pauses or trim setup words toward 150–175 WPM.")
    elif estimated_wpm > 205:
        suggestions.append(f"Opening pace is rushed ({estimated_wpm} WPM); add a brief visual beat after your main claim.")

    return {
        "status": "analyzed",
        "hook_strength_score": hook_strength,
        "hook_archetype": archetype,
        "first_30s_excerpt": opening_text[:600],
        "metrics": {
            "opening_word_count": word_count_30s,
            "estimated_opening_wpm": estimated_wpm,
            "filler_phrases_detected": len(filler_matches),
            "proof_signals_in_30s": proof_hits_opening,
            "open_loops_in_30s": open_loops_opening,
            "open_loops_total": open_loops_total,
            "total_word_count": len(full_text.split()),
        },
        "sub_scores": {
            "time_to_value": round(ttv_score, 1),
            "pacing_fit": round(pacing_score, 1),
            "concrete_proof": round(proof_score, 1),
            "curiosity_tension": round(loop_score, 1),
        },
        "suggestions": suggestions,
    }


def _fetch_youtube_transcript_sync(video_id: str, languages: tuple[str, ...] = ("en", "hi", "en-IN")) -> list[dict[str, Any]]:
    """Fetch caption segments via `youtube-transcript-api` if installed (supports v0.6 and v1.x)."""
    try:
        from youtube_transcript_api import YouTubeTranscriptApi  # type: ignore[import-not-found]
    except ImportError:
        return []

    try:
        if hasattr(YouTubeTranscriptApi, "get_transcript"):
            raw = YouTubeTranscriptApi.get_transcript(video_id, languages=list(languages))
            return [dict(item) for item in raw]
        api = YouTubeTranscriptApi()
        fetched = api.fetch(video_id, languages=list(languages))
        return [
            {"text": s.text, "start": s.start, "duration": s.duration}
            for s in fetched
        ]
    except Exception as exc:
        logger.debug("Transcript fetch unavailable for video %s: %s", video_id, exc)
        return []


class TranscriptHookAnalyzer:
    """Combines YouTube caption retrieval, deterministic retention mechanics, and optional LLM blueprints."""

    def __init__(self, gateway: LLMGateway | None = None) -> None:
        self.gateway = gateway or llm_gateway

    async def analyze(
        self,
        *,
        youtube_video_id: str | None = None,
        transcript_text: str | None = None,
        segments: list[dict[str, Any]] | None = None,
        creator_niche: str = "",
        use_llm_blueprint: bool = False,
    ) -> dict[str, Any]:
        resolved_segments = segments
        source = "provided_script"

        if not resolved_segments and not (transcript_text or "").strip() and youtube_video_id:
            resolved_segments = await asyncio.to_thread(_fetch_youtube_transcript_sync, youtube_video_id.strip())
            source = "youtube_captions" if resolved_segments else "captions_unavailable"

        result = analyze_hook_structure(transcript_text=transcript_text, segments=resolved_segments)
        result["source"] = source
        result["youtube_video_id"] = youtube_video_id

        if use_llm_blueprint and result.get("status") == "analyzed":
            try:
                blueprint = await self.gateway.chat_structured(
                    messages=[
                        {
                            "role": "system",
                            "content": (
                                "You are an elite YouTube retention producer. Deconstruct this opening 30-second "
                                "transcript and return a crisp visual proof cue, curiosity bridge, pacing critique, "
                                "and an improved 15-second spoken hook rewrite."
                            ),
                        },
                        {
                            "role": "user",
                            "content": (
                                f"Creator niche: {creator_niche or 'General'}\n"
                                f"Detected archetype: {result['hook_archetype']} | Score: {result['hook_strength_score']}/100\n"
                                f"Opening 30s transcript:\n{result['first_30s_excerpt']}"
                            ),
                        },
                    ],
                    response_model=DeepHookBlueprintLLM,
                    temperature=0.35,
                    prefer_provider="groq",
                )
                result["llm_blueprint"] = blueprint.model_dump()
            except Exception as exc:
                logger.debug("Optional LLM hook blueprint skipped: %s", exc)
                result["llm_blueprint"] = None

        return result


transcript_hook_analyzer = TranscriptHookAnalyzer()
