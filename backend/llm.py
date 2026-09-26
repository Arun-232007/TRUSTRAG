"""
llm.py
------
Generates the final answer using a Llama-3 model.

Two backends are supported:

1. Groq (default, recommended for the hackathon)
   - Hosted, free-tier Llama-3 models, very fast inference.
   - Needs ONE API key: GROQ_API_KEY (get it free at https://console.groq.com/keys)
   - Set it in a .env file (see .env.example) -- never hardcode it.

2. Ollama (optional, fully offline, no API key at all)
   - Requires Ollama installed locally + `ollama pull llama3` run once.
   - Set USE_OLLAMA=true in .env to switch to this backend.

Either way, the calling code (rag.py) doesn't need to know which backend
is active -- it just calls LLM.generate(system_prompt, user_prompt).
"""

import os

from dotenv import load_dotenv

load_dotenv()

USE_OLLAMA = os.getenv("USE_OLLAMA", "false").lower() == "true"


class LLM:
    def __init__(self):
        self.use_ollama = USE_OLLAMA

        if self.use_ollama:
            self.model = os.getenv("OLLAMA_MODEL", "llama3")
            self.host = os.getenv("OLLAMA_HOST", "http://localhost:11434")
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

            self.client = Groq(api_key=api_key)
            self.model = os.getenv("LLM_MODEL", "llama-3.1-8b-instant")

    def generate(self, system_prompt: str, user_prompt: str, temperature: float = 0.1) -> str:
        if self.use_ollama:
            return self._generate_ollama(system_prompt, user_prompt, temperature)
        return self._generate_groq(system_prompt, user_prompt, temperature)

    def _generate_groq(self, system_prompt: str, user_prompt: str, temperature: float) -> str:
        response = self.client.chat.completions.create(
            model=self.model,
            temperature=temperature,
            max_tokens=1024,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        return response.choices[0].message.content.strip()

    def _generate_ollama(self, system_prompt: str, user_prompt: str, temperature: float) -> str:
        import requests

        resp = requests.post(
            f"{self.host}/api/chat",
            json={
                "model": self.model,
                "stream": False,
                "options": {"temperature": temperature},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            },
            timeout=120,
        )
        resp.raise_for_status()
        return resp.json()["message"]["content"].strip()


if __name__ == "__main__":
    llm = LLM()
    print(llm.generate("You are a helpful assistant.", "Say hello in 5 words."))
