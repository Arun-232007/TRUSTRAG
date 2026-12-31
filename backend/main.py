"""
main.py
-------
FastAPI server that exposes the RAG pipeline (rag.py) over HTTP so
frontend/src/components/{Upload,Chat,Answer,SourceCard}.jsx can call it.

Run from inside backend/ (or member1-rag/ during dev):
    uvicorn main:app --reload --port 8000

Endpoints:
    GET  /health              -> liveness check
    GET  /documents           -> list indexed documents
    GET  /quick-replies       -> curated fast-reply & security quick questions
    POST /upload              -> upload one or more validated PDFs, rebuild index
    POST /query               -> ask a question, get a cited/fast/guarded answer
    POST /rebuild             -> force a full re-index and clear query cache
"""

import os
from typing import List, Optional

from dotenv import load_dotenv, find_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Load .env from this folder or any parent folder (works whether main.py
# lives in backend/ with a root-level .env, or standalone with its own).
load_dotenv(find_dotenv())

from document_processor import DocumentProcessor
from fast_replies import get_quick_replies
from rag import RAGPipeline
from security import (
    MAX_UPLOAD_SIZE_BYTES,
    is_valid_pdf_header,
    sanitize_filename,
)

DOCUMENTS_DIR = os.getenv("DOCUMENTS_DIR", "documents")
VECTOR_STORE_PATH = os.getenv("VECTOR_STORE_PATH", "data/vector_store")

app = FastAPI(title="TrustRAG API", version="1.0.0")

# Allow the Vite dev server (default port 5173) and CRA (3000) to call this API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to your frontend's origin before deploying
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pipeline = RAGPipeline(documents_dir=DOCUMENTS_DIR, vector_store_path=VECTOR_STORE_PATH)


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
    return {"status": "ok"}


@app.get("/documents")
def list_documents():
    dp = DocumentProcessor(DOCUMENTS_DIR)
    return {"documents": dp.list_documents()}


@app.get("/quick-replies")
def quick_replies():
    """Returns curated instant fast-reply & security-relevant prompts."""
    return {"quick_replies": get_quick_replies()}


@app.post("/upload")
async def upload_documents(files: List[UploadFile] = File(...)):
    """Used by Upload.jsx. Validates & saves PDFs, then rebuilds the vector index."""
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
                    chunk = await f.read(64 * 1024)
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

    pipeline.build_index()
    return {"uploaded": saved, "status": "index rebuilt"}


@app.post("/rebuild")
def rebuild_index():
    pipeline.build_index()
    return {"status": "index rebuilt"}


@app.post("/query", response_model=QueryResponse)
def query(request: QueryRequest):
    """Used by Chat.jsx. Returns a cited, fast, cached, or security-guarded answer."""
    if not request.question.strip():
        raise HTTPException(400, "question must not be empty")

    if request.top_k is not None and not 1 <= request.top_k <= 20:
        raise HTTPException(400, "top_k must be between 1 and 20")

    result = pipeline.query(request.question, top_k=request.top_k)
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
