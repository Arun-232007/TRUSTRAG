"""
audit_log.py
------------
Thread-safe, in-memory security and activity audit ring buffer for TrustRAG.

Privacy by design:
- Never stores raw user questions, secrets, or document excerpts.
- Hashes optional query references with SHA-256 (truncated to 12 hex chars)
  for correlation without exposing sensitive text.
"""

from __future__ import annotations

import hashlib
import threading
from collections import deque
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any, Deque, Dict, List, Optional


def hash_reference(value: str) -> str:
    """Return a short, non-reversible SHA-256 digest for audit correlation."""
    if not value:
        return ""
    return hashlib.sha256(value.encode("utf-8", errors="ignore")).hexdigest()[:12]


@dataclass(frozen=True)
class AuditEvent:
    timestamp: str
    event_type: str
    outcome: str  # "allowed" | "blocked" | "redacted" | "cached" | "error"
    detail: str = ""
    category: Optional[str] = None
    ref_hash: str = ""
    latency_ms: float = 0.0


class SecurityAuditLog:
    """Bounded in-memory ring buffer storing sanitized security events."""

    def __init__(self, max_events: int = 200):
        self.max_events = max(10, max_events)
        self._events: Deque[AuditEvent] = deque(maxlen=self.max_events)
        self._counts: Dict[str, int] = {}
        self._outcomes: Dict[str, int] = {}
        self._lock = threading.Lock()

    def record(
        self,
        event_type: str,
        outcome: str,
        detail: str = "",
        category: Optional[str] = None,
        raw_query: str = "",
        latency_ms: float = 0.0,
    ) -> AuditEvent:
        event = AuditEvent(
            timestamp=datetime.now(timezone.utc).isoformat(timespec="seconds"),
            event_type=event_type,
            outcome=outcome,
            detail=detail[:160],
            category=category,
            ref_hash=hash_reference(raw_query) if raw_query else "",
            latency_ms=round(max(0.0, float(latency_ms)), 2),
        )
        with self._lock:
            self._events.appendleft(event)
            self._counts[event_type] = self._counts.get(event_type, 0) + 1
            self._outcomes[outcome] = self._outcomes.get(outcome, 0) + 1
        return event

    def recent(self, limit: int = 25) -> List[Dict[str, Any]]:
        safe_limit = max(1, min(limit, self.max_events))
        with self._lock:
            items = list(self._events)[:safe_limit]
        return [asdict(ev) for ev in items]

    def summary(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "total_events": sum(self._counts.values()),
                "buffered_events": len(self._events),
                "by_type": dict(self._counts),
                "by_outcome": dict(self._outcomes),
                "blocked_count": self._outcomes.get("blocked", 0),
                "redacted_count": self._outcomes.get("redacted", 0),
            }

    def clear(self) -> None:
        with self._lock:
            self._events.clear()
            self._counts.clear()
            self._outcomes.clear()
