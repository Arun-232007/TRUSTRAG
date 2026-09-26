"""
rag.py
------
Main RAG pipeline.

Pipeline:

Documents
    ↓
Document Processing
    ↓
Chunking
    ↓
Embeddings
    ↓
FAISS Vector Store
    ↓
User Question
    ↓
Retriever
    ↓
Relevant Context
    ↓
Groq LLM
    ↓
Grounded Answer + Sources

Anti-hallucination features:
1. The LLM is instructed to use only retrieved context.
2. Every factual claim should contain an [n] citation.
3. If nothing relevant is retrieved, the LLM is not called.
4. Every retrieved source keeps filename, page and similarity score.
"""

import os
from dataclasses import dataclass
from typing import List

from dotenv import load_dotenv

from document_processor import DocumentProcessor
from chunking import chunk_documents
from embeddings import EmbeddingModel
from vector_store import VectorStore
from retriever import Retriever, RetrievedChunk
from llm import LLM


# Load .env variables
load_dotenv()


# ------------------------------------------------------------
# Configuration
# ------------------------------------------------------------

VECTOR_STORE_PATH = os.getenv(
    "VECTOR_STORE_PATH",
    "data/vector_store"
)


# ------------------------------------------------------------
# System prompt
# ------------------------------------------------------------

SYSTEM_PROMPT = """
You are TrustRAG, an assistant that answers questions strictly
using the provided context from an organization's official documents.

You must follow these rules:

1. Use ONLY information found in the provided CONTEXT.
   Do not use outside knowledge.

2. Every factual claim must have an inline citation such as [1], [2],
   referring to the numbered context source.

3. If the context does not contain enough information to answer the
   question, say exactly:

   "I don't have enough information in the provided documents to answer this."

   Do not guess or invent information.

4. Answer the question directly first.

5. Keep the answer concise and easy to understand.

6. If different sources contain conflicting information, clearly mention
   the conflict instead of silently choosing one.

7. Do not create citations that do not exist in the provided context.
"""


# ------------------------------------------------------------
# RAG Answer
# ------------------------------------------------------------

@dataclass
class RAGAnswer:
    """
    Final answer returned by the RAG pipeline.
    """

    answer: str
    sources: List[RetrievedChunk]
    grounded: bool


# ------------------------------------------------------------
# RAG Pipeline
# ------------------------------------------------------------

class RAGPipeline:
    """
    Complete Retrieval-Augmented Generation pipeline.
    """

    def __init__(
        self,
        documents_dir: str = "documents",
        vector_store_path: str = VECTOR_STORE_PATH,
    ):
        self.documents_dir = documents_dir
        self.vector_store_path = vector_store_path

        print("Loading embedding model...")
        self.embedding_model = EmbeddingModel()

        print("Loading Groq LLM...")
        self.llm = LLM()

        self.retriever = None

    # ============================================================
    # BUILD INDEX
    # ============================================================

    def build_index(
        self,
        chunk_size: int = None,
        overlap: int = None
    ) -> None:
        """
        Process documents and rebuild the FAISS vector store.
        """

        chunk_size = (
            chunk_size
            if chunk_size is not None
            else int(os.getenv("CHUNK_SIZE", "500"))
        )

        overlap = (
            overlap
            if overlap is not None
            else int(os.getenv("CHUNK_OVERLAP", "80"))
        )

        print("\n" + "=" * 60)
        print("BUILDING RAG INDEX")
        print("=" * 60)

        # --------------------------------------------------------
        # 1. Load documents
        # --------------------------------------------------------

        print(
            f"\n[1/4] Loading documents from "
            f"'{self.documents_dir}'..."
        )

        processor = DocumentProcessor(
            self.documents_dir
        )

        pages = processor.process_all()

        if not pages:
            raise ValueError(
                "No text could be extracted from the documents."
            )

        print(
            f"      -> {len(pages)} pages extracted"
        )

        # --------------------------------------------------------
        # 2. Chunk documents
        # --------------------------------------------------------

        print("\n[2/4] Chunking text...")

        chunks = chunk_documents(
            pages,
            chunk_size=chunk_size,
            overlap=overlap
        )

        if not chunks:
            raise ValueError(
                "No chunks were created."
            )

        print(
            f"      -> {len(chunks)} chunks created"
        )

        # --------------------------------------------------------
        # 3. Generate embeddings
        # --------------------------------------------------------

        print(
            "\n[3/4] Generating embeddings..."
        )

        texts = [
            chunk.text
            for chunk in chunks
        ]

        embeddings = self.embedding_model.encode(
            texts
        )

        print(
            f"      -> Embedding shape: "
            f"{embeddings.shape}"
        )

        # --------------------------------------------------------
        # 4. Build FAISS vector store
        # --------------------------------------------------------

        print(
            "\n[4/4] Building and saving vector store..."
        )

        store = VectorStore(
            dimension=self.embedding_model.dimension
        )

        store.add(
            embeddings,
            chunks
        )

        store.save(
            self.vector_store_path
        )

        # Create retriever immediately
        self.retriever = Retriever(
            embedding_model=self.embedding_model,
            vector_store=store
        )

        print(
            f"\nDone."
        )

        print(
            f"Index saved to: "
            f"{self.vector_store_path}"
        )

        print(
            f"Total vectors: "
            f"{len(store)}"
        )

    # ============================================================
    # LOAD INDEX
    # ============================================================

    def load_index(self) -> None:
        """
        Load an already-created FAISS vector store.
        """

        print(
            f"Loading vector store from "
            f"'{self.vector_store_path}'..."
        )

        store = VectorStore.load(
            self.vector_store_path
        )

        self.retriever = Retriever(
            embedding_model=self.embedding_model,
            vector_store=store
        )

        print(
            f"Loaded {len(store)} vectors."
        )

    # ============================================================
    # ENSURE READY
    # ============================================================

    def ensure_ready(self) -> None:
        """
        Make sure the retriever is ready.

        If a vector database already exists,
        load it.

        Otherwise, build it.
        """

        if self.retriever is not None:
            return

        index_path = os.path.join(
            self.vector_store_path,
            "index.faiss"
        )

        metadata_path = os.path.join(
            self.vector_store_path,
            "metadata.pkl"
        )

        if (
            os.path.exists(index_path)
            and os.path.exists(metadata_path)
        ):
            self.load_index()

        else:
            self.build_index()

    # ============================================================
    # BUILD CONTEXT
    # ============================================================

    def _build_context_block(
        self,
        chunks: List[RetrievedChunk]
    ) -> str:
        """
        Convert retrieved chunks into numbered context
        for the LLM.
        """

        parts = []

        for i, chunk in enumerate(
            chunks,
            start=1
        ):
            parts.append(
                f"[{i}] "
                f"(Source: {chunk.source}, "
                f"page {chunk.page})\n"
                f"{chunk.text}"
            )

        return "\n\n".join(parts)

    # ============================================================
    # QUERY
    # ============================================================

    def query(
        self,
        question: str,
        top_k: int = None
    ) -> RAGAnswer:
        """
        Ask a question and generate a grounded answer.
        """

        if not question or not question.strip():
            return RAGAnswer(
                answer="Please enter a question.",
                sources=[],
                grounded=False
            )

        # Make sure vector store is ready
        self.ensure_ready()

        # --------------------------------------------------------
        # Retrieve relevant chunks
        # --------------------------------------------------------

        retrieved = self.retriever.retrieve(
            question,
            top_k=top_k
        )

        # --------------------------------------------------------
        # Anti-hallucination check
        # --------------------------------------------------------

        if not retrieved:

            return RAGAnswer(
                answer=(
                    "I don't have enough information in the "
                    "provided documents to answer this question."
                ),
                sources=[],
                grounded=False
            )

        # --------------------------------------------------------
        # Build context
        # --------------------------------------------------------

        context_block = self._build_context_block(
            retrieved
        )

        # --------------------------------------------------------
        # Build user prompt
        # --------------------------------------------------------

        user_prompt = (
            "CONTEXT:\n"
            f"{context_block}\n\n"
            "QUESTION:\n"
            f"{question}\n\n"
            "Answer the question using ONLY the context above. "
            "Include inline [n] citations for factual claims."
        )

        # --------------------------------------------------------
        # Call Groq LLM
        # --------------------------------------------------------

        answer_text = self.llm.generate(
            SYSTEM_PROMPT,
            user_prompt
        )

        # --------------------------------------------------------
        # Return final answer
        # --------------------------------------------------------

        return RAGAnswer(
            answer=answer_text,
            sources=retrieved,
            grounded=True
        )


# ================================================================
# PRINT ANSWER
# ================================================================

def _print_answer(
    result: RAGAnswer
) -> None:

    print("\n" + "=" * 70)

    print("ANSWER:\n")

    print(result.answer)

    if result.sources:

        print(
            "\n" + "-" * 70
        )

        print(
            "SOURCES "
            "(verify against the originals):"
        )

        for i, source in enumerate(
            result.sources,
            start=1
        ):

            print(
                f"  [{i}] "
                f"{source.source} - "
                f"page {source.page} "
                f"(relevance: {source.score:.3f})"
            )

    print(
        "=" * 70
    )


# ================================================================
# MAIN
# ================================================================

if __name__ == "__main__":

    import sys

    pipeline = RAGPipeline()

    # ------------------------------------------------------------
    # Build mode
    # ------------------------------------------------------------

    if (
        len(sys.argv) > 1
        and sys.argv[1].lower() == "build"
    ):

        pipeline.build_index()

    # ------------------------------------------------------------
    # Interactive mode
    # ------------------------------------------------------------

    else:

        pipeline.ensure_ready()

        print(
            "\nTrustRAG is ready."
        )

        print(
            "Ask questions about your documents."
        )

        print(
            "Type 'quit' or 'exit' to stop.\n"
        )

        while True:

            question = input(
                "Q: "
            ).strip()

            if question.lower() in (
                "quit",
                "exit"
            ):
                print(
                    "\nExiting TrustRAG."
                )
                break

            if not question:
                continue

            try:

                result = pipeline.query(
                    question
                )

                _print_answer(
                    result
                )

            except Exception as error:

                print(
                    "\nERROR:"
                )

                print(
                    str(error)
                )