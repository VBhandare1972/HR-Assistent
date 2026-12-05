from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

import httpx
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

from .config import settings

try:
    import faiss  # type: ignore

    HAS_FAISS = True
except ImportError:
    faiss = None
    HAS_FAISS = False


# Domain synonym expansion so equivalent HR phrasing maps closely in local vector search.
_HR_SYNONYM_GROUPS: tuple[tuple[str, ...], ...] = (
    ("leave", "leaves", "pto", "vacation", "time off", "allowance", "holiday", "holidays", "sick", "casual"),
    ("attendance", "shift", "timing", "timings", "hours", "check-in", "checkin", "late", "punctuality", "biometric"),
    ("wfh", "work from home", "remote", "hybrid", "telecommute", "telework"),
    ("joining", "onboarding", "documents", "documentation", "verification", "offer", "bgv", "background check"),
    ("benefits", "insurance", "medical", "health", "pf", "provident", "gratuity", "reimbursement", "wellness", "perks"),
    ("resignation", "notice", "exit", "offboarding", "separation"),
)


def expand_hr_query(text: str) -> str:
    lowered = text.lower()
    additions: list[str] = []
    for group in _HR_SYNONYM_GROUPS:
        if any(re.search(rf"\b{re.escape(term)}\b", lowered) for term in group):
            additions.extend(group[:4])
    if not additions:
        return text
    return f"{text} {' '.join(additions)}"


@dataclass
class IndexedChunk:
    chunk_id: str
    document_id: str
    document_name: str
    category: str
    version: str
    effective_date: str
    chunk_index: int
    page_number: int
    section_title: str
    content: str


@dataclass
class SearchHit:
    chunk: IndexedChunk
    score: float


class LocalVectorStore:
    """Hybrid local vector store using FAISS (when available) or NumPy cosine search.

    Uses Ollama embeddings when a local Ollama server and embedding model are available,
    and always maintains a TF-IDF vector index so local semantic/lexical retrieval works
    with zero external dependencies.
    """

    def __init__(self) -> None:
        self.chunks: list[IndexedChunk] = []
        self._vectorizer: TfidfVectorizer | None = None
        self._tfidf_matrix: np.ndarray | None = None
        self._dense_matrix: np.ndarray | None = None
        self._faiss_index: Any = None
        self.embedding_backend: str = "Local TF-IDF"
        self.vector_backend: str = "FAISS IndexFlatIP" if HAS_FAISS else "NumPy Cosine Index"

    def build_index(self, chunks: list[IndexedChunk], use_ollama_embeddings: bool = False) -> None:
        self.chunks = chunks
        self._vectorizer = None
        self._tfidf_matrix = None
        self._dense_matrix = None
        self._faiss_index = None

        if not chunks:
            self.embedding_backend = "Local TF-IDF (Empty)"
            return

        corpus = [
            f"{c.document_name} {c.category} {c.section_title}\n{c.content}"
            for c in chunks
        ]
        vectorizer = TfidfVectorizer(
            lowercase=True,
            stop_words="english",
            ngram_range=(1, 2),
            sublinear_tf=True,
            max_features=12000,
        )
        sparse = vectorizer.fit_transform(corpus)
        tfidf_dense = sparse.astype(np.float32).toarray()
        tfidf_dense = _l2_normalize(tfidf_dense)

        self._vectorizer = vectorizer
        self._tfidf_matrix = tfidf_dense

        if use_ollama_embeddings:
            dense = self._fetch_ollama_embeddings([c.content for c in chunks])
            if dense is not None and len(dense) == len(chunks):
                dense_norm = _l2_normalize(dense)
                self._dense_matrix = dense_norm
                self.embedding_backend = f"Ollama ({settings.ollama_embed_model}) + Local TF-IDF"
                self._build_faiss(dense_norm)
                return

        self.embedding_backend = "Local TF-IDF"
        self._build_faiss(tfidf_dense)

    def _build_faiss(self, matrix: np.ndarray) -> None:
        if HAS_FAISS and matrix.size > 0:
            dim = matrix.shape[1]
            index = faiss.IndexFlatIP(dim)
            index.add(np.ascontiguousarray(matrix, dtype=np.float32))
            self._faiss_index = index
            self.vector_backend = "FAISS IndexFlatIP"
        else:
            self.vector_backend = "NumPy Cosine Index"

    def search(
        self,
        query: str,
        top_k: int = 4,
        category: str | None = None,
        use_ollama_embeddings: bool = False,
    ) -> list[SearchHit]:
        if not self.chunks or self._vectorizer is None or self._tfidf_matrix is None:
            return []

        expanded_query = expand_hr_query(query)
        q_raw = self._vectorizer.transform([query]).astype(np.float32).toarray()
        q_raw = _l2_normalize(q_raw)
        q_exp = self._vectorizer.transform([expanded_query]).astype(np.float32).toarray()
        q_exp = _l2_normalize(q_exp)

        # Combine exact query similarity with HR synonym-expanded similarity so
        # equivalent phrasings (e.g. "leaves" vs "leave allowance") retrieve accurately.
        raw_scores = (self._tfidf_matrix @ q_raw[0]).astype(np.float32)
        exp_scores = (self._tfidf_matrix @ q_exp[0]).astype(np.float32)
        tfidf_scores = np.maximum(raw_scores, 0.85 * exp_scores).astype(np.float32)

        scores = tfidf_scores
        if use_ollama_embeddings and self._dense_matrix is not None:
            q_dense = self._fetch_ollama_embeddings([query])
            if q_dense is not None and q_dense.shape[1] == self._dense_matrix.shape[1]:
                q_dense_norm = _l2_normalize(q_dense)
                if self._faiss_index is not None:
                    dense_sims, dense_ids = self._faiss_index.search(
                        np.ascontiguousarray(q_dense_norm, dtype=np.float32),
                        len(self.chunks),
                    )
                    dense_scores = np.zeros(len(self.chunks), dtype=np.float32)
                    for sim, idx in zip(dense_sims[0], dense_ids[0]):
                        if idx >= 0:
                            dense_scores[idx] = float(sim)
                else:
                    dense_scores = (self._dense_matrix @ q_dense_norm[0]).astype(np.float32)
                scores = 0.65 * dense_scores + 0.35 * tfidf_scores
        elif self._faiss_index is not None and self._dense_matrix is None:
            sims_raw, ids_raw = self._faiss_index.search(
                np.ascontiguousarray(q_raw, dtype=np.float32),
                len(self.chunks),
            )
            sims_exp, ids_exp = self._faiss_index.search(
                np.ascontiguousarray(q_exp, dtype=np.float32),
                len(self.chunks),
            )
            faiss_raw = np.zeros(len(self.chunks), dtype=np.float32)
            for sim, idx in zip(sims_raw[0], ids_raw[0]):
                if idx >= 0:
                    faiss_raw[idx] = float(sim)
            faiss_exp = np.zeros(len(self.chunks), dtype=np.float32)
            for sim, idx in zip(sims_exp[0], ids_exp[0]):
                if idx >= 0:
                    faiss_exp[idx] = float(sim)
            scores = np.maximum(faiss_raw, 0.85 * faiss_exp).astype(np.float32)

        ranked_indices = np.argsort(-scores)
        hits: list[SearchHit] = []
        for idx in ranked_indices:
            chunk = self.chunks[int(idx)]
            if category and category.lower() != "all" and chunk.category.lower() != category.lower():
                continue
            hits.append(SearchHit(chunk=chunk, score=float(scores[int(idx)])))
            if len(hits) >= top_k:
                break
        return hits

    @staticmethod
    def _fetch_ollama_embeddings(texts: list[str]) -> np.ndarray | None:
        if not texts:
            return None
        try:
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(
                    f"{settings.ollama_base_url}/api/embed",
                    json={"model": settings.ollama_embed_model, "input": texts},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    embeddings = data.get("embeddings")
                    if embeddings:
                        return np.array(embeddings, dtype=np.float32)
        except Exception:
            return None
        return None


def _l2_normalize(matrix: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1.0, norms)
    return (matrix / norms).astype(np.float32)
