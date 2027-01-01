"""
llm.py
------
Generates the final answer using a Llama-3 (or Groq-hosted) model.

Two backends are supported:

1. Groq (default, recommended for the hackathon)
   - Hosted, free-tier models with fast inference.
   - Needs ONE API key: GROQ_API_KEY (get it free at https://console.groq.com/keys)
   - Set it in a .env file (see .env.example) -- never hardcode it.

2. Ollama (optional, fully offline, no API key at all)
   - Requires Ollama installed locally + `ollama pull llama3` run once.
   - Set USE_OLLAMA=true in .env to switch to this backend.

Security & reliability features:
- Validates Ollama host URL scheme (http/https only).
- Enforces configurable request timeouts and bounded retries for transient errors.
- Validates temperature and handles empty model responses cleanly.
- Exposes non-secret provider metadata via `info()`.
"""

import os
import time
from typing import Dict
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv()

USE_OLLAMA = os.getenv("USE_OLLAMA", "false").lower() == "true"
DEFAULT_TIMEOUT = float(os.getenv("LLM_TIMEOUT_SECONDS", "45"))
DEFAULT_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "1024"))
DEFAULT_MAX_RETRIES = int(os.getenv("LLM_MAX_RETRIES", "2"))


def validate_ollama_host(host: str) -> str:
    """Ensure the configured Ollama URL uses an http/https scheme and hostname."""
    cleaned = (host or "").strip().rstrip("/")
    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError(
            f"Invalid OLLAMA_HOST '{host}'. Expected an http:// or https:// URL."
        )
    return cleaned


class LLM:
    def __init__(self):
        self.use_ollama = USE_OLLAMA
        self.timeout = max(5.0, DEFAULT_TIMEOUT)
        self.max_tokens = max(64, DEFAULT_MAX_TOKENS)
        self.max_retries = max(0, min(DEFAULT_MAX_RETRIES, 4))

        if self.use_ollama:
            import requests

            self.model = os.getenv("OLLAMA_MODEL", "llama3")
            self.host = validate_ollama_host(
                os.getenv("OLLAMA_HOST", "http://localhost:11434")
            )
            self.client = None
            # Reuse HTTP keep-alive connections for faster repeated local calls
            self._session = requests.Session()
        else:
            api_key = os.getenv("GROQ_API_KEY")
            if not api_key or api_key == "your_groq_api_key_here":
                raise RuntimeError(
                    "GROQ_API_KEY is not set.\n"
                    "1. Get a free key at https://console.groq.com/keys\n"
                    "2. Copy .env.example to .env\n"
                    "3. Paste your key into GROQ_API_KEY=...\n"
                    "(Or set USE_OLLAMA=true in .env to run fully offline instead.)"
                )
            from groq import Groq

            self.client = Groq(api_key=api_key, timeout=self.timeout)
            self.model = os.getenv("LLM_MODEL", "llama-3.1-8b-instant")
            self._session = None

    def info(self) -> Dict[str, str]:
        """Return safe, non-secret runtime metadata about the active LLM backend."""
        return {
            "backend": "ollama" if self.use_ollama else "groq",
            "model": self.model,
        }

    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.1,
    ) -> str:
        safe_temp = max(0.0, min(float(temperature), 1.5))
        last_error: Exception | None = None

        for attempt in range(self.max_retries + 1):
            try:
                if self.use_ollama:
                    return self._generate_ollama(system_prompt, user_prompt, safe_temp)
                return self._generate_groq(system_prompt, user_prompt, safe_temp)
            except Exception as exc:
                last_error = exc
                if attempt >= self.max_retries or not _is_retryable_error(exc):
                    break
                # Brief linear backoff for transient rate limits or 5xx responses
                time.sleep(0.5 * (attempt + 1))

        raise RuntimeError(f"LLM generation failed: {type(last_error).__name__}") from last_error

    def _generate_groq(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
    ) -> str:
        response = self.client.chat.completions.create(
            model=self.model,
            temperature=temperature,
            max_tokens=self.max_tokens,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        choices = getattr(response, "choices", None) or []
        if not choices or not getattr(choices[0].message, "content", None):
            raise ValueError("LLM returned an empty response.")
        return choices[0].message.content.strip()

    def _generate_ollama(
        self,
        system_prompt: str,
        user_prompt: str,
        temperature: float,
    ) -> str:
        session = getattr(self, "_session", None)
        if session is None:
            import requests

            session = requests.Session()
            self._session = session

        resp = session.post(
            f"{self.host}/api/chat",
            json={
                "model": self.model,
                "stream": False,
                "options": {
                    "temperature": temperature,
                    "num_predict": self.max_tokens,
                },
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            },
            timeout=self.timeout,
        )
        resp.raise_for_status()
        data = resp.json()
        content = ((data or {}).get("message") or {}).get("content", "")
        if not content or not str(content).strip():
            raise ValueError("Ollama returned an empty response.")
        return str(content).strip()


def _is_retryable_error(exc: Exception) -> bool:
    """Identify transient rate-limit, timeout, or 5xx errors worth retrying."""
    status = getattr(exc, "status_code", None)
    if status in (429, 500, 502, 503, 504):
        return True
    name = type(exc).__name__.lower()
    return any(tok in name for tok in ("timeout", "ratelimit", "connection"))


if __name__ == "__main__":
    llm = LLM()
    print(llm.generate("You are a helpful assistant.", "Say hello in 5 words."))
