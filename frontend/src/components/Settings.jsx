import { useEffect, useState } from "react";
import {
    Bell,
    Shield,
    Database,
    Sparkles,
    CheckCircle2,
    AlertTriangle,
} from "lucide-react";

import api from "../services/api";
import { getSettings, saveSettings } from "../utils/storage";

function SettingsPage({ role = "User" }) {
    const [prefs, setPrefs] = useState(() => getSettings());
    const [health, setHealth] = useState(null);
    const [stats, setStats] = useState(null);
    const [backendOk, setBackendOk] = useState(null);
    const [activeTab, setActiveTab] = useState("ai");

    useEffect(() => {
        let active = true;
        Promise.all([api.health(), api.stats()])
            .then(([h, s]) => {
                if (!active) return;
                setHealth(h);
                setStats(s);
                setBackendOk(true);
            })
            .catch(() => {
                if (active) setBackendOk(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const togglePref = (key) => {
        const updated = saveSettings({ [key]: !prefs[key] });
        setPrefs(updated);
    };

    const toggleRows = [
        {
            key: "evidenceRequired",
            title: "Evidence required",
            description: "Only display grounded answers when supporting document evidence exists.",
        },
        {
            key: "conflictDetection",
            title: "Conflict detection",
            description: "Highlight conflicting policy statements instead of silently picking one.",
        },
        {
            key: "versionAwareness",
            title: "Version awareness",
            description: "Prefer the latest effective document version when reviewing sources.",
        },
        {
            key: "showFastReplies",
            title: "Show fast security & help chips",
            description: "Display one-click instant reply buttons on the Ask TrustRAG screen.",
        },
        {
            key: "showLatency",
            title: "Show response latency badge",
            description: "Display millisecond timings on Fast Reply, Cached, and RAG responses.",
        },
    ];

    return (
        <div className="page">
            <div className="page-heading">
                <div>
                    <span className="eyebrow">SYSTEM</span>
                    <h1>Settings</h1>
                    <p>Configure your TrustRAG workspace preferences and inspect live status.</p>
                </div>
            </div>

            <div className="settings-layout">
                <section className="settings-menu">
                    <div className="settings-menu-title">SETTINGS</div>

                    {[
                        { id: "ai", label: "AI & Responses", icon: Sparkles },
                        { id: "security", label: "Security", icon: Shield },
                        { id: "storage", label: "Knowledge Storage", icon: Database },
                        { id: "notifications", label: "Notifications", icon: Bell },
                    ].map((item) => {
                        const Icon = item.icon;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                className={
                                    activeTab === item.id
                                        ? "settings-menu-item active"
                                        : "settings-menu-item"
                                }
                                onClick={() => setActiveTab(item.id)}
                            >
                                <Icon size={17} />
                                {item.label}
                            </button>
                        );
                    })}
                </section>

                <section className="settings-content">
                    <div className="settings-card">
                        <div className="settings-card-heading">
                            <div>
                                <h3>AI &amp; UI Preferences</h3>
                                <p>Saved automatically in your browser for this workspace ({role}).</p>
                            </div>
                            <div className="settings-icon">
                                <Sparkles size={19} />
                            </div>
                        </div>

                        {toggleRows.map((row) => (
                            <div className="setting-row" key={row.key}>
                                <div>
                                    <strong>{row.title}</strong>
                                    <span>{row.description}</span>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={Boolean(prefs[row.key])}
                                    aria-label={row.title}
                                    onClick={() => togglePref(row.key)}
                                    className={prefs[row.key] ? "toggle active" : "toggle"}
                                    style={{ cursor: "pointer" }}
                                >
                                    <div></div>
                                </button>
                            </div>
                        ))}
                    </div>

                    <div className="settings-card">
                        <div className="settings-card-heading">
                            <div>
                                <h3>Live Backend Status</h3>
                                <p>Non-secret runtime diagnostics from your TrustRAG API.</p>
                            </div>
                        </div>

                        <div className="system-status">
                            <div>
                                {backendOk === false ? (
                                    <AlertTriangle size={18} style={{ color: "var(--warning)" }} />
                                ) : (
                                    <CheckCircle2 size={18} />
                                )}
                                API connection
                                <strong>
                                    {backendOk === null
                                        ? "Checking..."
                                        : backendOk
                                          ? "Online"
                                          : "Offline"}
                                </strong>
                            </div>

                            <div>
                                <CheckCircle2 size={18} />
                                Vector index
                                <strong>
                                    {health?.index_loaded ? "Loaded" : "Standby"}
                                </strong>
                            </div>

                            <div>
                                <CheckCircle2 size={18} />
                                Indexed chunks
                                <strong>{stats?.indexed_chunks ?? "—"}</strong>
                            </div>

                            <div>
                                <CheckCircle2 size={18} />
                                LLM backend
                                <strong>{health?.llm_backend || "—"}</strong>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}

export default SettingsPage;
