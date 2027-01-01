"""
main.py
-------
FastAPI server that exposes the RAG pipeline (rag.py) over HTTP so
frontend/src/components/{Upload,Chat,Answer,SourceCard}.jsx can call it.

Run from inside backend/ (or member1-rag/ during dev):
    uvicorn main:app --reload --port 8000

Endpoints:
    GET  /health              -> liveness & non-secret runtime diagnostics
    GET  /documents           -> list indexed documents
    GET  /quick-replies       -> curated fast-reply & security quick questions
    POST /cache/clear         -> flush cached RAG query responses
    POST /upload              -> upload one or more validated PDFs, rebuild index
    POST /query               -> ask a question, get a cited/fast/guarded answer
    POST /rebuild             -> force a full re-index and clear query cache
"""

import os
import time
import uuid
from typing import List, Optional

from dotenv import load_dotenv, find_dotenv
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Load .env from this folder or any parent folder (works whether main.py
# lives in backend/ with a root-level .env, or standalone with its own).
load_dotenv(find_dotenv())

from audit_log import SecurityAuditLog
from config import load_settings
from document_processor import DocumentProcessor
from fast_replies import get_quick_replies, list_fast_reply_categories
from rag import RAGPipeline
from rate_limit import SlidingWindowRateLimiter
from security import (
    MAX_UPLOAD_SIZE_BYTES,
    is_valid_pdf_header,
    sanitize_filename,
)

settings = load_settings()
DOCUMENTS_DIR = settings.documents_dir
VECTOR_STORE_PATH = settings.vector_store_path
CORS_ORIGINS = settings.cors_origins
QUERY_RATE_LIMIT = settings.rate_limit_query_per_min
ADMIN_RATE_LIMIT = settings.rate_limit_admin_per_min

app = FastAPI(title="TrustRAG API", version="1.2.0")

# Allow configured local/production frontend origins (never allow credentials with '*').
allow_all = CORS_ORIGINS == ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=not allow_all,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach HTTP security headers, request ID, and server timing to every response."""
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000.0
    response.headers.setdefault("X-Request-ID", uuid.uuid4().hex[:16])
    response.headers.setdefault("X-Process-Time-Ms", f"{elapsed_ms:.2f}")
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
    response.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'none'; frame-ancestors 'none'",
    )
    response.headers.setdefault(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
    )
    response.headers.setdefault("Cache-Control", "no-store")
    return response


query_limiter = SlidingWindowRateLimiter(max_requests=QUERY_RATE_LIMIT, window_seconds=60.0)
admin_limiter = SlidingWindowRateLimiter(max_requests=ADMIN_RATE_LIMIT, window_seconds=60.0)


def _enforce_rate_limit(request: Request, limiter: SlidingWindowRateLimiter) -> None:
    client_ip = request.client.host if request.client else "unknown"
    allowed, retry_after = limiter.allow(client_ip)
    if not allowed:
        audit = getattr(pipeline, "audit_log", None)
        if audit is not None:
            audit.record(
                event_type="rate_limit",
                outcome="blocked",
                detail=f"Rate limit hit on {request.url.path}",
                category="rate_limit",
            )
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded. Please wait before trying again.",
            headers={"Retry-After": str(retry_after)},
        )


pipeline = RAGPipeline(documents_dir=DOCUMENTS_DIR, vector_store_path=VECTOR_STORE_PATH)
if not hasattr(pipeline, "audit_log"):
    pipeline.audit_log = SecurityAuditLog()


# --------------------------------------------------------------------------- schemas
class QueryRequest(BaseModel):
    question: str
    top_k: int | None = None


class SourceOut(BaseModel):
    source: str
    page: int
    score: float
    text: str


class QueryResponse(BaseModel):
    answer: str
    sources: List[SourceOut]
    grounded: bool
    response_type: str = "rag"
    cached: bool = False
    latency_ms: float = 0.0
    security_flag: Optional[str] = None


# --------------------------------------------------------------------------- routes
@app.get("/health")
def health():
    llm_info = pipeline.llm.info() if hasattr(pipeline.llm, "info") else {}
    return {
        "status": "ok",
        "index_loaded": pipeline.retriever is not None,
        "cache_entries": len(pipeline.cache),
        "llm_backend": llm_info.get("backend"),
    }


@app.get("/documents")
def list_documents():
    dp = DocumentProcessor(DOCUMENTS_DIR)
    return {"documents": dp.list_documents()}


@app.get("/quick-replies")
def quick_replies(category: Optional[str] = None):
    """Returns curated instant fast-reply & security-relevant prompts."""
    allowed = {"security", "help", "greeting"}
    if category is not None and category not in allowed:
        raise HTTPException(400, "Invalid category. Use security, help, or greeting.")
    return {
        "quick_replies": get_quick_replies(category=category),
        "categories": list_fast_reply_categories(),
    }


@app.get("/stats")
def stats():
    """Return non-secret runtime statistics about documents, index, and fast replies."""
    doc_count = 0
    if os.path.isdir(DOCUMENTS_DIR):
        try:
            doc_count = len(DocumentProcessor(DOCUMENTS_DIR).list_documents())
        except OSError:
            doc_count = 0

    categories = list_fast_reply_categories()
    llm_info = pipeline.llm.info() if hasattr(pipeline.llm, "info") else {}
    cache_metrics = pipeline.cache_stats() if hasattr(pipeline, "cache_stats") else {"entries": len(pipeline.cache)}
    return {
        "documents": doc_count,
        "index_loaded": pipeline.retriever is not None,
        "indexed_chunks": len(pipeline.retriever.vector_store) if pipeline.retriever else 0,
        "cache_entries": cache_metrics.get("entries", 0),
        "cache": cache_metrics,
        "rate_limiter": query_limiter.stats(),
        "security": pipeline.audit_log.summary() if hasattr(pipeline, "audit_log") else {},
        "fast_replies": sum(categories.values()),
        "fast_reply_categories": categories,
        "llm_backend": llm_info.get("backend"),
    }


@app.get("/security/audit")
def security_audit(request: Request, limit: int = 25):
    """Return sanitized recent security & query audit events (no raw queries/secrets)."""
    _enforce_rate_limit(request, query_limiter)
    safe_limit = max(1, min(limit, 100))
    return {
        "summary": pipeline.audit_log.summary(),
        "events": pipeline.audit_log.recent(limit=safe_limit),
    }


@app.post("/cache/clear")
def clear_cache(request: Request):
    """Flush cached RAG responses without rebuilding the FAISS index."""
    _enforce_rate_limit(request, admin_limiter)
    cleared = len(pipeline.cache)
    pipeline.cache.clear()
    pipeline.audit_log.record(
        event_type="cache_clear",
        outcome="allowed",
        detail=f"Cleared {cleared} cached response(s)",
    )
    return {"status": "cache cleared", "cleared": cleared}


@app.post("/upload")
async def upload_documents(request: Request, files: List[UploadFile] = File(...)):
    """Used by Upload.jsx. Validates & saves PDFs, then rebuilds the vector index."""
    _enforce_rate_limit(request, admin_limiter)
    os.makedirs(DOCUMENTS_DIR, exist_ok=True)
    docs_root = os.path.realpath(DOCUMENTS_DIR)
    saved = []

    for f in files:
        try:
            safe_name = sanitize_filename(f.filename or "")
        except ValueError as exc:
            raise HTTPException(400, str(exc))

        dest = os.path.realpath(os.path.join(docs_root, safe_name))
        if os.path.commonpath([docs_root, dest]) != docs_root:
            raise HTTPException(400, "Invalid upload path.")

        total_bytes = 0
        header_checked = False

        try:
            with open(dest, "wb") as out:
                while True:
                    chunk = await f.read(128 * 1024)
                    if not chunk:
                        break
                    if not header_checked:
                        if not is_valid_pdf_header(chunk[:5]):
                            raise HTTPException(
                                400,
                                f"Invalid PDF content in file: {safe_name}",
                            )
                        header_checked = True
                    total_bytes += len(chunk)
                    if total_bytes > MAX_UPLOAD_SIZE_BYTES:
                        raise HTTPException(
                            413,
                            f"File '{safe_name}' exceeds the 20 MB upload limit.",
                        )
                    out.write(chunk)

            if total_bytes == 0:
                raise HTTPException(400, f"Uploaded file is empty: {safe_name}")
        except HTTPException:
            if os.path.exists(dest):
                os.remove(dest)
            raise
        except OSError:
            if os.path.exists(dest):
                os.remove(dest)
            raise HTTPException(500, f"Could not save uploaded file: {safe_name}")

        saved.append(safe_name)

    try:
        pipeline.build_index()
    except Exception:
        pipeline.audit_log.record(
            event_type="upload",
            outcome="error",
            detail="Index rebuild failed after upload",
        )
        raise HTTPException(500, "Uploaded files were saved, but index rebuild failed.")

    pipeline.audit_log.record(
        event_type="upload",
        outcome="allowed",
        detail=f"Uploaded and indexed {len(saved)} PDF(s)",
    )
    return {"uploaded": saved, "status": "index rebuilt"}


@app.post("/rebuild")
def rebuild_index(request: Request):
    _enforce_rate_limit(request, admin_limiter)
    try:
        pipeline.build_index()
    except FileNotFoundError:
        raise HTTPException(404, "Documents directory not found.")
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    except Exception:
        pipeline.audit_log.record(
            event_type="rebuild",
            outcome="error",
            detail="Manual index rebuild failed",
        )
        raise HTTPException(500, "Index rebuild failed.")
    pipeline.audit_log.record(
        event_type="rebuild",
        outcome="allowed",
        detail="Manual FAISS index rebuild completed",
    )
    return {"status": "index rebuilt"}


@app.post("/query", response_model=QueryResponse)
def query(req: Request, request: QueryRequest):
    """Used by Chat.jsx. Returns a cited, fast, cached, or security-guarded answer."""
    _enforce_rate_limit(req, query_limiter)
    if not request.question.strip():
        raise HTTPException(400, "question must not be empty")

    if request.top_k is not None and not 1 <= request.top_k <= 20:
        raise HTTPException(400, "top_k must be between 1 and 20")

    try:
        result = pipeline.query(request.question, top_k=request.top_k)
    except Exception:
        raise HTTPException(500, "Unable to process query right now. Please try again.")

    return QueryResponse(
        answer=result.answer,
        sources=[
            SourceOut(source=s.source, page=s.page, score=s.score, text=s.text)
            for s in result.sources
        ],
        grounded=result.grounded,
        response_type=result.response_type,
        cached=result.cached,
        latency_ms=result.latency_ms,
        security_flag=result.security_flag,
    )


@app.on_event("startup")
def startup():
    # Load an existing index if present; otherwise leave it lazy until
    # /rebuild or /upload is called, so first boot doesn't fail if
    # documents/ is empty.
    try:
        pipeline.ensure_ready()
    except FileNotFoundError:
        print("No documents/index found yet -- waiting for /upload or /rebuild.")
