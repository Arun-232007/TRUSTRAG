"""
vector_store.py
----------------
FAISS-based vector store for the RAG pipeline.

Responsibilities:
1. Store chunk embeddings in FAISS.
2. Keep chunk metadata alongside each vector.
3. Search for the most relevant chunks.
4. Save the FAISS index to disk.
5. Load the saved index when the application starts.

The embeddings are normalized in embeddings.py, so
IndexFlatIP can be used for cosine-similarity search.
"""

import os
import pickle
from dataclasses import asdict
from typing import List, Tuple

import faiss
import numpy as np

from chunking import Chunk


class VectorStore:
    """Stores and searches document chunk embeddings using FAISS."""

    def __init__(self, dimension: int):
        """
        Create an empty FAISS vector store.

        Args:
            dimension: Number of dimensions in each embedding.
                       all-MiniLM-L6-v2 produces 384 dimensions.
        """
        self.dimension = dimension

        # Inner Product on normalized vectors = cosine similarity
        self.index = faiss.IndexFlatIP(dimension)

        # Metadata is kept in the same order as FAISS vectors.
        self.metadata: List[dict] = []

    def add(
        self,
        embeddings: np.ndarray,
        chunks: List[Chunk]
    ) -> None:
        """
        Add embeddings and their corresponding chunks to FAISS.

        Args:
            embeddings: NumPy array containing document embeddings.
            chunks: Chunk objects corresponding to the embeddings.
        """

        # Check number of embeddings and chunks
        if embeddings.shape[0] != len(chunks):
            raise ValueError(
                "embeddings/chunks length mismatch: "
                f"{embeddings.shape[0]} embeddings for "
                f"{len(chunks)} chunks"
            )

        # Check embedding dimension
        if embeddings.shape[1] != self.dimension:
            raise ValueError(
                f"Embedding dimension mismatch: "
                f"expected {self.dimension}, "
                f"got {embeddings.shape[1]}"
            )

        # FAISS expects contiguous float32 (avoids duplicate copy when already float32)
        embeddings = np.ascontiguousarray(embeddings, dtype="float32")

        # Add vectors to FAISS
        self.index.add(embeddings)

        # Store metadata in the same order as vectors
        self.metadata.extend(
            [asdict(chunk) for chunk in chunks]
        )

    def search(
        self,
        query_embedding: np.ndarray,
        top_k: int = 5
    ) -> List[Tuple[dict, float]]:
        """
        Search for the most similar document chunks.

        Args:
            query_embedding: Embedding of the user's question.
            top_k: Number of results to return.

        Returns:
            List of:
                (chunk_metadata, similarity_score)
        """

        # Nothing to search
        if self.index.ntotal == 0:
            return []

        # Make sure query is a contiguous 2D float32 array
        query_embedding = np.ascontiguousarray(
            query_embedding,
            dtype="float32"
        ).reshape(1, -1)

        # Check query dimension
        if query_embedding.shape[1] != self.dimension:
            raise ValueError(
                f"Query embedding dimension mismatch: "
                f"expected {self.dimension}, "
                f"got {query_embedding.shape[1]}"
            )

        # Search FAISS
        k = min(top_k, self.index.ntotal)

        scores, indices = self.index.search(
            query_embedding,
            k
        )

        results = []

        for score, idx in zip(
            scores[0],
            indices[0]
        ):
            # FAISS can return -1 if no result exists
            if idx == -1:
                continue

            metadata = self.metadata[idx]

            results.append(
                (
                    metadata,
                    float(score)
                )
            )

        return results

    def save(self, path: str) -> None:
        """
        Save the FAISS index and metadata to disk.

        Example:

            data/vector_store/
                index.faiss
                metadata.pkl
        """

        os.makedirs(
            path,
            exist_ok=True
        )

        # Write to temp files first, then atomically replace so crashes
        # during re-indexing never leave a corrupted/partial vector store.
        index_path = os.path.join(path, "index.faiss")
        index_tmp = f"{index_path}.tmp"
        faiss.write_index(self.index, index_tmp)
        os.replace(index_tmp, index_path)

        metadata_path = os.path.join(path, "metadata.pkl")
        metadata_tmp = f"{metadata_path}.tmp"

        with open(metadata_tmp, "wb") as f:
            pickle.dump(
                {
                    "dimension": self.dimension,
                    "metadata": self.metadata
                },
                f,
                protocol=pickle.HIGHEST_PROTOCOL,
            )
        os.replace(metadata_tmp, metadata_path)

    @classmethod
    def load(
        cls,
        path: str
    ) -> "VectorStore":
        """
        Load a previously saved vector store.

        Args:
            path: Folder containing index.faiss and metadata.pkl.

        Returns:
            Loaded VectorStore instance.
        """

        metadata_path = os.path.join(
            path,
            "metadata.pkl"
        )

        index_path = os.path.join(
            path,
            "index.faiss"
        )

        # Check required files
        if not os.path.exists(metadata_path):
            raise FileNotFoundError(
                f"Metadata file not found: {metadata_path}"
            )

        if not os.path.exists(index_path):
            raise FileNotFoundError(
                f"FAISS index not found: {index_path}"
            )

        # Load metadata and verify structure
        with open(metadata_path, "rb") as f:
            data = pickle.load(f)

        if not isinstance(data, dict) or "dimension" not in data or "metadata" not in data:
            raise ValueError("Invalid metadata store structure.")

        if not isinstance(data["dimension"], int) or data["dimension"] <= 0:
            raise ValueError("Invalid embedding dimension in metadata store.")

        if not isinstance(data["metadata"], list):
            raise ValueError("Invalid metadata entries list in vector store.")

        # Create store
        store = cls(dimension=data["dimension"])

        # Load FAISS index
        store.index = faiss.read_index(
            index_path
        )

        # Load metadata
        store.metadata = data["metadata"]

        # Safety check
        if store.index.ntotal != len(store.metadata):
            raise ValueError(
                "FAISS index and metadata size mismatch: "
                f"{store.index.ntotal} vectors but "
                f"{len(store.metadata)} metadata entries"
            )

        return store

    def __len__(self) -> int:
        """Return number of stored vectors."""
        return self.index.ntotal


if __name__ == "__main__":
    print("VectorStore module loaded successfully.")