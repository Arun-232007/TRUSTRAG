"""
rate_limit.py
-------------
Lightweight, thread-safe in-memory sliding-window rate limiter for TrustRAG.

Helps protect `/query`, `/upload`, and `/rebuild` from accidental request
bursts or basic denial-of-service abuse without requiring Redis or external
services.
"""

from __future__ import annotations

import math
import threading
import time
from collections import deque
from typing import Deque, Dict, Tuple


class SlidingWindowRateLimiter:
    """Per-client sliding-window request limiter."""

    def __init__(self, max_requests: int = 30, window_seconds: float = 60.0):
        if max_requests <= 0:
            raise ValueError("max_requests must be greater than 0.")
        if window_seconds <= 0:
            raise ValueError("window_seconds must be greater than 0.")

        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, client_key: str) -> Tuple[bool, int]:
        """
        Record a request attempt for `client_key`.

        Returns:
            (allowed, retry_after_seconds)
        """
        key = client_key or "unknown"
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            bucket = self._hits.get(key)
            if bucket is None:
                bucket = deque()
                self._hits[key] = bucket

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                retry_after = max(1, math.ceil(bucket[0] + self.window_seconds - now))
                return False, retry_after

            bucket.append(now)

            # Prune idle keys occasionally to keep memory bounded
            if len(self._hits) > 1024:
                stale = [
                    k for k, q in self._hits.items()
                    if not q or q[-1] <= cutoff
                ]
                for k in stale:
                    del self._hits[k]

            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()
