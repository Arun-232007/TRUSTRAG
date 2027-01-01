// storage.js
// -----------------------------------------------------------------------
// Safe JSON localStorage helpers for persisted Query History & Settings.
// -----------------------------------------------------------------------

const HISTORY_KEY = "trustrag_query_history";
const SETTINGS_KEY = "trustrag_settings";
const MAX_HISTORY_ITEMS = 50;

export const DEFAULT_SETTINGS = {
  evidenceRequired: true,
  conflictDetection: true,
  versionAwareness: true,
  showFastReplies: true,
  showLatency: true,
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getHistoryEntries() {
  const items = readJson(HISTORY_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function addHistoryEntry({
  question,
  grounded,
  responseType = "rag",
  cached = false,
  sourceCount = 0,
  latencyMs = null,
  securityFlag = null,
}) {
  if (!question || !question.trim()) return getHistoryEntries();
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    question: question.trim(),
    grounded: Boolean(grounded),
    responseType,
    cached: Boolean(cached),
    sourceCount: Number(sourceCount) || 0,
    latencyMs: typeof latencyMs === "number" ? latencyMs : null,
    securityFlag: securityFlag || null,
    timestamp: new Date().toISOString(),
  };
  const next = [entry, ...getHistoryEntries()].slice(0, MAX_HISTORY_ITEMS);
  writeJson(HISTORY_KEY, next);
  return next;
}

export function clearHistoryEntries() {
  writeJson(HISTORY_KEY, []);
  return [];
}

export function getSettings() {
  const saved = readJson(SETTINGS_KEY, {});
  return { ...DEFAULT_SETTINGS, ...(saved && typeof saved === "object" ? saved : {}) };
}

export function saveSettings(partial) {
  const next = { ...getSettings(), ...partial };
  writeJson(SETTINGS_KEY, next);
  return next;
}
