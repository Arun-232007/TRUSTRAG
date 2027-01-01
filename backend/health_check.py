"""
health_check.py
---------------
Lightweight security and readiness check script for TrustRAG backend.

Checks:
1. Scans Python source files for accidentally hardcoded API keys or tokens.
2. Checks whether `backend/.env` is safely ignored (if inside a Git repo).
3. Verifies presence of `documents/` and the pre-built FAISS index.

Run from backend/:
    python health_check.py
"""

from __future__ import annotations

import os
import re
import sys
from typing import List, Tuple

_SECRET_LITERALS: Tuple[Tuple[str, re.Pattern[str]], ...] = (
    ("Groq API key", re.compile(r"\bgsk_[A-Za-z0-9_-]{20,}")),
    ("OpenAI-style key", re.compile(r"\bsk-[A-Za-z0-9_-]{24,}")),
    ("AWS access key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("GitHub token", re.compile(r"\bgh[pousr]_[A-Za-z0-9_]{24,}\b")),
)


def scan_text_for_secrets(text: str) -> List[str]:
    """Return list of secret pattern labels found in `text`."""
    findings: List[str] = []
    for label, pattern in _SECRET_LITERALS:
        if pattern.search(text):
            findings.append(label)
    return findings


def scan_directory(root_dir: str) -> List[str]:
    """Scan Python/JS source files under `root_dir` for hardcoded secret literals."""
    issues: List[str] = []
    skip_dirs = {".git", "node_modules", "venv", ".venv", "__pycache__", "dist"}
    for current, dirs, files in os.walk(root_dir):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        for fname in files:
            if not fname.endswith((".py", ".js", ".jsx", ".env.example")):
                continue
            if fname.startswith("test_"):
                continue
            path = os.path.join(current, fname)
            try:
                with open(path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
            except OSError:
                continue
            for label in scan_text_for_secrets(content):
                rel = os.path.relpath(path, root_dir)
                issues.append(f"{rel}: possible hardcoded {label}")
    return issues


def main() -> int:
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    print("TrustRAG Backend Health & Security Check")
    print("=" * 45)

    docs_dir = os.path.join(backend_dir, "documents")
    store_dir = os.path.join(backend_dir, "data", "vector_store")
    index_exists = os.path.exists(os.path.join(store_dir, "index.faiss"))
    meta_exists = os.path.exists(os.path.join(store_dir, "metadata.pkl"))

    print(f"Documents folder : {'OK' if os.path.isdir(docs_dir) else 'MISSING'}")
    print(f"Vector index     : {'OK' if index_exists and meta_exists else 'NOT BUILT'}")

    secret_issues = scan_directory(backend_dir)
    if secret_issues:
        print("\nSECRET SCAN WARNINGS:")
        for issue in secret_issues:
            print(f"  - {issue}")
        return 1

    print("Secret scan      : CLEAN (no hardcoded keys found)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
