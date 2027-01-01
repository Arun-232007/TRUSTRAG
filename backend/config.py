"""
config.py
---------
Centralized, validated environment configuration for TrustRAG.

Using safe typed parsers prevents invalid `.env` values from causing confusing
tracebacks at import time and keeps all security/performance defaults in one
place.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import List


def parse_int(name: str, default: int, minimum: int = 0, maximum: int = 100_000) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw.strip())
    except ValueError:
        return default
    return max(minimum, min(value, maximum))


def parse_float(
    name: str,
    default: float,
    minimum: float = 0.0,
    maximum: float = 3600.0,
) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = float(raw.strip())
    except ValueError:
        return default
    return max(minimum, min(value, maximum))


def parse_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def parse_origins(name: str, default: str) -> List[str]:
    raw = os.getenv(name, default)
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
    return origins or [item.strip().rstrip("/") for item in default.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    documents_dir: str
    vector_store_path: str
    top_k: int
    score_threshold: float
    max_chunks_per_source: int
    chunk_size: int
    chunk_overlap: int
    cache_max_size: int
    cache_ttl_seconds: float
    rate_limit_query_per_min: int
    rate_limit_admin_per_min: int
    max_pdf_pages: int
    cors_origins: List[str]
    use_ollama: bool


def load_settings() -> Settings:
    return Settings(
        documents_dir=os.getenv("DOCUMENTS_DIR", "documents").strip() or "documents",
        vector_store_path=os.getenv("VECTOR_STORE_PATH", "data/vector_store").strip() or "data/vector_store",
        top_k=parse_int("TOP_K", 5, minimum=1, maximum=20),
        score_threshold=parse_float("SCORE_THRESHOLD", 0.30, minimum=0.0, maximum=1.0),
        max_chunks_per_source=parse_int("MAX_CHUNKS_PER_SOURCE", 3, minimum=1, maximum=20),
        chunk_size=parse_int("CHUNK_SIZE", 500, minimum=50, maximum=4000),
        chunk_overlap=parse_int("CHUNK_OVERLAP", 80, minimum=0, maximum=1000),
        cache_max_size=parse_int("CACHE_MAX_SIZE", 128, minimum=1, maximum=5000),
        cache_ttl_seconds=parse_float("CACHE_TTL_SECONDS", 300.0, minimum=5.0, maximum=86400.0),
        rate_limit_query_per_min=parse_int("RATE_LIMIT_QUERY_PER_MIN", 60, minimum=1, maximum=1000),
        rate_limit_admin_per_min=parse_int("RATE_LIMIT_ADMIN_PER_MIN", 15, minimum=1, maximum=500),
        max_pdf_pages=parse_int("MAX_PDF_PAGES", 200, minimum=1, maximum=5000),
        cors_origins=parse_origins(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
        ),
        use_ollama=parse_bool("USE_OLLAMA", False),
    )
