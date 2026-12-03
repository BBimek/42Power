"""Leadership assistant: finds relevant materials and, with an API key, writes an answer with Claude."""

from __future__ import annotations

import logging
from typing import Any

from .config import Settings
from .store import DocumentIndex

LOGGER = logging.getLogger(__name__)
MAX_QUESTION = 500

SYSTEM_PROMPT = """You are the onboarding assistant for new leaders at a car manufacturer.
Answer only from the provided materials. If they do not contain the answer, say so briefly
and suggest who to ask (for example the HR Business Partner or the leader's own manager).
Keep answers short (at most 120 words), practical and friendly. Use plain text without Markdown headings.
Mention the material titles you used in the form [Title]."""


def _fallback_answer(question: str, docs: list[dict[str, Any]], language: str) -> str:
    if not docs:
        return ("V materiálech jsem nic nenašel. Zkuste jiná slova nebo se zeptejte svého HR Business Partnera."
                if language == "cs" else
                "I could not find this in the materials. Try other words or ask your HR Business Partner.")
    intro = ("Tady je, co říkají nejrelevantnější materiály:" if language == "cs"
             else "Here is what the most relevant materials say:")
    lines = [intro]
    for doc in docs[:3]:
        lines.append(f"• {doc.get('title')}: {DocumentIndex.snippet(doc, question, 220)}…")
    return "\n".join(lines)


def _claude_answer(settings: Settings, question: str, docs: list[dict[str, Any]], language: str) -> str | None:
    try:
        import anthropic  # optional dependency
    except ImportError:
        LOGGER.warning("The anthropic package is not installed; using search-only answers.")
        return None

    context = "\n\n".join(f"<material title=\"{d.get('title')}\">\n{DocumentIndex.snippet(d, question, 2500)}\n</material>"
                          for d in docs)
    reply_language = "Czech" if language == "cs" else "English"
    client = anthropic.Anthropic(api_key=settings.llm_api_key, max_retries=1, timeout=60.0)
    request = {
        "model": settings.llm_model,
        "max_tokens": 2000,
        "system": SYSTEM_PROMPT,
        "output_config": {"effort": "low"},
        "messages": [{"role": "user", "content":
                      f"{context}\n\nReply in {reply_language}.\nQuestion: {question}"}],
    }
    try:
        try:
            response = client.beta.messages.create(betas=["server-side-fallback-2026-07-01"],
                                                   fallbacks="default", **request)
        except (TypeError, anthropic.BadRequestError):
            response = client.messages.create(**request)
    except anthropic.AuthenticationError:
        LOGGER.warning("LLM_API_KEY was rejected; using search-only answers.")
        return None
    except (anthropic.RateLimitError, anthropic.APIStatusError, anthropic.APIConnectionError) as error:
        LOGGER.warning("Assistant request failed: %s", error)
        return None
    if response.stop_reason == "refusal":
        return None
    text = "".join(block.text for block in response.content if block.type == "text").strip()
    return text or None


def answer(settings: Settings, index: DocumentIndex, question: str, language: str) -> dict[str, Any]:
    question = " ".join(str(question or "").split())[:MAX_QUESTION]
    language = "cs" if language == "cs" else "en"
    if not question:
        raise ValueError("Ask a question first.")
    docs = index.search(question, limit=4, language=language.upper())
    text = None
    if settings.llm_enabled and docs:
        try:
            text = _claude_answer(settings, question, docs, language)
        except Exception:  # never break the assistant; fall back to search answers
            LOGGER.exception("Assistant AI answer failed; using search-only answer.")
    return {
        "answer": text or _fallback_answer(question, docs, language),
        "mode": "ai" if text else "search",
        "sources": [index.public(d) for d in docs],
    }
