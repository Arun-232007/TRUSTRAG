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
from dataclasses import dataclass, field
from typing import List

from pypdf import PdfReader


@dataclass
class PageContent:
    """One page of extracted text, tagged with where it came from."""
    source: str        # file name, e.g. "attendance.pdf"
    page: int           # 1-indexed page number
    text: str


def _clean_text(text: str) -> str:
    """Normalize whitespace/line breaks that PDF extraction tends to mangle."""
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


class DocumentProcessor:
    """Reads every supported file in a folder and returns extracted pages."""

    SUPPORTED_EXTENSIONS = {".pdf"}

    def __init__(self, documents_dir: str = "documents"):
        self.documents_dir = documents_dir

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
        reader = PdfReader(file_path)
        filename = os.path.basename(file_path)
        for i, page in enumerate(reader.pages, start=1):
            raw = page.extract_text() or ""
            cleaned = _clean_text(raw)
            if cleaned:
                pages.append(PageContent(source=filename, page=i, text=cleaned))
        return pages

    def process_all(self) -> List[PageContent]:
        """Extract text from every document in self.documents_dir."""
        all_pages: List[PageContent] = []
        for fname in self.list_documents():
            path = os.path.join(self.documents_dir, fname)
            ext = os.path.splitext(fname)[1].lower()
            if ext == ".pdf":
                all_pages.extend(self.extract_pdf(path))
        return all_pages


if __name__ == "__main__":
    dp = DocumentProcessor("documents")
    pages = dp.process_all()
    print(f"Extracted {len(pages)} pages from {len(dp.list_documents())} documents")
    for p in pages[:3]:
        print(f"\n--- {p.source} (page {p.page}) ---\n{p.text[:200]}...")
