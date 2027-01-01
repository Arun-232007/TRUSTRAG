import { useCallback, useEffect, useState } from "react";
import {
    ShieldCheck,
    ShieldAlert,
    Lock,
    RefreshCw,
    Trash2,
    CheckCircle2,
    AlertTriangle,
    Activity,
    Zap,
} from "lucide-react";

import api from "../services/api";

const GUARDRAILS = [
    {
        name: "Prompt-injection screening",
        detail: "Blocks instruction overrides, jailbreaks, and system-prompt extraction before calling the LLM.",
    },
    {
        name: "Indirect PDF injection sanitizer",
        detail: "Neutralizes embedded untrusted instructions inside retrieved document chunks.",
    },
    {
        name: "Output secret & PII redaction",
        detail: "Masks Groq/OpenAI/AWS/GitHub tokens, bearer strings, SSNs, and Luhn-valid card numbers.",
    },
    {
        name: "Upload validation & path safety",
        detail: "Sanitizes filenames, enforces .pdf extension, verifies %PDF- header, and caps files at 20 MB.",
    },
    {
        name: "Rate limiting & HTTP headers",
        detail: "Applies sliding-window throttling, CSP, X-Frame-Options, nosniff, and no-store cache headers.",
    },
    {
        name: "Privacy-preserving audit log",
        detail: "Logs SHA-256 query reference hashes only—never raw questions, secrets, or document excerpts.",
    },
];

function SecurityCenter() {
    const [summary, setSummary] = useState(null);
    const [events, setEvents] = useState([]);
    const [cacheStats, setCacheStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [statusMsg, setStatusMsg] = useState("");

    const loadAudit = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [auditData, statsData] = await Promise.all([
                api.securityAudit(25),
                api.stats(),
            ]);
            setSummary(auditData?.summary || null);
            setEvents(Array.isArray(auditData?.events) ? auditData.events : []);
            setCacheStats(statsData?.cache || null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAudit();
    }, [loadAudit]);

    const handleClearCache = async () => {
        setStatusMsg("");
        setError("");
        try {
            const res = await api.clearCache();
            setStatusMsg(`Cleared ${res?.cleared ?? 0} cached response(s).`);
            await loadAudit();
        } catch (err) {
            setError(err.message);
        }
    };

    const outcomeColor = (outcome) => {
        if (outcome === "blocked") return "#e11d48";
        if (outcome === "redacted") return "#d97706";
        if (outcome === "cached") return "#0369a1";
        if (outcome === "error") return "#b91c1c";
        return "#16a34a";
    };

    return (
        <div className="page">
            <div className="page-heading" style={{ alignItems: "center" }}>
                <div>
                    <span className="eyebrow">SECURITY &amp; GOVERNANCE</span>
                    <h1>Security Center</h1>
                    <p>
                        Monitor active guardrails, sanitized audit events, and cache safety controls.
                    </p>
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <button
                        type="button"
                        className="chat-mode"
                        onClick={loadAudit}
                        disabled={loading}
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        className="primary-button"
                        onClick={handleClearCache}
                    >
                        <Trash2 size={15} />
                        Clear Query Cache
                    </button>
                </div>
            </div>

            {error && (
                <div className="verification-notice" style={{ marginBottom: "18px" }}>
                    <AlertTriangle size={18} />
                    <div>
                        <strong>Could not load live security metrics</strong>
                        <span>{error}</span>
                    </div>
                </div>
            )}

            {statusMsg && (
                <div
                    style={{
                        marginBottom: "18px",
                        padding: "12px 16px",
                        borderRadius: "12px",
                        background: "var(--success-light)",
                        border: "1px solid #c9eadc",
                        color: "var(--success)",
                        fontSize: "13px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                    }}
                >
                    <CheckCircle2 size={17} />
                    {statusMsg}
                </div>
            )}

            <div className="stats-grid" style={{ marginBottom: "20px" }}>
                <div className="stat-card">
                    <Activity size={19} color="var(--primary)" />
                    <strong>{summary?.total_events ?? 0}</strong>
                    <span>Total Audit Events</span>
                </div>

                <div className="stat-card">
                    <ShieldAlert size={19} color="var(--danger)" />
                    <strong>{summary?.blocked_count ?? 0}</strong>
                    <span>Blocked Threats</span>
                </div>

                <div className="stat-card">
                    <Lock size={19} color="var(--warning)" />
                    <strong>{summary?.redacted_count ?? 0}</strong>
                    <span>Redacted Outputs</span>
                </div>

                <div className="stat-card">
                    <Zap size={19} color="var(--success)" />
                    <strong>{cacheStats ? `${cacheStats.hit_rate_pct}%` : "0%"}</strong>
                    <span>Cache Hit Rate</span>
                </div>
            </div>

            <div className="panel" style={{ marginBottom: "20px" }}>
                <div className="panel-heading">
                    <div>
                        <h2>Active Security Guardrails</h2>
                        <p>Layered protections running across retrieval, generation, and API routes.</p>
                    </div>
                    <ShieldCheck size={20} color="var(--primary)" />
                </div>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                        gap: "12px",
                    }}
                >
                    {GUARDRAILS.map((item) => (
                        <div
                            key={item.name}
                            style={{
                                padding: "14px 16px",
                                borderRadius: "12px",
                                border: "1px solid var(--border-light)",
                                background: "var(--primary-soft)",
                            }}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    marginBottom: "6px",
                                    color: "var(--text)",
                                    fontSize: "13px",
                                    fontWeight: 700,
                                }}
                            >
                                <CheckCircle2 size={15} color="var(--success)" />
                                {item.name}
                            </div>
                            <p style={{ margin: 0, fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                                {item.detail}
                            </p>
                        </div>
                    ))}
                </div>
            </div>

            <div className="panel">
                <div className="panel-heading">
                    <div>
                        <h2>Recent Sanitized Audit Log</h2>
                        <p>Newest 25 events (query text is hashed with SHA-256 and never stored in plaintext).</p>
                    </div>
                </div>

                {loading ? (
                    <p style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                        Loading audit events...
                    </p>
                ) : events.length === 0 ? (
                    <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                        No audit events recorded yet. Ask a question in TrustRAG to populate the log.
                    </p>
                ) : (
                    <div className="audit-table-wrap">
                        <table className="audit-table">
                            <thead>
                                <tr>
                                    <th>Time (UTC)</th>
                                    <th>Event</th>
                                    <th>Outcome</th>
                                    <th>Detail</th>
                                    <th>Ref Hash</th>
                                    <th>Latency</th>
                                </tr>
                            </thead>
                            <tbody>
                                {events.map((ev, idx) => (
                                    <tr key={`${ev.timestamp}-${ev.ref_hash}-${idx}`}>
                                        <td>{ev.timestamp?.replace("T", " ").slice(0, 19)}</td>
                                        <td><strong>{ev.event_type}</strong></td>
                                        <td>
                                            <span
                                                style={{
                                                    color: outcomeColor(ev.outcome),
                                                    fontWeight: 700,
                                                    fontSize: "11px",
                                                    textTransform: "uppercase",
                                                }}
                                            >
                                                {ev.outcome}
                                            </span>
                                        </td>
                                        <td>{ev.detail || "—"}</td>
                                        <td><code>{ev.ref_hash || "—"}</code></td>
                                        <td>{typeof ev.latency_ms === "number" ? `${ev.latency_ms.toFixed(1)} ms` : "—"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

export default SecurityCenter;
