"""
embeddings.py
-------------
Wraps a local sentence-transformers model to turn text into vectors.
This runs entirely on your machine (CPU is fine) -- NO API key required
for this step. Only the answer-generation step (llm.py) needs an API key.
"""

import os
from typing import List

import numpy as np
from sentence_transformers import SentenceTransformer


class EmbeddingModel:
    def __init__(self, model_name: str = None):
        self.model_name = model_name or os.getenv(
            "EMBEDDING_MODEL", "all-MiniLM-L6-v2"
        )
        self.default_batch_size = max(1, int(os.getenv("EMBEDDING_BATCH_SIZE", "32")))
        self._model = SentenceTransformer(self.model_name)
        self.dimension = self._model.get_sentence_embedding_dimension()

    def encode(self, texts: List[str], batch_size: int = None) -> np.ndarray:
        """Return contiguous L2-normalized float32 embeddings for FAISS."""
        if isinstance(texts, str):
            texts = [texts]
        if not texts:
            return np.empty((0, self.dimension), dtype="float32")
        embeddings = self._model.encode(
            texts,
            batch_size=batch_size or self.default_batch_size,
            show_progress_bar=False,
            normalize_embeddings=True,
        )
        return np.ascontiguousarray(embeddings, dtype="float32")

    def encode_one(self, text: str) -> np.ndarray:
        return self.encode([text], batch_size=1)[0]


if __name__ == "__main__":
    model = EmbeddingModel()
    vecs = model.encode(["hostel leave policy", "exam attendance rules"])
    print(f"Embedding dimension: {model.dimension}")
    print(f"Output shape: {vecs.shape}")
