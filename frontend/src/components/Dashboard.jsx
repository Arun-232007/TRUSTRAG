import { useEffect, useState } from "react";
import {
    MessageSquare,
    FileText,
    ShieldCheck,
    AlertTriangle,
    ArrowRight,
    Sparkles,
    Database,
    CheckCircle2,
} from "lucide-react";

import api from "../services/api";

function Dashboard({ role = "User", setActivePage, onAskQuestion }) {
    const isAdmin = role === "Admin";
    const [stats, setStats] = useState(null);

    useEffect(() => {
        let active = true;
        api.stats()
            .then((data) => {
                if (active) setStats(data);
            })
            .catch(() => {
                // Keep graceful placeholder counts when backend is offline.
            });
        return () => {
            active = false;
        };
    }, []);

    const displayName = isAdmin
        ? "Admin"
        : "End User";

    const quickQuestions = [
        "Can I write the exam with 68% attendance?",
        "Explain the current attendance policy.",
        "How does TrustRAG defend against prompt injection?",
        "Is my data private in TrustRAG?",
        "How should API keys and secrets be protected?",
        "How can I spot a phishing email?",
    ];

    const handleQuickQuestion = (q) => {
        if (onAskQuestion) {
            onAskQuestion(q);
        } else {
            setActivePage("chat");
        }
    };

    return (
        <div className="page">

            {/* PAGE HEADER */}

            <div
                className="page-heading"
                style={{
                    alignItems: "center",
                }}
            >

                <div>

                    <span className="eyebrow">
                        KNOWLEDGE COMMAND CENTER
                    </span>

                    <h1>
                        Good morning, {displayName}
                    </h1>

                    <p>
                        {isAdmin
                            ? "Monitor organizational knowledge and manage evidence-grounded insights."
                            : "Ask questions and get evidence-grounded answers from trusted organizational knowledge."}
                    </p>

                </div>

                <button
                    className="primary-button"
                    type="button"
                    onClick={() =>
                        setActivePage("chat")
                    }
                >
                    <MessageSquare size={17} />
                    Ask TrustRAG
                </button>

            </div>

            {/* HERO */}

            <div
                style={{
                    background:
                        "linear-gradient(135deg, #fff0f6, #fce7f0)",
                    border:
                        "1px solid var(--border)",
                    borderRadius: "20px",
                    padding: "28px",
                    marginBottom: "20px",
                    position: "relative",
                    overflow: "hidden",
                }}
            >

                <div
                    style={{
                        maxWidth: "650px",
                        position: "relative",
                        zIndex: 2,
                    }}
                >

                    <div
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "7px 10px",
                            borderRadius: "20px",
                            background: "white",
                            color: "var(--primary)",
                            fontSize: "10px",
                            fontWeight: 800,
                            letterSpacing: "0.05em",
                        }}
                    >
                        <Sparkles size={14} />
                        AI KNOWLEDGE ASSISTANT
                    </div>

                    <h2
                        style={{
                            fontSize: "30px",
                            lineHeight: 1.2,
                            margin: "18px 0 10px",
                            color: "var(--text)",
                        }}
                    >
                        Ask questions.
                        <br />
                        Get answers you can verify.
                    </h2>

                    <p
                        style={{
                            color: "var(--text-secondary)",
                            fontSize: "13px",
                            lineHeight: 1.7,
                            maxWidth: "570px",
                            marginBottom: "20px",
                        }}
                    >
                        TrustRAG retrieves relevant information from
                        organizational knowledge sources before generating
                        an answer and provides supporting evidence for
                        verification.
                    </p>

                    <button
                        className="primary-button"
                        type="button"
                        onClick={() =>
                            setActivePage("chat")
                        }
                    >
                        <MessageSquare size={17} />
                        Start asking
                        <ArrowRight size={16} />
                    </button>

                </div>

                <div
                    style={{
                        position: "absolute",
                        right: "35px",
                        top: "35px",
                        width: "170px",
                        height: "170px",
                        borderRadius: "50%",
                        background:
                            "rgba(217, 70, 122, 0.08)",
                    }}
                ></div>

            </div>

            {/* STATS */}

            <div className="stats-grid">

                <div className="stat-card">

                    <Database
                        size={19}
                        color="var(--primary)"
                    />

                    <strong>{stats ? stats.indexed_chunks : "—"}</strong>

                    <span>
                        Indexed Chunks
                    </span>

                </div>

                <div className="stat-card">

                    <FileText
                        size={19}
                        color="var(--primary)"
                    />

                    <strong>{stats ? stats.documents : "—"}</strong>

                    <span>
                        PDF Documents
                    </span>

                </div>

                <div className="stat-card">

                    <AlertTriangle
                        size={19}
                        color="var(--warning)"
                    />

                    <strong>{stats?.security?.blocked_count ?? 0}</strong>

                    <span>
                        Blocked Threats
                    </span>

                </div>

                <div className="stat-card">

                    <CheckCircle2
                        size={19}
                        color="var(--success)"
                    />

                    <strong>{stats ? stats.fast_replies : 27}</strong>

                    <span>
                        Fast Security &amp; Help Replies
                    </span>

                </div>

            </div>

            {/* QUICK QUESTIONS */}

            <div
                className="panel"
                style={{
                    marginBottom: "20px",
                }}
            >

                <div className="panel-heading">

                    <div>

                        <h2>
                            Quick Questions
                        </h2>

                        <p>
                            Try a question to explore the knowledge base.
                        </p>

                    </div>

                    <ShieldCheck
                        size={20}
                        color="var(--primary)"
                    />

                </div>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns:
                            "repeat(2, minmax(0, 1fr))",
                        gap: "10px",
                    }}
                >

                    {quickQuestions.map(
                        (question, index) => (
                            <button
                                key={index}
                                type="button"
                                onClick={() =>
                                    handleQuickQuestion(question)
                                }
                                style={{
                                    padding: "13px 14px",
                                    textAlign: "left",
                                    border:
                                        "1px solid var(--border)",
                                    borderRadius: "11px",
                                    background:
                                        "var(--primary-soft)",
                                    color: "var(--text-secondary)",
                                    cursor: "pointer",
                                    fontSize: "12px",
                                    lineHeight: 1.5,
                                }}
                            >
                                {question}
                            </button>
                        )
                    )}

                </div>

            </div>

            {/* ROLE INFORMATION */}

            <div className="panel">

                <div className="panel-heading">

                    <div>

                        <h2>
                            {isAdmin
                                ? "Administrator Workspace"
                                : "Your TrustRAG Workspace"}
                        </h2>

                        <p>
                            {isAdmin
                                ? "Manage organizational knowledge and monitor verification."
                                : "Ask questions and inspect the evidence behind answers."}
                        </p>

                    </div>

                </div>

                <div className="activity-list">

                    {isAdmin ? (
                        <>
                            <div className="activity-item">

                                <div className="activity-dot"></div>

                                <div>
                                    <strong>
                                        Knowledge management
                                    </strong>

                                    <span>
                                        Upload and manage official organizational
                                        documents from the Knowledge Base.
                                    </span>
                                </div>

                            </div>

                            <div className="activity-item">

                                <div className="activity-dot warning"></div>

                                <div>
                                    <strong>
                                        Conflict monitoring
                                    </strong>

                                    <span>
                                        Review conflicting or outdated information
                                        detected across documents.
                                    </span>
                                </div>

                            </div>
                        </>
                    ) : (
                        <>
                            <div className="activity-item">

                                <div className="activity-dot"></div>

                                <div>
                                    <strong>
                                        Ask TrustRAG
                                    </strong>

                                    <span>
                                        Ask questions about approved organizational
                                        knowledge and policies.
                                    </span>
                                </div>

                            </div>

                            <div className="activity-item">

                                <div className="activity-dot"></div>

                                <div>
                                    <strong>
                                        Verify every answer
                                    </strong>

                                    <span>
                                        Open the supporting document, page,
                                        section and version used for the answer.
                                    </span>
                                </div>

                            </div>
                        </>
                    )}

                </div>

            </div>

        </div>
    );
}

export default Dashboard;