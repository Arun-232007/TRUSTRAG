"""
document_processor.py
----------------------
Loads raw documents (PDFs) from a folder and extracts clean, page-tagged
text. This is the first stage of the RAG pipeline: everything downstream
(chunking, embeddings, retrieval) depends on the quality of this extraction,
and every chunk keeps a pointer back to (source file, page number) so the
system can always cite exactly where an answer came from.
"""

import os
import re
from dataclasses import dataclass
from typing import List

from pypdf import PdfReader

DEFAULT_MAX_PDF_PAGES = int(os.getenv("MAX_PDF_PAGES", "200"))


@dataclass
class PageContent:
    """One page of extracted text, tagged with where it came from."""
    source: str        # file name, e.g. "attendance.pdf"
    page: int           # 1-indexed page number
    text: str


_ZERO_WIDTH_RE = re.compile(r"[\u200b\u200c\u200d\ufeff]")
_HORIZONTAL_WS_RE = re.compile(r"[ \t\u00a0]+")
_MULTI_NEWLINE_RE = re.compile(r"(?:\n[ \t]*){3,}")


def _clean_text(text: str) -> str:
    """Normalize whitespace, Unicode noise, and line breaks from PDF extraction."""
    if not text:
        return ""
    text = text.replace("\x00", " ").replace("\r\n", "\n").replace("\r", "\n")
    text = _ZERO_WIDTH_RE.sub("", text)
    text = _HORIZONTAL_WS_RE.sub(" ", text)
    text = _MULTI_NEWLINE_RE.sub("\n\n", text)
    return text.strip()


class DocumentProcessor:
    """Reads every supported file in a folder and returns extracted pages."""

    SUPPORTED_EXTENSIONS = {".pdf"}

    def __init__(self, documents_dir: str = "documents", max_pages: int = DEFAULT_MAX_PDF_PAGES):
        self.documents_dir = documents_dir
        self.max_pages = max(1, max_pages)

    def list_documents(self) -> List[str]:
        if not os.path.isdir(self.documents_dir):
            raise FileNotFoundError(
                f"Documents folder not found: {self.documents_dir}"
            )
        files = [
            f
            for f in os.listdir(self.documents_dir)
            if os.path.splitext(f)[1].lower() in self.SUPPORTED_EXTENSIONS
        ]
        return sorted(files)

    def extract_pdf(self, file_path: str) -> List[PageContent]:
        pages: List[PageContent] = []
        filename = os.path.basename(file_path)
        reader = PdfReader(file_path)
        if getattr(reader, "is_encrypted", False):
            raise ValueError(f"Encrypted PDF cannot be indexed: {filename}")

        total_pages = min(len(reader.pages), self.max_pages)
        for i in range(total_pages):
            raw = reader.pages[i].extract_text() or ""
            cleaned = _clean_text(raw)
            if cleaned:
                pages.append(PageContent(source=filename, page=i + 1, text=cleaned))
        return pages

    def process_all(self) -> List[PageContent]:
        """Extract text from every valid document inside self.documents_dir."""
        all_pages: List[PageContent] = []
        docs_root = os.path.realpath(self.documents_dir)
        for fname in self.list_documents():
            path = os.path.realpath(os.path.join(docs_root, fname))
            if os.path.commonpath([docs_root, path]) != docs_root:
                continue
            ext = os.path.splitext(fname)[1].lower()
            if ext == ".pdf":
                try:
                    all_pages.extend(self.extract_pdf(path))
                except Exception as exc:
                    print(f"Skipping unreadable PDF '{fname}': {type(exc).__name__}")
        return all_pages


if __name__ == "__main__":
    dp = DocumentProcessor("documents")
    pages = dp.process_all()
    print(f"Extracted {len(pages)} pages from {len(dp.list_documents())} documents")
    for p in pages[:3]:
        print(f"\n--- {p.source} (page {p.page}) ---\n{p.text[:200]}...")
