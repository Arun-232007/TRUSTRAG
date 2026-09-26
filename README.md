# TrustRAG — Integrated Project

This bundle merges the 3 files you sent into **one working full-stack app**:

- `backend/`  — FastAPI + FAISS + Groq(Llama-3) RAG pipeline (from `member1-rag-backend` / `RAG_1`, the newer of the two — it had the pre-built vector index and the more complete `rag.py`/`retriever.py`).
- `frontend/` — the React + Vite `TrustRAG Frontend` UI.

## What was actually wrong (and what I fixed)

1. **The frontend and backend were never connected.**
   `frontend/src/services/api.js` existed but was completely empty, and none of the components (`Chat.jsx`, `Upload.jsx`, `DocumentList.jsx`) made a single `fetch()` call. Every "answer", "source", and "document" you saw in the UI was hardcoded mock data with a fake `setTimeout` pretending to "think." It looked done, but the AI/RAG part was never wired in.
   → I wrote `api.js` and rewired `Chat.jsx` (asks `/query`), `Upload.jsx` (`/upload`), and `DocumentList.jsx` (`/documents`, live on load) to call the real backend.

2. **`backend/requirements.txt` was saved as UTF-16** (from PowerShell's `pip freeze > requirements.txt`). `pip install -r requirements.txt` fails on that. → re-saved as UTF-8.

3. Two backend versions were uploaded (`member1-rag-backend.zip` and `RAG_1.zip`). The one inside `RAG 1/` was newer (has `build_index.py`, an upgraded `retriever.py`/`rag.py`, and **a pre-built FAISS index + 5 sample PDFs** already in `data/vector_store/` and `documents/`), so that's the one included here. The older copy is dropped to avoid confusion/duplication.

4. Upload now only accepts `.pdf` in both `Upload.jsx` and `DocumentList.jsx`, matching what `document_processor.py` actually supports (it rejects non-PDF with a 400).

The backend logic itself (chunking → embeddings → FAISS → retrieval with a similarity threshold → Groq LLM with a strict "cite-only-from-context" system prompt) was already solid and consistent end-to-end — main.py's response schema lines up exactly with what `rag.py`/`retriever.py` return. That part didn't need fixing, just connecting.

## How to run it

### 1. Backend (port 8000)
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

pip install -r requirements.txt
copy .env.example .env       # Windows: copy, macOS/Linux: cp
# then edit .env and paste a free key from https://console.groq.com/keys
# GROQ_API_KEY=gsk_xxxxxxxx

uvicorn main:app --reload --port 8000
```
A vector index is already pre-built in `data/vector_store/` from the 5 sample PDFs in `documents/`, so you can query immediately without rebuilding. To re-index after adding files: `POST /rebuild` or just use the Upload page.

### 2. Frontend (port 5173)
```bash
cd frontend
npm install
npm run dev
```
Open the printed `localhost:5173` URL, log in (any role), and go to **Ask TrustRAG** — it now calls your real backend.

If your backend runs somewhere other than `http://localhost:8000`, create `frontend/.env` with:
```
VITE_API_URL=http://your-backend-host:8000
```

### Endpoints (backend/main.py)
- `GET  /health`
- `GET  /documents`
- `POST /upload` (multipart PDFs)
- `POST /query`  `{ "question": "...", "top_k": 5 }`
- `POST /rebuild`

## Before a real demo/deployment
- Backend CORS is `allow_origins=["*"]` — fine for local dev, tighten to your frontend's actual origin before deploying.
- `GROQ_API_KEY` must be set or `/query` will fail at startup of the LLM client.
