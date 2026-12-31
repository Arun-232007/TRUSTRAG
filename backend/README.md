# member1-rag

RAG (Retrieval-Augmented Generation) module for **TrustRAG** — the retrieval +
generation core that the rest of the app (backend/frontend) builds on.

Pipeline: `PDFs -> extract text -> chunk -> embed -> vector store -> retrieve -> Llama-3 -> cited answer`

## Why this design addresses the problem statement

- **Multiple knowledge sources**: any number of PDFs dropped into `documents/` are indexed together.
- **Reasoning over retrieved context**: the LLM only sees the top relevant chunks, not the whole corpus.
- **Minimizing hallucination**:
  - A similarity threshold (`SCORE_THRESHOLD`) drops irrelevant chunks before they ever reach the LLM.
  - If nothing relevant is found, the system explicitly says "I don't have enough information" instead of guessing.
  - The system prompt forces the model to answer *only* from context and cite every claim.
- **Verifiability**: every answer comes with source file name, page number, and a relevance score, so a user can open the original document and check it.

## Files

| File | Purpose |
|---|---|
| `document_processor.py` | Extracts text from PDFs, page by page |
| `chunking.py` | Splits page text into overlapping, citable chunks (splitting oversized sentences cleanly) |
| `embeddings.py` | Local sentence-transformer embeddings (no API key) |
| `vector_store.py` | FAISS index + metadata, with save/load |
| `retriever.py` | Embeds a query, searches the store, filters by relevance |
| `security.py` | Prompt-injection/secret/XSS/SQLi screening, output redaction, PDF upload checks |
| `fast_replies.py` | Instant built-in replies (greetings, help, security Q&A) and LRU+TTL query cache |
| `rate_limit.py` | Per-client sliding-window rate limiter |
| `llm.py` | Calls Llama-3 / Groq (or Ollama offline) with timeouts, retries, and URL validation |
| `rag.py` | Orchestrates the whole pipeline; CLI entry point |
| `main.py` | FastAPI server exposing `/health`, `/documents`, `/quick-replies`, `/query`, `/upload`, `/rebuild`, `/cache/clear` |
| `test_security_and_fast_replies.py` | Stdlib unit tests for security, fast replies, cache, rate limiter, chunking, and LLM helpers |

## Fitting into the full `TrustRAG/` project

This folder's files map directly onto `TrustRAG/backend/`:
`main.py`, `rag.py`, `embeddings.py`, `document_processor.py`, `vector_store.py`,
`llm.py`, `requirements.txt` all drop in as-is. `chunking.py` and `retriever.py`
are extra helpers `rag.py` imports — just copy them into `backend/` alongside
the rest, no code changes needed.

### API contract for the frontend

- `POST /upload` (multipart form, field name `files`) — used by `Upload.jsx`. Saves PDFs into `documents/` and rebuilds the index. Returns `{ uploaded: [...], status }`.
- `POST /query` (`{ "question": "...", "top_k": 5 }`) — used by `Chat.jsx`. Returns:
  ```json
  {
    "answer": "Students must maintain 75% attendance [1].",
    "sources": [
      { "source": "attendance.pdf", "page": 2, "score": 0.81, "text": "..." }
    ],
    "grounded": true
  }
  ```
  `answer` -> render in `Answer.jsx` (parse `[1]`, `[2]` markers as clickable citation links). `sources` -> render as a list in `SourceCard.jsx`, one card per source, so the user can verify each claim. `grounded: false` -> show a "no matching info found" state instead of an answer.
- `GET /documents` — list currently indexed files.
- `POST /rebuild` — force re-index without uploading new files.

Run it with:
```bash
uvicorn main:app --reload --port 8000
```

## Setup

```bash
cd member1-rag
python -m venv venv && source venv/bin/activate   # optional but recommended
pip install -r requirements.txt
cp .env.example .env
```

### API key (only needed for the LLM step)

Embeddings and retrieval run **entirely locally** — no key needed there.
The only step that needs a key is generating the final answer with Llama-3.

**Option A — Groq (recommended, free, ~30 seconds to set up):**
1. Go to https://console.groq.com/keys
2. Sign in and click "Create API Key"
3. Paste it into `.env`:
   ```
   GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxx
   LLM_MODEL=llama-3.1-8b-instant
   ```

**Option B — Ollama (fully offline, zero API keys):**
1. Install Ollama: https://ollama.com
2. Run `ollama pull llama3`
3. In `.env`, set:
   ```
   USE_OLLAMA=true
   OLLAMA_MODEL=llama3
   ```

## Usage

Put your PDFs in `documents/` (attendance.pdf, hostel.pdf, exam.pdf, scholarship.pdf, etc.), then:

```bash
# 1. Build the vector index (run once, or whenever documents change)
python rag.py build

# 2. Ask questions interactively
python rag.py
```

Or use it as a library from the rest of the app (e.g. `backend/main.py`):

```python
from rag import RAGPipeline

pipeline = RAGPipeline(documents_dir="documents", vector_store_path="data/vector_store")
pipeline.ensure_ready()          # builds index if missing, else loads it

result = pipeline.query("What is the minimum attendance percentage required?")
print(result.answer)             # answer text with inline [1], [2] citations
for src in result.sources:       # for the "show evidence" UI panel
    print(src.source, src.page, src.score, src.text)
```

`result` is a `RAGAnswer` with fields: `answer` (str), `sources` (list of
`RetrievedChunk` with `text`, `source`, `page`, `score`), and `grounded` (bool,
`False` when no relevant context was found — useful for showing a "low
confidence" badge in the UI).

## Notes for integrating with the rest of the team's app

- `data/vector_store/` holds the built FAISS index + metadata; commit it or rebuild it, your call.
- `SCORE_THRESHOLD` in `.env` controls how strict "relevant enough" is (0–1, cosine similarity). Lower it if valid answers are being dropped; raise it if irrelevant chunks are leaking through.
- Swap `EMBEDDING_MODEL` for a bigger sentence-transformers model if you want better accuracy at the cost of speed.
- To add a new document type (e.g. `.docx`), extend `DocumentProcessor.SUPPORTED_EXTENSIONS` and add an extractor method.
