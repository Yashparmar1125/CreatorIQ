"""Multilingual quality gate — rejects spam/scandals while supporting English, Hinglish, Hindi & global creators."""

from __future__ import annotations

import re

from app.core.config import settings

try:
    from langdetect import detect as _detect_lang

    _LANGDETECT_AVAILABLE = True
except ImportError:
    _LANGDETECT_AVAILABLE = False

# Titles matching these patterns are news scandals, not content opportunities
_REJECT_PATTERNS: list[re.Pattern[str]] = [
    re.compile(p, re.I)
    for p in [
        r"\bviral video\b",
        r"\bviral news\b",
        r"\bviral clip\b",
        r"\bgirl viral\b",
        r"\bboy viral\b",
        r"\bman viral\b",
        r"\bwoman viral\b",
        r"\bscandal\b",
        r"\bleaked\b",
        r"\barrested\b",
        r"\bdeath\b",
        r"\bmurder\b",
        r"\baccident\b",
        r"\bpolitician\b",
        r"\belection\b",
        r"\bviral video news\b",
    ]
]

# At least one creator-actionable signal (multilingual-aware: English + Hinglish + Devanagari cues)
_CREATOR_TOPIC_SIGNALS: list[str] = [
    "comedy", "meme", "memes", "funny", "joke", "roast", "skit",
    "movie", "film", "series", "show", "trailer", "review", "ott", "netflix",
    "bollywood", "hollywood", "anime", "song", "music", "dance",
    "game", "gaming", "minecraft", "valorant", "pubg", "bgmi", "esports", "gameplay",
    "challenge", "prank", "reaction", "shorts", "vlog", "tutorial",
    "tips", "hacks", "recipe", "workout", "fitness", "travel", "beauty",
    "tech", "ai", "gadget", "phone", "coding", "study", "exam", "unboxing", "vs",
    "explained", "comparison", "setup", "launch", "guide", "analysis", "features",
    "update", "first impressions", "how", "what", "why", "build", "test", "live", "podcast",
    "stock", "stocks", "market", "invest", "investing", "finance", "money",
    "trading", "nifty", "sensex", "mutual fund", "dividend", "portfolio", "sip", "crypto",
    "trend", "trending", "new", "best", "top", "how to",
    # Common Hinglish & Hindi creator cues
    "kaise", "kya", "kyu", "kyun", "hindi", "india", "bharat", "paisa", "share", "price",
    "कैसे", "क्या", "क्यों", "रिव्यू", "गाइड", "टिप्स", "स्टॉक", "बिजनेस",
]

# Unicode script ranges for major supported creator markets (Latin, Devanagari, Tamil, Telugu, Bengali, CJK, Hangul)
_SUPPORTED_SCRIPT_RE = re.compile(
    r"[A-Za-z\u00C0-\u024F\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]"
)

_MIN_TITLE_LEN = 4
_MIN_SEARCH_VOLUME = 500


def _allowed_lang_codes() -> set[str]:
    raw = getattr(settings, "supported_languages", "en,hi,es,pt,fr,de,ja,ko,ta,te,mr,bn,id")
    return {code.strip().lower() for code in raw.split(",") if code.strip()}


def is_low_quality_title(title: str) -> bool:
    t = (title or "").strip().lower()
    if len(t) < _MIN_TITLE_LEN:
        return True
    # Reject pure punctuation / emoji / symbol spam with almost no readable script characters
    script_chars = len(_SUPPORTED_SCRIPT_RE.findall(title or ""))
    if script_chars < 3:
        return True
    return any(p.search(t) for p in _REJECT_PATTERNS)


def has_creator_topic_signal(title: str) -> bool:
    t = (title or "").lower()
    return any(sig in t for sig in _CREATOR_TOPIC_SIGNALS)


def is_supported_language_title(title: str, *, allowed_languages: set[str] | None = None) -> bool:
    """
    Multilingual content gate:
      - Allows English, Hindi (Devanagari), Hinglish (Romanized Hindi), and configured global languages.
      - Uses Unicode script validation first so Hinglish/short titles aren't falsely rejected by `langdetect`.
      - Only rejects clearly unsupported scripts or garbled symbol noise.
    """
    raw = (title or "").strip()
    if not raw:
        return False

    non_ws = re.sub(r"\s+", "", raw)
    if not non_ws:
        return False
    script_ratio = len(_SUPPORTED_SCRIPT_RE.findall(non_ws)) / max(1, len(non_ws))
    if script_ratio < 0.35:
        return False

    # Devanagari or Indian regional scripts are explicitly supported (Hindi/Marathi/Tamil/Telugu/Bengali)
    if re.search(r"[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F]", raw):
        return True

    # Short titles (< 24 chars) or mixed Romanized Hinglish frequently confuse langdetect -> allow if Latin-heavy
    if len(raw) < 24:
        return True

    if not _LANGDETECT_AVAILABLE:
        return True

    allowed = allowed_languages or _allowed_lang_codes()
    try:
        cleaned = re.sub(r"[^\w\s]", " ", raw).strip()
        if not cleaned:
            return True
        detected = _detect_lang(cleaned).lower()
        if detected in allowed:
            return True
        # Hinglish (Hindi written in Latin script) often classifies as 'so', 'id', 'tl', 'sw', 'af'
        ascii_alpha = sum(1 for c in raw if c.isascii() and c.isalpha())
        if ascii_alpha / max(1, len(non_ws)) >= 0.65:
            return True
        return False
    except Exception:
        return True


def is_english_title(title: str) -> bool:
    """Backward-compatible alias delegating to the multilingual supported-language gate."""
    return is_supported_language_title(title)


def passes_ingest_quality(title: str, *, search_volume: int = 0) -> bool:
    """Collector gate — skip junk before it enters the concept store."""
    if is_low_quality_title(title):
        return False
    if search_volume > 0 and search_volume < 100:
        return False
    if not is_supported_language_title(title):
        return False
    return True


def passes_feed_quality(title: str, *, search_volume: int = 0) -> bool:
    """Stricter gate for personalized feed."""
    if is_low_quality_title(title):
        return False
    if search_volume > 0 and search_volume < _MIN_SEARCH_VOLUME:
        return False
    if not has_creator_topic_signal(title):
        return False
    return True
