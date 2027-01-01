// api.js
// -----------------------------------------------------------------------
// Thin fetch wrapper around the TrustRAG FastAPI backend (main.py).
// Base URL can be overridden with VITE_API_URL in a .env file; defaults
// to the local dev server started with `uvicorn main:app --reload`.
// -----------------------------------------------------------------------

const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const DEFAULT_TIMEOUT_MS = 30000;

async function request(path, options = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new Error("Request cancelled.");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...fetchOptions,
      signal: controller.signal,
    });
  } catch (networkError) {
    if (networkError?.name === "AbortError") {
      throw new Error(`Request to TrustRAG backend timed out after ${Math.round(timeoutMs / 1000)}s.`);
    }
    throw new Error(
      `Could not reach TrustRAG backend at ${BASE_URL}. Is it running? (${networkError.message})`
    );
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      detail = body.detail || JSON.stringify(body);
    } catch {
      // response wasn't JSON, fall back to statusText
    }
    throw new Error(`API error ${response.status}: ${detail}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  /** GET /health -> { status: "ok" } */
  health: () => request("/health"),

  /** GET /documents -> { documents: string[] } */
  listDocuments: () => request("/documents"),

  /** GET /stats -> non-secret document, index, cache, and fast-reply counts */
  stats: () => request("/stats"),

  /** GET /security/audit -> sanitized security & query audit summary + events */
  securityAudit: (limit = 25) =>
    request(`/security/audit?limit=${encodeURIComponent(limit)}`),

  /** GET /quick-replies -> { quick_replies: [{id, category, label, prompt}], categories } */
  quickReplies: (category) =>
    request(
      category
        ? `/quick-replies?category=${encodeURIComponent(category)}`
        : "/quick-replies"
    ),

  /**
   * POST /query -> {
   *   answer,
   *   sources: [{source, page, score, text}],
   *   grounded,
   *   response_type,
   *   cached,
   *   latency_ms,
   *   security_flag
   * }
   */
  query: (question, topK) =>
    request("/query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, top_k: topK ?? null }),
    }),

  /**
   * POST /upload -> { uploaded: string[], status: string }
   * files: FileList | File[]
   */
  uploadDocuments: (files) => {
    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append("files", file));
    return request("/upload", {
      method: "POST",
      body: formData,
    });
  },

  /** POST /rebuild -> { status: string } */
  rebuildIndex: () => request("/rebuild", { method: "POST" }),

  /** POST /cache/clear -> { status: string, cleared: number } */
  clearCache: () => request("/cache/clear", { method: "POST" }),
};

export default api;
