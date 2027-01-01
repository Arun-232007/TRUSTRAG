// crypto.js
// -----------------------------------------------------------------------
// Client-side salted SHA-256 hashing helpers using Web Crypto API so
// demo accounts never store plaintext passwords in localStorage.
// NOTE: For production deployments, always authenticate on the backend
// using Argon2/bcrypt over HTTPS.
// -----------------------------------------------------------------------

const HEX_CHARS = "0123456789abcdef";

function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    out += HEX_CHARS[(b >> 4) & 0x0f] + HEX_CHARS[b & 0x0f];
  }
  return out;
}

export function generateSalt(lengthBytes = 16) {
  const bytes = new Uint8Array(lengthBytes);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure hashing is unavailable in this browser context.");
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

export function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
