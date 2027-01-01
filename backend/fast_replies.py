"""
fast_replies.py
---------------
Instant, deterministic fast-reply answers and an in-memory TTL/LRU query cache
for TrustRAG.

Fast replies answer common greetings, usage questions, and security-relevant
questions immediately without calling FAISS or the LLM—cutting latency to ~1 ms
and saving API quota. Repeated document queries are served from QueryCache
until the TTL expires or the vector index is rebuilt.
"""

from __future__ import annotations

import re
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple


@dataclass(frozen=True)
class FastReply:
    """A pre-authored instant reply returned without calling the LLM."""

    id: str
    category: str  # "greeting" | "security" | "help"
    label: str
    answer: str
    exact_triggers: Tuple[str, ...] = ()
    phrase_triggers: Tuple[str, ...] = ()
    keyword_groups: Tuple[Tuple[str, ...], ...] = ()


FAST_REPLIES: Tuple[FastReply, ...] = (
    # ---------------- Greetings & conversational ----------------
    FastReply(
        id="greeting_hello",
        category="greeting",
        label="Say hello",
        exact_triggers=(
            "hi",
            "hello",
            "hey",
            "hii",
            "hlo",
            "yo",
            "sup",
            "good morning",
            "good afternoon",
            "good evening",
            "greetings",
            "hi trustrag",
            "hello trustrag",
            "hey trustrag",
        ),
        answer=(
            "Hello! I'm TrustRAG, your evidence-grounded knowledge assistant. "
            "Ask me about your organization's uploaded policies (such as "
            "attendance, exams, hostel, or scholarships), or tap a quick "
            "question for instant help and security guidance."
        ),
    ),
    FastReply(
        id="greeting_thanks",
        category="greeting",
        label="Thank you",
        exact_triggers=(
            "thanks",
            "thank you",
            "thank u",
            "thx",
            "ty",
            "thanks a lot",
            "thank you so much",
            "much appreciated",
            "appreciate it",
            "great thanks",
            "ok thanks",
            "okay thanks",
        ),
        answer=(
            "You're welcome! Always verify critical policy decisions using "
            "the linked source cards and page numbers. Let me know if you "
            "have another question."
        ),
    ),
    FastReply(
        id="greeting_bye",
        category="greeting",
        label="Goodbye",
        exact_triggers=(
            "bye",
            "goodbye",
            "good bye",
            "see you",
            "see ya",
            "take care",
            "cya",
        ),
        answer=(
            "Goodbye! Remember to log out if you're on a shared device. "
            "Come back anytime you need cited answers from your documents."
        ),
    ),
    FastReply(
        id="greeting_status",
        category="greeting",
        label="How are you",
        exact_triggers=(
            "how are you",
            "how r u",
            "how are you doing",
            "are you online",
            "are you working",
            "test",
            "ping",
        ),
        answer=(
            "I'm online and ready to help! Send a policy question to search "
            "your indexed PDFs, or ask a quick security or usage question for "
            "an instant reply."
        ),
    ),
    # ---------------- Help & usage fast replies ----------------
    FastReply(
        id="help_capabilities",
        category="help",
        label="What can TrustRAG do?",
        exact_triggers=(
            "help",
            "who are you",
            "what are you",
            "what can you do",
            "what can trustrag do",
            "how does trustrag work",
            "what is trustrag",
        ),
        phrase_triggers=(
            "how do i use trustrag",
            "how to use trustrag",
            "what can i ask",
        ),
        answer=(
            "TrustRAG helps you get verifiable answers from official documents:\n"
            "• Policy Q&A: Searches indexed PDFs with local FAISS embeddings and cites exact pages as [1], [2].\n"
            "• Anti-hallucination: Drops low-relevance chunks and refuses to guess when evidence is missing.\n"
            "• Security guardrails: Blocks prompt injection, secret extraction, and unsafe upload payloads.\n"
            "• Fast replies & cache: Answers common help, greeting, and security questions instantly."
        ),
    ),
    FastReply(
        id="usage_upload",
        category="help",
        label="How do I upload documents?",
        phrase_triggers=(
            "how do i upload",
            "how to upload",
            "upload a document",
            "add a document",
            "add new pdf",
        ),
        keyword_groups=(("upload", "pdf"), ("upload", "document")),
        answer=(
            "To add official documents:\n"
            "1. Sign in as an Admin.\n"
            "2. Open 'Upload Documents' (or click 'Add Document' in Knowledge Base).\n"
            "3. Select valid `.pdf` files (max 20 MB each).\n"
            "4. Click 'Upload & Start Indexing'.\n\n"
            "TrustRAG validates filenames and PDF headers, rebuilds the FAISS "
            "vector store, and clears cached answers so new queries use the "
            "latest policy version."
        ),
    ),
    FastReply(
        id="usage_supported_formats",
        category="help",
        label="Supported file formats",
        phrase_triggers=(
            "supported file formats",
            "what file formats",
            "which file types",
            "accept docx",
            "support word files",
        ),
        keyword_groups=(("supported", "formats"), ("file", "types")),
        answer=(
            "TrustRAG currently indexes PDF files (`.pdf`) only, up to 20 MB "
            "per file. Each upload is checked for a sanitized filename and a "
            "valid `%PDF-` header before indexing."
        ),
    ),
    FastReply(
        id="usage_no_evidence",
        category="help",
        label="Why 'No Evidence Found'?",
        phrase_triggers=(
            "no evidence found",
            "don't have enough information",
            "why no evidence",
            "why did it say no evidence",
        ),
        answer=(
            "TrustRAG shows 'No Evidence Found' when no retrieved document chunk "
            "meets the similarity threshold (`SCORE_THRESHOLD`, default 0.30). "
            "Instead of guessing or hallucinating, it safely refuses to answer. "
            "Try rephrasing with policy keywords, or ask an Admin to upload "
            "the missing official PDF."
        ),
    ),
    FastReply(
        id="usage_badges",
        category="help",
        label="What do the answer badges mean?",
        phrase_triggers=(
            "confidence badge",
            "what do the badges mean",
            "what is fast reply",
            "what does cached mean",
        ),
        answer=(
            "TrustRAG labels every response so you know how it was produced:\n"
            "• Strong Evidence: Grounded in retrieved PDF chunks with clickable [1], [2] citations.\n"
            "• Fast Reply: Instant built-in answer for greetings, help, or security topics (no LLM call).\n"
            "• Cached Reply: Repeated document query served from the short-lived cache for speed.\n"
            "• Security Guard: Request blocked safely (e.g., prompt injection or secret request).\n"
            "• No Evidence Found: Nothing relevant passed the similarity threshold."
        ),
    ),
    FastReply(
        id="usage_rebuild",
        category="help",
        label="How do I rebuild the index?",
        phrase_triggers=(
            "rebuild index",
            "rebuild the index",
            "re-index documents",
            "refresh vector store",
        ),
        answer=(
            "You can rebuild the FAISS vector index in two ways:\n"
            "• Call `POST /rebuild` on the FastAPI backend.\n"
            "• Or run `python rag.py build` inside `backend/`.\n\n"
            "Rebuilding automatically clears the fast query cache so future "
            "answers reflect your updated documents."
        ),
    ),
    # ---------------- Security-relevant fast reply answers ----------------
    FastReply(
        id="sec_prompt_injection",
        category="security",
        label="Prompt injection defense",
        phrase_triggers=(
            "prompt injection",
            "jailbreak protection",
            "protect against injection",
            "how does trustrag block attacks",
        ),
        keyword_groups=(("prompt", "injection"), ("defend", "injection")),
        answer=(
            "TrustRAG applies layered defenses against prompt injection:\n"
            "1. Pre-retrieval screening: Blocks instruction-override, jailbreak, "
            "and system-prompt extraction attempts before calling FAISS or the LLM.\n"
            "2. Strict system grounding: Instructs the model to answer ONLY from "
            "retrieved context with [n] citations.\n"
            "3. Input sanitization: Strips control characters and caps query length.\n"
            "4. Output redaction: Masks accidental API keys or tokens before returning text."
        ),
    ),
    FastReply(
        id="sec_api_key_safety",
        category="security",
        label="API key & secret hygiene",
        phrase_triggers=(
            "api key safety",
            "api keys and secrets",
            "protect api key",
            "store api keys",
            "keep secrets safe",
            "env file security",
        ),
        keyword_groups=(("api", "key", "safe"), ("protect", "secret"), ("store", "key")),
        answer=(
            "API key & secret best practices for TrustRAG:\n"
            "• Store `GROQ_API_KEY` only in `backend/.env`—never hardcode it in source files.\n"
            "• Confirm `.env` is listed in `.gitignore` before committing or pushing.\n"
            "• Only commit `backend/.env.example` with placeholder values.\n"
            "• Rotate a key immediately in the Groq console if it is ever exposed in logs, chat, or Git history.\n"
            "• Use `USE_OLLAMA=true` if you need zero external API keys."
        ),
    ),
    FastReply(
        id="sec_data_privacy",
        category="security",
        label="Data privacy & offline mode",
        phrase_triggers=(
            "is my data private",
            "data privacy",
            "send documents externally",
            "offline mode",
            "stay private",
            "is trustrag private",
        ),
        keyword_groups=(("data", "private"), ("documents", "external"), ("run", "offline")),
        answer=(
            "Privacy depends on your configured LLM backend:\n"
            "• Local always: PDF extraction, chunking, embeddings (`all-MiniLM-L6-v2`), "
            "and FAISS vector search run 100% locally on your server.\n"
            "• Groq mode (default): Only your question and the top retrieved text "
            "chunks are sent to Groq for answer generation.\n"
            "• Offline mode (`USE_OLLAMA=true`): Everything stays on your local "
            "machine with zero external API calls."
        ),
    ),
    FastReply(
        id="sec_hallucination_guard",
        category="security",
        label="Hallucination protection",
        phrase_triggers=(
            "prevent hallucinations",
            "how does trustrag prevent hallucination",
            "stop hallucinating",
            "avoid fake answers",
            "reduce hallucination",
        ),
        keyword_groups=(("prevent", "hallucination"), ("trust", "answer"), ("verify", "hallucination")),
        answer=(
            "TrustRAG reduces hallucinations with four safeguards:\n"
            "1. Similarity threshold (`SCORE_THRESHOLD`, default 0.30) drops unrelated chunks.\n"
            "2. Zero-context stop: If nothing passes the threshold, the LLM is not called.\n"
            "3. Strict low-temperature prompting (`temperature=0.1`) restricted to provided context.\n"
            "4. Inline `[1]`, `[2]` citations linked directly to the source filename, page, and snippet."
        ),
    ),
    FastReply(
        id="sec_citation_verification",
        category="security",
        label="How to verify answers",
        phrase_triggers=(
            "how do i verify",
            "verify an answer",
            "verify citations",
            "check the source",
            "trust an answer",
        ),
        keyword_groups=(("verify", "answer"), ("verify", "citation"), ("check", "evidence")),
        answer=(
            "To verify any TrustRAG response:\n"
            "1. Check the badge ('Strong Evidence' vs 'No Evidence Found' or 'Fast Reply').\n"
            "2. Click any inline citation like [1] or open a Supporting Source card.\n"
            "3. Compare the quoted excerpt, filename, page number, and relevance score "
            "against the original official PDF before taking action."
        ),
    ),
    FastReply(
        id="sec_phishing_safety",
        category="security",
        label="Spot phishing & scams",
        phrase_triggers=(
            "spot phishing",
            "phishing email",
            "suspicious link",
            "avoid scams",
            "recognize phishing",
            "social engineering",
        ),
        keyword_groups=(("phishing",), ("suspicious", "link"), ("social", "engineering")),
        answer=(
            "Quick phishing safety checklist:\n"
            "• Check the sender's full email domain, not just the display name.\n"
            "• Watch for urgency, threats, or unexpected requests for passwords/OTP codes.\n"
            "• Hover over links before clicking and verify URLs manually.\n"
            "• Never download or open unexpected attachments from unknown senders.\n"
            "• Verify sensitive requests through an official phone number or portal."
        ),
    ),
    FastReply(
        id="sec_password_hygiene",
        category="security",
        label="Strong password hygiene",
        phrase_triggers=(
            "strong password",
            "password hygiene",
            "password tips",
            "password best practices",
            "protect my account",
            "account security",
        ),
        keyword_groups=(("strong", "password"), ("password", "safe"), ("account", "security")),
        answer=(
            "Strong account & password practices:\n"
            "• Use a unique passphrase (12+ characters) for every service—never reuse passwords.\n"
            "• Enable Multi-Factor Authentication (MFA / 2FA) wherever available.\n"
            "• Use a reputable password manager instead of browser sticky notes or chat.\n"
            "• Never share OTP codes or passwords—staff and IT admins will never ask for them.\n"
            "• Lock your screen and log out on shared lab or office computers."
        ),
    ),
    FastReply(
        id="sec_upload_safety",
        category="security",
        label="Upload security checks",
        phrase_triggers=(
            "upload security",
            "safe upload",
            "are uploads checked",
            "uploaded pdfs checked",
            "pdfs checked for security",
            "pdf security",
            "file upload validation",
        ),
        keyword_groups=(("upload", "security"), ("upload", "safe"), ("pdf", "validation"), ("pdf", "security")),
        answer=(
            "Every file sent to `POST /upload` passes strict checks before indexing:\n"
            "• Path traversal protection via filename sanitization (basename + safe chars).\n"
            "• Strict `.pdf` extension check.\n"
            "• Magic-byte inspection confirming the file starts with `%PDF-`.\n"
            "• Per-file size limit (20 MB max) to prevent oversized upload DoS.\n"
            "• Still scan untrusted external PDFs with antivirus before uploading to any server."
        ),
    ),
    FastReply(
        id="sec_rbac_access",
        category="security",
        label="Role-based access control",
        phrase_triggers=(
            "role based access",
            "rbac",
            "admin vs user",
            "who can upload",
            "access control",
        ),
        keyword_groups=(("access", "control"), ("admin", "permission"), ("role", "access")),
        answer=(
            "TrustRAG separates the UI into two roles:\n"
            "• End User: Can ask questions, inspect evidence, view the knowledge base, and review history.\n"
            "• Admin: Also gets 'Upload Documents' and 'Conflicts' management pages.\n\n"
            "Production note: Current login is client-side demo auth (`localStorage`). "
            "Before deploying publicly, enforce server-side authentication, hashed "
            "passwords, HTTPS, strict CORS origins, and role checks on `/upload` and `/rebuild`."
        ),
    ),
    FastReply(
        id="sec_incident_reporting",
        category="security",
        label="Report a security incident",
        phrase_triggers=(
            "security incident",
            "unauthorized access",
            "report breach",
            "account hacked",
            "account compromised",
            "report vulnerability",
        ),
        keyword_groups=(("security", "incident"), ("unauthorized", "access"), ("account", "compromised")),
        answer=(
            "If you suspect unauthorized access, a leaked secret, or a security issue:\n"
            "1. Do not panic and do not delete logs or evidence.\n"
            "2. Change affected passwords immediately and revoke exposed API keys/tokens.\n"
            "3. Log out of active sessions on all devices.\n"
            "4. Notify your system administrator or IT security team with the time, "
            "affected account/file, and what happened.\n"
            "5. If a secret was committed to Git, rotate it right away—removing it "
            "in a later commit alone does not hide it from history."
        ),
    ),
    FastReply(
        id="sec_conflict_handling",
        category="security",
        label="Conflicting policy documents",
        phrase_triggers=(
            "conflicting documents",
            "policy conflict",
            "two documents disagree",
            "outdated policy",
        ),
        keyword_groups=(("policy", "conflict"), ("documents", "conflict"), ("outdated", "document")),
        answer=(
            "When retrieved sources disagree, TrustRAG's system prompt explicitly "
            "instructs the model to highlight the conflict instead of silently "
            "picking one rule. Always open both cited source cards, check which "
            "document version is currently effective, and notify an Admin to remove "
            "or replace superseded PDFs in `documents/`."
        ),
    ),
    FastReply(
        id="sec_mfa_setup",
        category="security",
        label="Two-factor authentication (2FA)",
        phrase_triggers=(
            "enable mfa",
            "enable 2fa",
            "two factor authentication",
            "multi factor authentication",
            "why use 2fa",
        ),
        keyword_groups=(("mfa",), ("2fa",), ("two", "factor")),
        answer=(
            "Multi-Factor Authentication (MFA/2FA) stops most account takeovers:\n"
            "• Prefer an authenticator app or hardware passkey over SMS codes.\n"
            "• Store backup recovery codes safely offline in a password manager.\n"
            "• Never approve an unexpected MFA push prompt—deny it and reset your password immediately.\n"
            "• Turn on 2FA for your GitHub, email, and Groq accounts first."
        ),
    ),
    FastReply(
        id="sec_wifi_safety",
        category="security",
        label="Public Wi-Fi safety",
        phrase_triggers=(
            "public wifi",
            "safe wifi",
            "cafe wifi",
            "hotspot security",
        ),
        keyword_groups=(("public", "wifi"), ("wifi", "safe")),
        answer=(
            "Stay safer on public or shared Wi-Fi networks:\n"
            "• Always verify sites use `https://` before signing in.\n"
            "• Avoid accessing admin consoles, banking, or API key dashboards on open networks.\n"
            "• Use a trusted VPN or your mobile hotspot for sensitive work.\n"
            "• Disable automatic connection to open Wi-Fi networks and turn off file sharing."
        ),
    ),
    FastReply(
        id="sec_attachment_safety",
        category="security",
        label="Email attachment safety",
        phrase_triggers=(
            "email attachment",
            "safe attachment",
            "open suspicious pdf",
            "malicious attachment",
        ),
        keyword_groups=(("email", "attachment"), ("suspicious", "pdf")),
        answer=(
            "Before opening an email attachment or uploading a PDF:\n"
            "• Confirm you actually expected the file from a verified sender.\n"
            "• Watch for double extensions like `policy.pdf.exe` or macro-enabled `.docm` files.\n"
            "• Never enable macros on unsolicited Office documents.\n"
            "• Scan external files with updated antivirus before opening or indexing them."
        ),
    ),
    FastReply(
        id="sec_backup_recovery",
        category="security",
        label="Data backups & ransomware",
        phrase_triggers=(
            "backup strategy",
            "data backup",
            "ransomware protection",
            "protect against ransomware",
        ),
        keyword_groups=(("data", "backup"), ("ransomware",)),
        answer=(
            "Use the 3-2-1 backup rule to protect important documents and your index:\n"
            "• Keep 3 copies of official PDFs and configs (excluding secrets like `.env`).\n"
            "• Store them on 2 different types of media or locations.\n"
            "• Keep at least 1 offline or immutable copy protected from ransomware.\n"
            "• Periodically test that backups restore cleanly—untested backups often fail when needed."
        ),
    ),
    FastReply(
        id="sec_software_updates",
        category="security",
        label="Keeping dependencies updated",
        phrase_triggers=(
            "update dependencies",
            "patch software",
            "security updates",
            "browser updates",
            "vulnerable packages",
        ),
        keyword_groups=(("security", "updates"), ("update", "packages")),
        answer=(
            "Keeping software and dependencies patched closes known vulnerabilities:\n"
            "• Enable automatic OS and browser security updates.\n"
            "• Periodically audit Python packages (`pip list --outdated`) and npm packages (`npm audit`).\n"
            "• Review Dependabot or GitHub Security alerts before merging updates.\n"
            "• Always re-run tests after upgrading critical libraries like FastAPI, PyPDF, or React."
        ),
    ),
    FastReply(
        id="sec_privacy_rights",
        category="security",
        label="Handling personal data safely",
        phrase_triggers=(
            "personal data",
            "pii handling",
            "gdpr",
            "minimize data",
            "sensitive documents",
        ),
        keyword_groups=(("personal", "data"), ("sensitive", "document")),
        answer=(
            "Best practices before uploading institutional documents:\n"
            "• Only upload approved, non-sensitive policy documents—never raw student ID lists, passwords, or payment records.\n"
            "• Follow data minimization: remove unnecessary personal details before indexing.\n"
            "• TrustRAG also scrubs obvious API keys, tokens, SSNs, and Luhn-valid card numbers from generated replies as a safeguard."
        ),
    ),
)

# Featured prompts shown in the Chat UI for one-click fast & security replies.
FEATURED_QUICK_REPLIES: Tuple[Tuple[str, str], ...] = (
    ("sec_prompt_injection", "How does TrustRAG defend against prompt injection?"),
    ("sec_data_privacy", "Is my data private in TrustRAG?"),
    ("sec_api_key_safety", "How should API keys and secrets be protected?"),
    ("sec_phishing_safety", "How can I spot a phishing email?"),
    ("sec_password_hygiene", "What makes a strong password?"),
    ("sec_upload_safety", "Are uploaded PDFs checked for security?"),
    ("help_capabilities", "What can TrustRAG do?"),
    ("usage_no_evidence", "Why did TrustRAG say No Evidence Found?"),
)

_PUNCT_RE = re.compile(r"[^\w\s\-/.]")
_WHITESPACE_RE = re.compile(r"\s+")

# Pre-computed lookup structures for O(1) exact matching and fast keyword scans.
_FAST_REPLY_BY_ID: Dict[str, FastReply] = {r.id: r for r in FAST_REPLIES}
_EXACT_TRIGGER_MAP: Dict[str, FastReply] = {
    trigger: reply
    for reply in FAST_REPLIES
    for trigger in reply.exact_triggers
}
_PHRASE_TRIGGERS_SORTED: Tuple[Tuple[str, FastReply], ...] = tuple(
    sorted(
        (
            (phrase, reply)
            for reply in FAST_REPLIES
            for phrase in reply.phrase_triggers
        ),
        key=lambda item: len(item[0]),
        reverse=True,
    )
)
_COMPILED_KEYWORD_GROUPS: Tuple[Tuple[Tuple[re.Pattern[str], ...], FastReply], ...] = tuple(
    (tuple(re.compile(rf"\b{re.escape(kw)}") for kw in group), reply)
    for reply in FAST_REPLIES
    for group in reply.keyword_groups
)
_CATEGORY_COUNTS: Dict[str, int] = {}
for _r in FAST_REPLIES:
    _CATEGORY_COUNTS[_r.category] = _CATEGORY_COUNTS.get(_r.category, 0) + 1


def _normalize(text: str) -> str:
    lowered = text.lower().strip()
    lowered = _PUNCT_RE.sub(" ", lowered)
    return _WHITESPACE_RE.sub(" ", lowered).strip()


def match_fast_reply(question: str) -> Optional[FastReply]:
    """
    Match a user question against the built-in fast replies.

    Matching order:
    1. O(1) exact normalized trigger lookup.
    2. Longest pre-sorted multi-word phrase match.
    3. Pre-compiled keyword-group match for concise queries (<= 14 words).
    """
    norm = _normalize(question)
    if not norm:
        return None

    # 1. Exact O(1) lookup
    exact = _EXACT_TRIGGER_MAP.get(norm)
    if exact is not None:
        return exact

    # 2. Pre-sorted longest phrase match (first match is guaranteed longest)
    for phrase, reply in _PHRASE_TRIGGERS_SORTED:
        if phrase in norm:
            return reply

    # 3. Pre-compiled keyword-group match for short questions
    if len(norm.split()) <= 14:
        for patterns, reply in _COMPILED_KEYWORD_GROUPS:
            if all(p.search(norm) for p in patterns):
                return reply

    return None


def get_quick_replies(category: Optional[str] = None) -> List[Dict[str, str]]:
    """Return curated quick-reply prompts for the frontend UI."""
    items: List[Dict[str, str]] = []
    for reply_id, prompt in FEATURED_QUICK_REPLIES:
        reply = _FAST_REPLY_BY_ID.get(reply_id)
        if reply is None:
            continue
        if category and reply.category != category:
            continue
        items.append(
            {
                "id": reply.id,
                "category": reply.category,
                "label": reply.label,
                "prompt": prompt,
            }
        )
    return items


def list_fast_reply_categories() -> Dict[str, int]:
    """Return a copy of built-in fast reply counts grouped by category."""
    return dict(_CATEGORY_COUNTS)


class QueryCache:
    """Thread-safe in-memory LRU + TTL cache for repeated RAG queries."""

    def __init__(self, max_size: int = 128, ttl_seconds: float = 300.0):
        self.max_size = max_size
        self.ttl_seconds = ttl_seconds
        self._store: OrderedDict[Tuple[str, Optional[int]], Tuple[float, Any]] = OrderedDict()
        self._lock = threading.Lock()
        self._hits = 0
        self._misses = 0
        self._evictions = 0

    def _make_key(self, question: str, top_k: Optional[int]) -> Tuple[str, Optional[int]]:
        return (_normalize(question), top_k)

    def _prune_expired_locked(self, now: float) -> None:
        expired = [k for k, (expires_at, _) in self._store.items() if now >= expires_at]
        for k in expired:
            del self._store[k]
            self._evictions += 1

    def get(self, question: str, top_k: Optional[int] = None) -> Optional[Any]:
        key = self._make_key(question, top_k)
        now = time.monotonic()

        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                self._misses += 1
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._store[key]
                self._misses += 1
                self._evictions += 1
                return None
            self._store.move_to_end(key)
            self._hits += 1
            return value

    def set(self, question: str, value: Any, top_k: Optional[int] = None) -> None:
        key = self._make_key(question, top_k)
        now = time.monotonic()
        expires_at = now + self.ttl_seconds

        with self._lock:
            if len(self._store) >= self.max_size:
                self._prune_expired_locked(now)
            if key in self._store:
                self._store.move_to_end(key)
            self._store[key] = (expires_at, value)
            while len(self._store) > self.max_size:
                self._store.popitem(last=False)
                self._evictions += 1

    def stats(self) -> Dict[str, Any]:
        with self._lock:
            total = self._hits + self._misses
            hit_rate = round((self._hits / total) * 100.0, 1) if total else 0.0
            return {
                "entries": len(self._store),
                "max_size": self.max_size,
                "hits": self._hits,
                "misses": self._misses,
                "evictions": self._evictions,
                "hit_rate_pct": hit_rate,
            }

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

    def __len__(self) -> int:
        with self._lock:
            return len(self._store)
