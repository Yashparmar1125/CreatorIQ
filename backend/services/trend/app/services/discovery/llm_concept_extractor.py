"""
LLM Concept Normalizer & Topic Clustering Engine.
Transforms raw video titles and search phrases into durable, Pydantic-validated Canonical Concepts.
"""

from __future__ import annotations

import logging
from typing import Any

from pydantic import BaseModel, Field

from app.core.llm_router import LLMGateway, llm_gateway

logger = logging.getLogger(__name__)


class ExtractedConceptItem(BaseModel):
    proposed_name: str = Field(..., min_length=3, max_length=160)
    category: str = Field(..., min_length=2, max_length=80)
    description: str = Field(default="", max_length=600)
    include_terms: list[str] = Field(default_factory=list, max_length=8)
    exclude_terms: list[str] = Field(default_factory=list, max_length=8)
    confidence_score: float = Field(default=0.70, ge=0.0, le=1.0)


class ExtractedConceptsEnvelope(BaseModel):
    concepts: list[ExtractedConceptItem] = Field(default_factory=list, max_length=5)


class LLMConceptExtractor:
    """Clusters noisy creator signals into clean, search-ready canonical concepts via structured LLM output."""

    def __init__(self, gateway: LLMGateway | None = None) -> None:
        self.router = gateway or llm_gateway

    async def extract_concepts_from_signals(
        self,
        category: str,
        signals: list[dict[str, Any]],
        existing_concept_names: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        if not signals:
            return []

        titles = [s.get("title") for s in signals if s.get("title")][:30]
        if not titles:
            return []

        existing_str = ", ".join(f"'{name}'" for name in (existing_concept_names or [])[:20])

        system_prompt = (
            "You are CreatorIQ's Chief Topic Taxonomy Engine. Analyze raw trending video titles, "
            "search queries, and creator discussions, and identify 1 to 3 distinct, emerging CANONICAL CONCEPTS. "
            "A Canonical Concept is a broad, repeatable topic cluster that multiple creators are making videos about "
            "(including major breaking news, corporate controversies, technology shifts, and public debates).\n\n"
            "DO NOT create single-video titles or clickbait names (e.g. 'I Tried X for 7 Days' is NOT a concept; "
            "'Carnivore Diet & Animal-Based Nutrition' IS a concept; "
            "'Starlink vs Indian Telcos Satellite Spectrum Debate' IS a concept).\n\n"
            f"Already existing concepts in this niche: [{existing_str}]. DO NOT duplicate or closely rephrase these."
        )

        user_content = f"Niche: {category}\nRaw Trending Titles & Signals:\n" + "\n".join(f"- {t}" for t in titles)

        try:
            validated = await self.router.chat_structured(
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_content},
                ],
                response_model=ExtractedConceptsEnvelope,
                temperature=0.25,
                prefer_provider="groq",
            )
            return [c.model_dump() for c in validated.concepts]
        except Exception as exc:
            logger.error("Structured LLM concept extraction failed for category %s: %s", category, exc)
            return []
