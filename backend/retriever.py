"""
retriever.py
------------
Retrieves the most relevant document chunks for a user's question.

Responsibilities:
1. Convert the user's question into an embedding.
2. Search the FAISS vector store.
3. Apply a similarity threshold.
4. Return only sufficiently relevant chunks.
5. Preserve source, page, and chunk information for citations.

The similarity threshold is an important anti-hallucination safeguard:
if the knowledge base does not contain sufficiently relevant information,
the system can avoid sending unrelated context to the LLM.
"""

import os
from dataclasses import dataclass
from typing import List

from embeddings import EmbeddingModel
from vector_store import VectorStore


@dataclass
class RetrievedChunk:
    """One relevant chunk returned from the vector database."""

    text: str
    source: str
    page: int
    chunk_id: str
    score: float


class Retriever:
    """Retrieves relevant document chunks using semantic similarity."""

    def __init__(
        self,
        embedding_model: EmbeddingModel,
        vector_store: VectorStore,
        top_k: int = None,
        score_threshold: float = None,
        max_per_source: int = None,
    ):
        self.embedding_model = embedding_model
        self.vector_store = vector_store

        self.top_k = (
            top_k
            if top_k is not None
            else int(os.getenv("TOP_K", "5"))
        )

        self.score_threshold = (
            score_threshold
            if score_threshold is not None
            else float(os.getenv("SCORE_THRESHOLD", "0.30"))
        )

        self.max_per_source = (
            max_per_source
            if max_per_source is not None
            else int(os.getenv("MAX_CHUNKS_PER_SOURCE", "3"))
        )

        if self.top_k <= 0:
            raise ValueError("TOP_K must be greater than 0.")

        if self.max_per_source <= 0:
            raise ValueError("MAX_CHUNKS_PER_SOURCE must be greater than 0.")

        if not 0.0 <= self.score_threshold <= 1.0:
            raise ValueError(
                "SCORE_THRESHOLD must be between 0.0 and 1.0."
            )

        self._source_stats_cache: dict[str, int] | None = None

    def retrieve(
        self,
        query: str,
        top_k: int = None
    ) -> List[RetrievedChunk]:
        """
        Retrieve relevant chunks for a user question.
        """

        if not query or not query.strip():
            return []

        search_top_k = (
            top_k
            if top_k is not None
            else self.top_k
        )

        if search_top_k <= 0:
            raise ValueError("top_k must be greater than 0.")

        # Convert user question into an embedding.
        query_embedding = self.embedding_model.encode_one(
            query.strip()
        )

        # Search a slightly wider candidate pool so per-source diversity
        # capping can still fill `search_top_k` results when possible.
        candidate_k = max(search_top_k * 2, search_top_k)
        raw_results = self.vector_store.search(
            query_embedding,
            top_k=candidate_k
        )

        results: List[RetrievedChunk] = []
        per_source_counts: dict[str, int] = {}

        for metadata, score in raw_results:
            # FAISS IndexFlatIP returns descending scores, so stop early below threshold.
            if score < self.score_threshold:
                break

            source_name = metadata["source"]
            if per_source_counts.get(source_name, 0) >= self.max_per_source:
                continue

            per_source_counts[source_name] = per_source_counts.get(source_name, 0) + 1

            results.append(
                RetrievedChunk(
                    text=metadata["text"],
                    source=source_name,
                    page=int(metadata["page"]),
                    chunk_id=metadata["chunk_id"],
                    score=float(score),
                )
            )
            if len(results) >= search_top_k:
                break

        return results

    def source_stats(self) -> dict[str, int]:
        """Return cached indexed chunk counts grouped by source document."""
        if self._source_stats_cache is None:
            counts: dict[str, int] = {}
            for item in self.vector_store.metadata:
                src = item.get("source", "unknown")
                counts[src] = counts.get(src, 0) + 1
            self._source_stats_cache = counts
        return dict(self._source_stats_cache)


if __name__ == "__main__":
    print("Loading embedding model...")

    embedding_model = EmbeddingModel()

    print("Loading vector store...")

    vector_store = VectorStore.load(
        "data/vector_store"
    )

    print(f"Vector store contains {len(vector_store)} chunks.")

    retriever = Retriever(
        embedding_model=embedding_model,
        vector_store=vector_store
    )

    query = "What is the minimum attendance percentage required?"

    print(f"\nQuery: {query}")
    print("\nRetrieved results:\n")

    results = retriever.retrieve(query)

    if not results:
        print("No sufficiently relevant information found.")
    else:
        for i, result in enumerate(results, start=1):

            print(
                f"{i}. "
                f"[score={result.score:.3f}] "
                f"{result.source} "
                f"(page {result.page})"
            )

            print(
                f"   Chunk ID: {result.chunk_id}"
            )

            print(
                f"   {result.text[:300]}..."
            )

            print()