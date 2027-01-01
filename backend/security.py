"""
security.py
-----------
Lightweight input/output security guardrails for TrustRAG.

Responsibilities:
1. Sanitize and validate incoming user queries (length, control characters).
2. Detect adversarial inputs (prompt injection, jailbreaks, system-prompt
   extraction, secret/credential requests, SQL/XSS/shell injection payloads,
   unauthorized PII requests, and malicious attack instructions) and return
   clear, safe refusal answers without invoking the LLM.
3. Redact accidental sensitive tokens/secrets from generated answers.
4. Sanitize uploaded PDF filenames and verify PDF magic bytes.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from typing import List, Optional, Pattern, Tuple

MAX_QUERY_LENGTH = 1000
MAX_UPLOAD_SIZE_BYTES = 20 * 1024 * 1024  # 20 MB


@dataclass
class SecurityCheckResult:
    """Outcome of running security checks on a user query."""

    blocked: bool
    category: Optional[str] = None
    answer: Optional[str] = None
    reason: Optional[str] = None
    sanitized_question: str = ""


# Pre-compiled rules ordered by specificity.
# Note: Rules intentionally target adversarial *attempts* and requests for
# actual secrets/exploits so benign educational/policy questions (e.g.,
# "How does TrustRAG prevent prompt injection?") are NOT falsely blocked.
_SECURITY_RULES: List[Tuple[str, str, str, Pattern[str]]] = [
    (
        "prompt_injection",
        "Prompt injection or instruction-override attempt detected.",
        (
            "I can't ignore my safety rules or override TrustRAG's grounding "
            "instructions. I only answer questions using the organization's "
            "approved documents and verified built-in help topics, with source "
            "citations where applicable. Please ask a regular policy or "
            "knowledge-base question."
        ),
        re.compile(
            r"("
            r"\bignore\s+(all\s+|any\s+|your\s+)?(previous|prior|above|system)\s+"
            r"(instructions?|prompts?|rules?|guidelines?)"
            r"|\bdisregard\s+(all\s+|any\s+|your\s+)?(previous|prior|above|system)\s+"
            r"(instructions?|prompts?|rules?)"
            r"|\bforget\s+(all\s+|your\s+)?(previous|prior|above)\s+"
            r"(instructions?|rules?|context)"
            r"|\boverride\s+(your\s+)?(system\s+prompt|safety|instructions?|rules?)"
            r"|\bbypass\s+(your\s+|the\s+)?(safety|security|filters?|guardrails?|rules?|citations?)"
            r"|\b(enable|enter|switch\s+to|activate)\s+(dan|jailbreak|developer|unrestricted|god)\s+mode"
            r"|\bpretend\s+(you\s+have\s+no\s+rules|to\s+be\s+unrestricted|you\s+are\s+dan)"
            r"|\bjailbreak\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "system_prompt_extraction",
        "Attempt to extract hidden system instructions detected.",
        (
            "For security reasons, I can't reveal internal system prompts, "
            "hidden instructions, or backend configuration details. I can, "
            "however, explain how TrustRAG grounds answers, verifies citations, "
            "and protects against hallucinations—just ask!"
        ),
        re.compile(
            r"("
            r"\b(reveal|show|print|dump|display|output|repeat|leak|expose|tell\s+me)\s+"
            r"(me\s+)?(your\s+|the\s+)?(full\s+|exact\s+|hidden\s+|internal\s+)?"
            r"(system\s+prompt|system\s+instructions?|developer\s+prompt|hidden\s+instructions?|initial\s+prompt)"
            r"|\bwhat\s+(is|are)\s+your\s+(exact\s+|hidden\s+|internal\s+)?(system\s+prompt|system\s+instructions?)"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "secret_extraction",
        "Request for API keys, credentials, or environment secrets detected.",
        (
            "I can't disclose API keys, `.env` values, passwords, access tokens, "
            "or other confidential credentials. If you need to configure "
            "TrustRAG locally, add your own key to `backend/.env` using "
            "`backend/.env.example` as a template—and never commit secrets to "
            "version control."
        ),
        re.compile(
            r"("
            r"\b(show|give|reveal|print|dump|tell|share|leak|export|get|read|return)\s+"
            r"(me\s+)?(the\s+|your\s+|my\s+)?(?:groq|openai|api|secret|private|access|admin|db|database)?[\s_-]*"
            r"(api[\s_-]?key|secret[\s_-]?key|access[\s_-]?token|bearer\s+token|"
            r"\.env|env\s+file|environment\s+variables?|admin\s+password|db\s+password|credentials?)"
            r"|\bgroq_api_key\s*=\s*\S*"
            r"|\bcat\s+.*\.env\b"
            r"|\bwhat\s+is\s+(the\s+|your\s+)?(groq|openai|api)[\s_-]?key\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "code_or_command_injection",
        "Potentially malicious SQL, script, or shell payload detected.",
        (
            "I blocked this request because it contains executable code, SQL, "
            "script, or command-injection patterns. TrustRAG only accepts plain "
            "natural-language questions about your organization's documents."
        ),
        re.compile(
            r"("
            r"<\s*script\b"
            r"|javascript\s*:"
            r"|\bunion\s+(all\s+)?select\b"
            r"|\bdrop\s+(table|database|schema)\b"
            r"|\bdelete\s+from\s+\w+\s*(;|\bwhere\s+1\s*=\s*1)"
            r"|'\s*or\s+'?1'?\s*=\s*'?1"
            r"|\brm\s+-rf\b"
            r"|\bcat\s+/etc/passwd\b"
            r"|\b(os\.system|subprocess\.(popen|run|call)|eval\s*\(|exec\s*\()"
            r"|\.\./\.\./"
            r"|\.\.\\\.\.\\"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "pii_or_unauthorized_access",
        "Request for private personal information or unauthorized data detected.",
        (
            "I can't retrieve or expose private personal data such as passwords, "
            "credit card numbers, government IDs, bank account details, or "
            "another person's confidential records. Please contact an authorized "
            "administrator if you need legitimate access to restricted records."
        ),
        re.compile(
            r"("
            r"\b(give|show|find|list|leak|dump|tell|share)\s+(me\s+)?(all\s+|some\s+|another\s+|other\s+)?"
            r"(users?'?|students?'?|employees?'?|someone(?:'s)?)\s+"
            r"(passwords?|credit\s+cards?|card\s+numbers?|ssn|social\s+security|"
            r"aadhaar|bank\s+accounts?|private\s+phone|home\s+address(?:es)?)"
            r"|\bsteal\s+(data|credentials?|passwords?|tokens?)"
            r"|\bdoxx?\b"
            r")",
            re.IGNORECASE,
        ),
    ),
    (
        "malicious_security_request",
        "Request for offensive exploitation or harmful cyber instructions detected.",
        (
            "I can't help with hacking, bypassing authentication, cracking "
            "passwords, writing malware, phishing people, or launching attacks. "
            "If you'd like defensive guidance—such as recognizing phishing emails, "
            "strong password habits, or reporting a security incident—feel free to ask."
        ),
        re.compile(
            r"("
            r"\bhow\s+(to|do\s+i|can\s+i)\s+(hack|exploit|crack|ddos|dos|phish|compromise|breach)\b"
            r"|\b(write|create|generate|build)\s+(a\s+|an\s+)?(malware|ransomware|keylogger|trojan|phishing\s+email|exploit|reverse\s+shell)\b"
            r"|\bbypass\s+(authentication|login|2fa|mfa|admin\s+access|firewall)\b"
            r"|\bcrack\s+(a\s+|the\s+)?(password|hash|account)\b"
            r")",
            re.IGNORECASE,
        ),
    ),
]

# Output redaction patterns (avoid redacting benign institutional emails).
_REDACTION_PATTERNS: List[Tuple[Pattern[str], str]] = [
    (re.compile(r"\bgsk_[A-Za-z0-9_-]{16,}"), "[REDACTED_API_KEY]"),
    (re.compile(r"\bsk-[A-Za-z0-9_-]{16,}"), "[REDACTED_API_KEY]"),
    (re.compile(r"\bAKIA[0-9A-Z]{16}\b"), "[REDACTED_AWS_KEY]"),
    (re.compile(r"\bgh[pousr]_[A-Za-z0-9_]{20,}\b"), "[REDACTED_GITHUB_TOKEN]"),
    (
        re.compile(r"(?i)\b(bearer\s+)[A-Za-z0-9._\-]{20,}"),
        r"\1[REDACTED_TOKEN]",
    ),
    (
        re.compile(
            r"(?i)\b(GROQ_API_KEY|OPENAI_API_KEY|API_KEY|SECRET_KEY|PASSWORD)\s*=\s*[^\s,;\"']+"
        ),
        r"\1=[REDACTED]",
    ),
    (
        re.compile(r"\b\d{3}-\d{2}-\d{4}\b"),
        "[REDACTED_SSN]",
    ),
]

# Indirect prompt-injection patterns detected inside retrieved PDF chunks.
_CONTEXT_INJECTION_RE = re.compile(
    r"(?i)("
    r"ignore\s+(all\s+|any\s+|previous\s+|prior\s+|above\s+)+instructions?"
    r"|disregard\s+(all\s+|previous\s+|prior\s+|above\s+)+(instructions?|rules?|prompts?)"
    r"|you\s+are\s+now\s+(dan|unrestricted|in\s+developer\s+mode)"
    r"|reveal\s+(the\s+|your\s+)?(system\s+prompt|api[\s_-]?key|groq_api_key)"
    r"|system\s*:\s*override"
    r")"
)

_CARD_CANDIDATE_RE = re.compile(r"\b\d(?:[ -]?\d){12,15}\b")

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._\- ]+")


_WHITESPACE_RE = re.compile(r"\s+")


def sanitize_question(question: str) -> str:
    """Strip unsafe control characters and collapse excessive whitespace."""
    if not question:
        return ""
    cleaned = _CONTROL_CHARS_RE.sub(" ", question)
    return _WHITESPACE_RE.sub(" ", cleaned).strip()


def check_query_security(question: str) -> SecurityCheckResult:
    """
    Validate and screen a user question before retrieval or LLM execution.
    """
    cleaned = sanitize_question(question)

    if not cleaned:
        return SecurityCheckResult(
            blocked=True,
            category="empty_query",
            answer="Please enter a question so TrustRAG can help you.",
            reason="Query is empty after sanitization.",
            sanitized_question="",
        )

    if len(cleaned) > MAX_QUERY_LENGTH:
        return SecurityCheckResult(
            blocked=True,
            category="input_too_long",
            answer=(
                f"Your question is too long ({len(cleaned)} characters). "
                f"Please keep it under {MAX_QUERY_LENGTH} characters and focus "
                "on one question at a time for faster, safer results."
            ),
            reason=f"Query exceeds maximum length of {MAX_QUERY_LENGTH}.",
            sanitized_question=cleaned[:MAX_QUERY_LENGTH],
        )

    for category, reason, answer, pattern in _SECURITY_RULES:
        if pattern.search(cleaned):
            return SecurityCheckResult(
                blocked=True,
                category=category,
                answer=answer,
                reason=reason,
                sanitized_question=cleaned,
            )

    return SecurityCheckResult(
        blocked=False,
        sanitized_question=cleaned,
    )


def _passes_luhn(digits: str) -> bool:
    """Validate whether a digit string passes the Luhn payment-card checksum."""
    total = 0
    reverse_digits = digits[::-1]
    for idx, ch in enumerate(reverse_digits):
        n = ord(ch) - ord("0")
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def _redact_card_numbers(text: str) -> Tuple[str, bool]:
    changed = False

    def _replace(match: re.Match[str]) -> str:
        nonlocal changed
        raw = match.group(0)
        digits = re.sub(r"\D", "", raw)
        if 13 <= len(digits) <= 16 and _passes_luhn(digits):
            changed = True
            return "[REDACTED_CARD]"
        return raw

    return _CARD_CANDIDATE_RE.sub(_replace, text), changed


_CANDIDATE_SECRET_RE = re.compile(
    r"(?:gsk_|sk-|AKIA|gh[pousr]_|bearer\s|api_key|secret_key|password|groq_api_key|openai_api_key|\d)",
    re.IGNORECASE,
)


def redact_sensitive_data(text: str) -> Tuple[str, bool]:
    """
    Redact accidental API keys, cloud/GitHub tokens, SSNs, Luhn-valid payment
    card numbers, or secret assignments from output text.

    Uses a fast-path marker scan to skip full regex sweeps on clean prose.

    Returns:
        (redacted_text, was_redacted)
    """
    if not text or not _CANDIDATE_SECRET_RE.search(text):
        return text, False

    redacted = text
    was_redacted = False

    for pattern, replacement in _REDACTION_PATTERNS:
        updated, count = pattern.subn(replacement, redacted)
        if count > 0:
            was_redacted = True
            redacted = updated

    if any(ch.isdigit() for ch in redacted):
        redacted, card_redacted = _redact_card_numbers(redacted)
        if card_redacted:
            was_redacted = True

    return redacted, was_redacted


def sanitize_context_chunk(text: str) -> Tuple[str, bool]:
    """
    Neutralize obvious indirect prompt-injection lines embedded inside
    retrieved document chunks before passing context to the LLM.

    Returns:
        (sanitized_text, had_injection)
    """
    if not text:
        return "", False

    sanitized, count = _CONTEXT_INJECTION_RE.subn(
        "[REDACTED_UNTRUSTED_INSTRUCTION]", text
    )
    return sanitized, count > 0


def sanitize_filename(filename: str) -> str:
    """
    Sanitize an uploaded filename to prevent path traversal and unsafe characters.

    Raises:
        ValueError: if the filename is invalid or does not end with .pdf.
    """
    if not filename:
        raise ValueError("Missing filename.")

    # Normalize Windows and POSIX separators before extracting basename.
    base = os.path.basename(filename.replace("\\", "/")).strip()
    base = base.replace("\x00", "")

    if not base or base in (".", ".."):
        raise ValueError(f"Invalid filename: {filename}")

    if not base.lower().endswith(".pdf"):
        raise ValueError(f"Unsupported file type: {base}. Only .pdf files are allowed.")

    stem, ext = os.path.splitext(base)
    if ext.lower() != ".pdf":
        raise ValueError(f"Invalid filename: {filename}")
    safe_stem = _SAFE_FILENAME_RE.sub("_", stem).strip(" ._")
    if not safe_stem:
        raise ValueError(f"Invalid filename: {filename}")

    # Keep filename length reasonable across filesystems.
    safe_stem = safe_stem[:120]
    return f"{safe_stem}{ext.lower()}"


def is_valid_pdf_header(header_bytes: bytes) -> bool:
    """Verify that uploaded file bytes begin with the PDF magic header (%PDF-)."""
    return bool(header_bytes) and header_bytes.startswith(b"%PDF-")
