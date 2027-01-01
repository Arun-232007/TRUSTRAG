"""
chunking.py
-----------
Splits page-level text into smaller overlapping chunks suitable for
embedding + retrieval. Chunking is done on sentence boundaries where
possible (so we don't cut facts in half), with a word-count target and
overlap so context isn't lost at chunk edges. Every chunk retains full
provenance metadata (source file, page, chunk id) for citation.
"""

import re
from dataclasses import dataclass, field
from typing import List

from document_processor import PageContent


@dataclass
class Chunk:
    chunk_id: str
    text: str
    source: str
    page: int


_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


def split_into_sentences(text: str) -> List[str]:
    sentences = _SENTENCE_SPLIT_RE.split(text)
    return [s.strip() for s in sentences if s.strip()]


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 80) -> List[str]:
    """
    Greedily pack sentences into chunks of ~chunk_size words, carrying
    `overlap` words of context into the next chunk so retrieval doesn't
    lose meaning at a boundary. Sentences longer than `chunk_size` are
    split with word overlap instead of creating oversized chunks.
    """
    if chunk_size <= 0:
        raise ValueError("chunk_size must be greater than 0.")
    if not text or not text.strip():
        return []
    safe_overlap = max(0, min(overlap, chunk_size - 1))

    sentences = split_into_sentences(text)
    chunks: List[str] = []
    current_words: List[str] = []
    current_len = 0

    for sentence in sentences:
        sentence_words = sentence.split()
        s_len = len(sentence_words)
        if s_len == 0:
            continue

        # Handle unusually long sentences (e.g., extracted PDF tables/lists)
        if s_len > chunk_size:
            if current_words:
                chunks.append(" ".join(current_words))
                current_words = []
                current_len = 0
            step = chunk_size - safe_overlap
            for start in range(0, s_len, step):
                end = min(start + chunk_size, s_len)
                chunks.append(" ".join(sentence_words[start:end]))
                if end >= s_len:
                    break
            continue

        if current_len and current_len + s_len > chunk_size:
            chunks.append(" ".join(current_words))
            # carry the tail of the previous chunk forward as overlap
            if safe_overlap > 0:
                current_words = current_words[-safe_overlap:]
                current_len = len(current_words)
            else:
                current_words = []
                current_len = 0

        current_words.extend(sentence_words)
        current_len += s_len

    if current_words:
        chunks.append(" ".join(current_words))

    return chunks


def chunk_documents(
    pages: List[PageContent], chunk_size: int = 500, overlap: int = 80
) -> List[Chunk]:
    """Turn extracted pages into a flat list of citable, embeddable chunks."""
    all_chunks: List[Chunk] = []
    counter = 0
    for page in pages:
        pieces = chunk_text(page.text, chunk_size=chunk_size, overlap=overlap)
        for piece in pieces:
            counter += 1
            all_chunks.append(
                Chunk(
                    chunk_id=f"chunk_{counter:05d}",
                    text=piece,
                    source=page.source,
                    page=page.page,
                )
            )
    return all_chunks


if __name__ == "__main__":
    from document_processor import DocumentProcessor

    dp = DocumentProcessor("documents")
    pages = dp.process_all()
    chunks = chunk_documents(pages)
    print(f"Created {len(chunks)} chunks from {len(pages)} pages")
    if chunks:
        print(f"\nExample chunk:\n{chunks[0]}")
