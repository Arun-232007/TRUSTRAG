import { useMemo, useState } from "react";
import {
    MessageSquare,
    ShieldCheck,
    ShieldAlert,
    Zap,
    ChevronRight,
    Search,
    Trash2,
} from "lucide-react";

import { clearHistoryEntries, getHistoryEntries } from "../utils/storage";

function formatRelative(iso) {
    if (!iso) return "Just now";
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
    return `${Math.floor(diffSec / 86400)} day(s) ago`;
}

function QueryHistory({ onAskQuestion }) {
    const [entries, setEntries] = useState(() => getHistoryEntries());
    const [search, setSearch] = useState("");

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return entries;
        return entries.filter((item) => item.question.toLowerCase().includes(q));
    }, [entries, search]);

    const stats = useMemo(() => {
        const total = entries.length;
        const backed = entries.filter((e) => e.grounded).length;
        const blocked = entries.filter((e) => e.responseType === "security_block").length;
        const pct = total ? Math.round((backed / total) * 100) : 0;
        return { total, pct, blocked };
    }, [entries]);

    const handleClear = () => {
        setEntries(clearHistoryEntries());
    };

    const renderBadge = (item) => {
        if (item.responseType === "security_block") {
            return (
                <div className="history-evidence partial">
                    <ShieldAlert size={13} />
                    Security Guard · {item.securityFlag?.replaceAll("_", " ") || "blocked"}
                </div>
            );
        }
        if (item.responseType === "fast_reply") {
            return (
                <div className="history-evidence">
                    <Zap size={13} />
                    Fast Reply · Instant
                </div>
            );
        }
        return (
            <div className={item.grounded ? "history-evidence" : "history-evidence partial"}>
                <ShieldCheck size={13} />
                {item.cached ? "Cached · " : ""}
                {item.grounded
                    ? `Strong evidence · ${item.sourceCount} source(s)`
                    : "No evidence found"}
            </div>
        );
    };

    return (
        <div className="page">
            <div className="page-heading" style={{ alignItems: "center" }}>
                <div>
                    <span className="eyebrow">KNOWLEDGE ACTIVITY</span>
                    <h1>Query History</h1>
                    <p>
                        Review your recent questions, response types, and re-run any query in one click.
                    </p>
                </div>

                {entries.length > 0 && (
                    <button type="button" className="chat-mode" onClick={handleClear}>
                        <Trash2 size={15} />
                        Clear History
                    </button>
                )}
            </div>

            <div className="history-summary">
                <div>
                    <strong>{stats.total}</strong>
                    <span>Saved queries</span>
                </div>

                <div>
                    <strong>{stats.pct}%</strong>
                    <span>Evidence-backed / verified</span>
                </div>

                <div>
                    <strong>{stats.blocked}</strong>
                    <span>Blocked by Security Guard</span>
                </div>
            </div>

            {entries.length > 0 && (
                <div
                    style={{
                        maxWidth: "360px",
                        height: "42px",
                        border: "1px solid var(--border)",
                        borderRadius: "11px",
                        display: "flex",
                        alignItems: "center",
                        gap: "9px",
                        padding: "0 13px",
                        background: "var(--surface)",
                        marginBottom: "18px",
                    }}
                >
                    <Search size={16} style={{ color: "var(--text-muted)" }} />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Filter query history..."
                        style={{
                            border: "none",
                            outline: "none",
                            width: "100%",
                            fontSize: "13px",
                            background: "transparent",
                            color: "var(--text)",
                        }}
                    />
                </div>
            )}

            <div className="history-page-list">
                {filtered.length === 0 ? (
                    <div className="panel" style={{ textAlign: "center", padding: "40px 20px" }}>
                        <MessageSquare size={28} style={{ color: "var(--primary)", marginBottom: "10px" }} />
                        <strong style={{ display: "block", marginBottom: "4px" }}>
                            {entries.length === 0 ? "No queries recorded yet" : "No matching queries"}
                        </strong>
                        <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
                            {entries.length === 0
                                ? "Ask a question in Ask TrustRAG and it will appear here automatically."
                                : "Try a different filter term."}
                        </span>
                    </div>
                ) : (
                    filtered.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className="history-page-item"
                            onClick={() => onAskQuestion && onAskQuestion(item.question)}
                            style={{ width: "100%", textAlign: "left", cursor: "pointer" }}
                        >
                            <div className="history-question-icon">
                                <MessageSquare size={17} />
                            </div>

                            <div className="history-question">
                                <strong>{item.question}</strong>
                                <span>
                                    {formatRelative(item.timestamp)}
                                    {typeof item.latencyMs === "number"
                                        ? ` · ${item.latencyMs.toFixed(1)} ms`
                                        : ""}
                                </span>
                                {renderBadge(item)}
                            </div>

                            <ChevronRight size={17} />
                        </button>
                    ))
                )}
            </div>
        </div>
    );
}

export default QueryHistory;
