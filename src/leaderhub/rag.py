"""Retrieval for the assistant: split documents into chunks and rank them (hybrid search).

Standard library only. Two rankings are fused with reciprocal rank fusion:

- BM25 over word stems: text is lower-cased, accents are removed, English endings
  (-s, -es, -ed, -ing) are dropped and words are cut to a short stem, so "dovolená",
  "dovolenou" and "dovolene" match, and so do "start", "starts" and "started".
- Cosine similarity of character 4-grams (TF-IDF). It matches other word forms and
  compounds that the stems miss, which helps a lot with Czech.
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field, replace
from typing import Any

CHUNK_CHARS = 900
MAX_PARAGRAPH = 1200
STEM_LENGTH = 6
BM25_K1 = 1.4
BM25_B = 0.75
RRF_K = 60
# A chunk must match at least this share of the query's weighted terms (rare words weigh more),
# and score at least this share of the best chunk for the same query.
MIN_COVERAGE = 0.4
MIN_RELATIVE_SCORE = 0.35
NGRAM = 4
MIN_NGRAM_SIMILARITY = 0.16  # below this the character n-grams are only noise

STOPWORDS = set("""
a an and are as at be but by can do does for from has have how i if in into is it its me my of on or our
should so than that the their them then there these they this to us was we what when where which who why
will with would you your about after before more most also any all just not no yes very been being
a aby ale ani ano az bez bude budou by byl byla byli bylo byt co do i jak jake jaky je jeho jej jeji jejich
jen jeste ji jsem jsi jsme jsou jste k kam kde kdo kdy kdyz ke ktera ktere kteri ktery mezi mi mit mne mu
my na nad nam nas ne nebo neni nez o od on ona oni ono po pod pokud pro proc protoze pri s se si sve svuj
ta tak take taky tam te tedy ten tento tim to tohle tom tomu toto tu tuto ty u uz v ve vsak z za ze
""".split())


def fold(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", str(text).casefold())
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def stem(word: str) -> str:
    """Drop common English endings, then cut to STEM_LENGTH (which also covers most Czech endings)."""
    if len(word) > 4 and not word.isdigit():
        if word.endswith("ies"):
            word = word[:-3] + "y"
        elif word.endswith("ing") and len(word) > 5:
            word = word[:-3]
        elif word.endswith("ed") and len(word) > 4:
            word = word[:-2]
        elif word.endswith("es") and len(word) > 4 and word[-3] in "sxz":
            word = word[:-2]
        elif word.endswith("s") and not word.endswith("ss"):
            word = word[:-1]
    return word[:STEM_LENGTH]


def tokens(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", fold(text))
    return [stem(w) for w in words if len(w) > 1 and w not in STOPWORDS]


def ngrams(text: str) -> Counter:
    grams: Counter = Counter()
    for word in re.findall(r"[a-z0-9]+", fold(text)):
        if len(word) < 3 or word in STOPWORDS:
            continue
        padded = f" {word} "
        grams.update(padded[i:i + NGRAM] for i in range(max(1, len(padded) - NGRAM + 1)))
    return grams


@dataclass
class Chunk:
    doc_id: str
    index: int
    text: str
    title: str
    terms: Counter = field(default_factory=Counter)
    length: int = 0
    relevance: float = 0.0  # best score / top score of the same query, set by retrieve()


def split_chunks(text: str, size: int = CHUNK_CHARS) -> list[str]:
    """Group paragraphs into chunks of about ``size`` characters; split long paragraphs by sentence."""
    pieces: list[str] = []
    for paragraph in (p.strip() for p in text.split("\n\n")):
        if not paragraph:
            continue
        if len(paragraph) <= MAX_PARAGRAPH:
            pieces.append(paragraph)
            continue
        sentence_group = ""
        for sentence in re.split(r"(?<=[.!?])\s+", paragraph):
            if sentence_group and len(sentence_group) + len(sentence) > size:
                pieces.append(sentence_group)
                sentence_group = ""
            sentence_group = f"{sentence_group} {sentence}".strip()
        if sentence_group:
            pieces.append(sentence_group)

    chunks: list[str] = []
    current = ""
    for piece in pieces:
        if current and len(current) + len(piece) > size:
            chunks.append(current)
            # Keep a short heading or bullet with the next chunk for context.
            current = current.rsplit("\n\n", 1)[-1] if len(current.rsplit("\n\n", 1)[-1]) < 120 else ""
        current = f"{current}\n\n{piece}".strip()
    if current:
        chunks.append(current)
    return chunks


def ai_about(doc: dict[str, Any]) -> str:
    """One extra passage for documents processed by AI (pipelines/enrich.py)."""
    summaries = doc.get("summary_i18n") or {}
    lines = [str(summaries.get(lang) or "") for lang in ("cs", "en")]
    lines += [str(q) for q in doc.get("questions") or []]
    lines = [line for line in dict.fromkeys(lines) if line.strip()]
    return "\n\n".join(lines)


class ChunkIndex:
    """BM25 index over document chunks. Titles count as part of every chunk."""

    def __init__(self, documents: list[dict[str, Any]]) -> None:
        self.chunks: list[Chunk] = []
        self.languages: dict[str, set[str]] = {}
        for doc in documents:
            text = str(doc.get("text") or doc.get("summary") or "").strip()
            if not text:
                continue
            title = str(doc.get("title") or "")
            self.languages[doc["id"]] = {str(code).upper() for code in doc.get("languages") or []}
            title_terms = tokens(title)
            parts = split_chunks(text)
            about = ai_about(doc)
            if about:  # AI summaries in both languages and its questions: finds the document across languages
                parts.append(about)
            for number, part in enumerate(parts):
                terms = Counter(tokens(part))
                for term in title_terms:  # boost the title a little
                    terms[term] += 2
                self.chunks.append(Chunk(doc["id"], number, part, title, terms, sum(terms.values())))
        self.document_frequency: Counter = Counter()
        for chunk in self.chunks:
            self.document_frequency.update(chunk.terms.keys())
        total = sum(chunk.length for chunk in self.chunks)
        self.average_length = total / len(self.chunks) if self.chunks else 1.0

        # Character n-gram TF-IDF vectors (sparse, L2-normalised).
        chunk_grams = [ngrams(f"{chunk.title} {chunk.text}") for chunk in self.chunks]
        gram_df: Counter = Counter()
        for grams in chunk_grams:
            gram_df.update(grams.keys())
        n = max(len(self.chunks), 1)
        self.gram_idf = {gram: math.log((1 + n) / (1 + df)) + 1 for gram, df in gram_df.items()}
        self.vectors = [self._vector(grams) for grams in chunk_grams]

    def _idf(self, term: str) -> float:
        n = len(self.chunks)
        df = self.document_frequency.get(term, 0)
        return math.log(1 + (n - df + 0.5) / (df + 0.5))

    def _vector(self, grams: Counter) -> dict[str, float]:
        vector = {g: (1 + math.log(c)) * self.gram_idf[g] for g, c in grams.items() if g in self.gram_idf}
        norm = math.sqrt(sum(v * v for v in vector.values())) or 1.0
        return {g: v / norm for g, v in vector.items()}

    def similar(self, query: str, limit: int = 30) -> list[tuple[float, Chunk]]:
        """Cosine similarity of character n-grams; catches word forms the stems miss."""
        query_vector = self._vector(ngrams(query))
        if not query_vector:
            return []
        scored = []
        for chunk, vector in zip(self.chunks, self.vectors):
            small, large = (query_vector, vector) if len(query_vector) < len(vector) else (vector, query_vector)
            similarity = sum(weight * large.get(gram, 0.0) for gram, weight in small.items())
            if similarity >= MIN_NGRAM_SIMILARITY:
                scored.append((similarity, chunk))
        scored.sort(key=lambda item: item[0], reverse=True)
        if scored:
            floor = scored[0][0] * 0.6
            scored = [item for item in scored if item[0] >= floor]
        return scored[:limit]

    def search(self, query: str, limit: int = 30) -> list[tuple[float, Chunk]]:
        """BM25 ranking. Weak matches (few of the query's important words, or far below the best) are dropped."""
        query_terms = set(tokens(query))
        if not query_terms or not self.chunks:
            return []
        idf = {term: self._idf(term) for term in query_terms}
        # Words that occur nowhere (other word forms, typos) cannot match, so they do not count against coverage.
        total_weight = sum(weight for term, weight in idf.items() if self.document_frequency.get(term))
        scored: list[tuple[float, Chunk]] = []
        for chunk in self.chunks:
            score = 0.0
            matched_weight = 0.0
            for term in query_terms:
                frequency = chunk.terms.get(term)
                if not frequency:
                    continue
                matched_weight += idf[term]
                norm = BM25_K1 * (1 - BM25_B + BM25_B * chunk.length / self.average_length)
                score += idf[term] * frequency * (BM25_K1 + 1) / (frequency + norm)
            if score > 0 and matched_weight >= MIN_COVERAGE * total_weight:
                scored.append((score, chunk))
        scored.sort(key=lambda item: item[0], reverse=True)
        if scored:
            floor = scored[0][0] * MIN_RELATIVE_SCORE
            scored = [item for item in scored if item[0] >= floor]
        return scored[:limit]

    def retrieve(self, queries: list[str], limit: int = 6, per_document: int = 2,
                 language: str | None = None) -> list[Chunk]:
        """Fuse BM25 and n-gram rankings of several queries (reciprocal rank fusion); keep a few chunks per document."""
        fused: dict[tuple[str, int], float] = {}
        by_key: dict[tuple[str, int], Chunk] = {}
        relevance: dict[tuple[str, int], float] = {}
        rankings = [self.search(query) for query in queries] + [self.similar(query) for query in queries]
        for results in rankings:
            for rank, (score, chunk) in enumerate(results):
                key = (chunk.doc_id, chunk.index)
                fused[key] = fused.get(key, 0.0) + 1.0 / (RRF_K + rank + 1)
                relevance[key] = max(relevance.get(key, 0.0), score / results[0][0])
                by_key[key] = chunk
        if language:
            for key in fused:
                if language.upper() in self.languages.get(key[0], set()):
                    fused[key] *= 1.15
        selected: list[Chunk] = []
        per_doc: Counter = Counter()
        for key, _ in sorted(fused.items(), key=lambda item: item[1], reverse=True):
            if per_doc[key[0]] >= per_document:
                continue
            per_doc[key[0]] += 1
            selected.append(replace(by_key[key], relevance=round(relevance[key], 3)))
            if len(selected) >= limit:
                break
        return selected


def best_sentences(text: str, query: str, count: int = 2, max_chars: int = 320) -> str:
    """The sentences of ``text`` that share the most words with the query, in their original order."""
    query_terms = set(tokens(query))
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", text) if len(s.strip()) > 25]
    prose = [s for s in sentences if s.count("|") < 2]  # skip table rows when there is prose
    sentences = prose or sentences
    if not sentences:
        return text[:max_chars].strip()
    ranked = sorted(range(len(sentences)),
                    key=lambda i: (-len(query_terms & set(tokens(sentences[i]))), i))[:count]
    excerpt = " ".join(sentences[i].lstrip("- ") for i in sorted(ranked))
    if len(excerpt) > max_chars:
        excerpt = excerpt[:max_chars].rsplit(" ", 1)[0] + "…"
    return excerpt
