"""
main.py
-------
FastAPI server that exposes the RAG pipeline (rag.py) over HTTP so
frontend/src/components/{Upload,Chat,Answer,SourceCard}.jsx can call it.

Run from inside backend/ (or member1-rag/ during dev):
    uvicorn main:app --reload --port 8000

Endpoints:
    GET  /health              -> liveness check
    GET  /documents            -> list indexed documents
    POST /upload               -> upload one or more PDFs, then rebuilds the index
    POST /query                -> ask a question, get a cited answer
    POST /rebuild               -> force a full re-index of documents/
"""

import os
import shutil
from typing import List

from dotenv import load_dotenv, find_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Load .env from this folder or any parent folder (works whether main.py
# lives in backend/ with a root-level .env, or standalone with its own).
load_dotenv(find_dotenv())

from document_processor import DocumentProcessor
from rag import RAGPipeline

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


# --------------------------------------------------------------------------- routes
@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/documents")
def list_documents():
    dp = DocumentProcessor(DOCUMENTS_DIR)
    return {"documents": dp.list_documents()}


@app.post("/upload")
async def upload_documents(files: List[UploadFile] = File(...)):
    """Used by Upload.jsx. Saves PDFs then rebuilds the vector index."""
    os.makedirs(DOCUMENTS_DIR, exist_ok=True)
    saved = []
    for f in files:
        if not f.filename.lower().endswith(".pdf"):
            raise HTTPException(400, f"Unsupported file type: {f.filename}")
        dest = os.path.join(DOCUMENTS_DIR, f.filename)
        with open(dest, "wb") as out:
            shutil.copyfileobj(f.file, out)
        saved.append(f.filename)

    pipeline.build_index()
    return {"uploaded": saved, "status": "index rebuilt"}


@app.post("/rebuild")
def rebuild_index():
    pipeline.build_index()
    return {"status": "index rebuilt"}


@app.post("/query", response_model=QueryResponse)
def query(request: QueryRequest):
    """Used by Chat.jsx. Returns an answer plus evidence for Answer.jsx / SourceCard.jsx."""
    if not request.question.strip():
        raise HTTPException(400, "question must not be empty")

    result = pipeline.query(request.question, top_k=request.top_k)
    return QueryResponse(
        answer=result.answer,
        sources=[
            SourceOut(source=s.source, page=s.page, score=s.score, text=s.text)
            for s in result.sources
        ],
        grounded=result.grounded,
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
