"""
build_index.py
--------------
Builds the FAISS vector database for the RAG system.

Pipeline:

PDF documents
    ↓
DocumentProcessor
    ↓
Page-level text
    ↓
Chunking
    ↓
Text chunks
    ↓
EmbeddingModel
    ↓
Embeddings
    ↓
VectorStore
    ↓
data/vector_store/
    ├── index.faiss
    └── metadata.pkl
"""

import os

from dotenv import load_dotenv

from document_processor import DocumentProcessor
from chunking import chunk_documents
from embeddings import EmbeddingModel
from vector_store import VectorStore

load_dotenv()

DOCUMENTS_DIR = os.getenv("DOCUMENTS_DIR", "documents")
VECTOR_STORE_DIR = os.getenv("VECTOR_STORE_PATH", "data/vector_store")
CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", "500"))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP", "80"))


def build_index():
    print("=" * 60)
    print("BUILDING RAG VECTOR DATABASE")
    print("=" * 60)

    # ---------------------------------------------------------
    # STEP 1: Load documents
    # ---------------------------------------------------------

    print("\n[1/5] Loading documents...")

    processor = DocumentProcessor(DOCUMENTS_DIR)

    document_files = processor.list_documents()

    if not document_files:
        raise FileNotFoundError(
            f"No PDF documents found in '{DOCUMENTS_DIR}'."
        )

    print(f"Found {len(document_files)} PDF documents:")

    for filename in document_files:
        print(f"  - {filename}")

    # ---------------------------------------------------------
    # STEP 2: Extract text from PDFs
    # ---------------------------------------------------------

    print("\n[2/5] Extracting text from PDFs...")

    pages = processor.process_all()

    if not pages:
        raise ValueError(
            "No text could be extracted from the PDF documents."
        )

    print(f"Extracted {len(pages)} pages.")

    # ---------------------------------------------------------
    # STEP 3: Create chunks
    # ---------------------------------------------------------

    print("\n[3/5] Creating text chunks...")

    chunks = chunk_documents(
        pages,
        chunk_size=CHUNK_SIZE,
        overlap=CHUNK_OVERLAP
    )

    if not chunks:
        raise ValueError(
            "No chunks were created from the extracted documents."
        )

    print(f"Created {len(chunks)} chunks.")

    # ---------------------------------------------------------
    # STEP 4: Create embeddings
    # ---------------------------------------------------------

    print("\n[4/5] Creating embeddings...")

    embedding_model = EmbeddingModel()

    print(f"Embedding model: {embedding_model.model_name}")
    print(f"Embedding dimension: {embedding_model.dimension}")

    texts = [chunk.text for chunk in chunks]

    embeddings = embedding_model.encode(
        texts,
        batch_size=32
    )

    print(f"Embedding shape: {embeddings.shape}")

    # ---------------------------------------------------------
    # STEP 5: Build and save FAISS vector store
    # ---------------------------------------------------------

    print("\n[5/5] Building FAISS vector store...")

    vector_store = VectorStore(
        dimension=embedding_model.dimension
    )

    vector_store.add(
        embeddings,
        chunks
    )

    print(
        f"Added {len(vector_store)} vectors to FAISS."
    )

    # Create output directory and save index.
    os.makedirs(
        VECTOR_STORE_DIR,
        exist_ok=True
    )

    vector_store.save(
        VECTOR_STORE_DIR
    )

    print("\n" + "=" * 60)
    print("VECTOR DATABASE CREATED SUCCESSFULLY")
    print("=" * 60)

    print(f"\nLocation:")
    print(f"  {VECTOR_STORE_DIR}")

    print("\nCreated files:")

    print(
        f"  - {os.path.join(VECTOR_STORE_DIR, 'index.faiss')}"
    )

    print(
        f"  - {os.path.join(VECTOR_STORE_DIR, 'metadata.pkl')}"
    )

    print(f"\nTotal documents : {len(document_files)}")
    print(f"Total pages     : {len(pages)}")
    print(f"Total chunks    : {len(chunks)}")
    print(f"Vector dimension: {embedding_model.dimension}")

    print("\nYour RAG vector database is ready!")


if __name__ == "__main__":
    build_index()