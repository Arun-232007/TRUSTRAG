import { useCallback, useEffect, useMemo, useState } from "react";

import {
    Search,
    Sparkles,
    ShieldCheck,
    FileText,
    CheckCircle2,
    AlertTriangle,
    X,
    ExternalLink,
    Clock3,
    Database,
    GitCompare,
    Zap,
} from "lucide-react";

import api from "../services/api";
import Answer from "./Answer";
import { addHistoryEntry, getSettings } from "../utils/storage";

const DEFAULT_QUICK_REPLIES = [
    {
        id: "sec_prompt_injection",
        category: "security",
        label: "Prompt injection defense",
        prompt: "How does TrustRAG defend against prompt injection?",
    },
    {
        id: "sec_data_privacy",
        category: "security",
        label: "Data privacy & offline mode",
        prompt: "Is my data private in TrustRAG?",
    },
    {
        id: "sec_api_key_safety",
        category: "security",
        label: "API key & secret hygiene",
        prompt: "How should API keys and secrets be protected?",
    },
    {
        id: "sec_phishing_safety",
        category: "security",
        label: "Spot phishing & scams",
        prompt: "How can I spot a phishing email?",
    },
    {
        id: "sec_password_hygiene",
        category: "security",
        label: "Strong password hygiene",
        prompt: "What makes a strong password?",
    },
    {
        id: "sec_upload_safety",
        category: "security",
        label: "Upload security checks",
        prompt: "Are uploaded PDFs checked for security?",
    },
];

function Chat({ initialQuestion = "", onInitialQuestionConsumed }) {
    const [question, setQuestion] = useState("");
    const [submittedQuestion, setSubmittedQuestion] = useState("");
    const [loading, setLoading] = useState(false);
    const [showAnswer, setShowAnswer] = useState(false);
    const [selectedEvidence, setSelectedEvidence] =
        useState(null);
    const [mode, setMode] = useState("Direct Answer");

    // Real backend response state (replaces the old hardcoded mock data)
    const [answerText, setAnswerText] = useState("");
    const [grounded, setGrounded] = useState(true);
    const [responseType, setResponseType] = useState("rag");
    const [cached, setCached] = useState(false);
    const [latencyMs, setLatencyMs] = useState(null);
    const [securityFlag, setSecurityFlag] = useState(null);
    const [sources, setSources] = useState([]);
    const [error, setError] = useState("");
    const [quickReplies, setQuickReplies] = useState(DEFAULT_QUICK_REPLIES);
    const [quickCategory, setQuickCategory] = useState("all");
    const prefs = useMemo(() => getSettings(), []);

    useEffect(() => {
        if (!selectedEvidence) return undefined;
        const onKeyDown = (event) => {
            if (event.key === "Escape") setSelectedEvidence(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [selectedEvidence]);

    useEffect(() => {
        let active = true;
        api.quickReplies()
            .then((data) => {
                if (active && Array.isArray(data?.quick_replies) && data.quick_replies.length > 0) {
                    setQuickReplies(data.quick_replies);
                }
            })
            .catch(() => {
                // Keep built-in fallback quick replies if backend is offline.
            });
        return () => {
            active = false;
        };
    }, []);

    const suggestions = [
        "Can I write the exam with 68% attendance?",
        "Explain the current attendance policy.",
        "Compare the latest and previous exam regulations.",
        "What documents support this decision?",
    ];

    const askQuestion = async (overrideQuestion) => {
        const textToAsk =
            typeof overrideQuestion === "string"
                ? overrideQuestion.trim()
                : question.trim();

        if (!textToAsk) return;

        setQuestion(textToAsk);
        setSubmittedQuestion(textToAsk);
        setShowAnswer(false);
        setSelectedEvidence(null);
        setError("");
        setLoading(true);

        try {
            const result = await api.query(textToAsk);

            setAnswerText(result.answer);
            setGrounded(result.grounded);
            setResponseType(result.response_type || "rag");
            setCached(Boolean(result.cached));
            setLatencyMs(
                typeof result.latency_ms === "number" ? result.latency_ms : null
            );
            setSecurityFlag(result.security_flag || null);

            // Map backend {source, page, score, text} -> the shape this UI renders
            setSources(
                (result.sources || []).map((s) => ({
                    title: s.source,
                    page: `Page ${s.page}`,
                    section: `Relevance ${(s.score * 100).toFixed(0)}%`,
                    version: "",
                    evidence: s.text,
                }))
            );

            setShowAnswer(true);

            addHistoryEntry({
                question: textToAsk,
                grounded: result.grounded,
                responseType: result.response_type || "rag",
                cached: Boolean(result.cached),
                sourceCount: (result.sources || []).length,
                latencyMs: typeof result.latency_ms === "number" ? result.latency_ms : null,
                securityFlag: result.security_flag || null,
            });
        } catch (err) {
            setError(err.message);
            setShowAnswer(false);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (initialQuestion && initialQuestion.trim()) {
            const q = initialQuestion.trim();
            if (onInitialQuestionConsumed) {
                onInitialQuestionConsumed();
            }
            askQuestion(q);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialQuestion]);

    const visibleQuickReplies = useMemo(
        () =>
            quickReplies.filter(
                (item) =>
                    quickCategory === "all" || item.category === quickCategory
            ),
        [quickReplies, quickCategory]
    );

    const useSuggestion = useCallback((value) => {
        setQuestion(value);
    }, []);

    const sendQuickReply = (prompt) => {
        askQuestion(prompt);
    };

    const clearQuestion = () => {
        setQuestion("");
        setSubmittedQuestion("");
        setShowAnswer(false);
        setSelectedEvidence(null);
        setResponseType("rag");
        setCached(false);
        setLatencyMs(null);
        setSecurityFlag(null);
        setError("");
    };

    return (
        <div className="chat-page">

            {/* HEADER */}

            <div className="chat-heading">

                <div>
                    <span className="eyebrow">
                        AI KNOWLEDGE ASSISTANT
                    </span>

                    <h1>Ask TrustRAG</h1>

                    <p>
                        Ask questions across organizational knowledge and
                        verify every important answer with evidence.
                    </p>
                </div>

            </div>

            {/* MODE SELECTOR */}

            <div className="chat-modes">

                {[
                    {
                        label: "Direct Answer",
                        icon: Sparkles,
                    },
                    {
                        label: "Explain Policy",
                        icon: FileText,
                    },
                    {
                        label: "Compare Policies",
                        icon: GitCompare,
                    },
                    {
                        label: "Check Eligibility",
                        icon: CheckCircle2,
                    },
                ].map((item) => {
                    const Icon = item.icon;

                    return (
                        <button
                            key={item.label}
                            type="button"
                            className={
                                mode === item.label
                                    ? "chat-mode active"
                                    : "chat-mode"
                            }
                            onClick={() => setMode(item.label)}
                        >
                            <Icon size={15} />
                            {item.label}
                        </button>
                    );
                })}

            </div>

            {/* QUESTION AREA */}

            {!showAnswer && !loading && (
                <div className="chat-empty-state">

                    <div className="chat-sparkle">
                        <Sparkles size={27} />
                    </div>

                    <h2>
                        What would you like to know?
                    </h2>

                    <p>
                        TrustRAG retrieves relevant documents, checks
                        versions and generates an evidence-grounded
                        response.
                    </p>

                    <div className="suggestion-grid">

                        {suggestions.map((item) => (
                            <button
                                key={item}
                                type="button"
                                className="suggestion-card"
                                onClick={() => useSuggestion(item)}
                            >
                                <span>{item}</span>
                                <ExternalLink size={14} />
                            </button>
                        ))}

                    </div>

                    {prefs.showFastReplies && (
                    <div style={{ marginTop: "20px", width: "100%" }}>
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "10px",
                                flexWrap: "wrap",
                                marginBottom: "10px",
                            }}
                        >
                            <span
                                className="eyebrow"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    marginBottom: 0,
                                }}
                            >
                                <Zap size={13} />
                                FAST SECURITY &amp; HELP REPLIES
                            </span>

                            {[
                                { id: "all", label: "All" },
                                { id: "security", label: "Security" },
                                { id: "help", label: "Help" },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setQuickCategory(tab.id)}
                                    style={{
                                        padding: "3px 10px",
                                        borderRadius: "999px",
                                        fontSize: "11px",
                                        fontWeight: 600,
                                        cursor: "pointer",
                                        border: "1px solid var(--border)",
                                        background:
                                            quickCategory === tab.id
                                                ? "var(--primary)"
                                                : "var(--surface)",
                                        color:
                                            quickCategory === tab.id
                                                ? "#ffffff"
                                                : "var(--text-secondary)",
                                    }}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div
                            style={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "center",
                                gap: "8px",
                            }}
                        >
                            {visibleQuickReplies.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className="chat-mode"
                                        onClick={() => sendQuickReply(item.prompt)}
                                        title={item.prompt}
                                    >
                                        {item.category === "security" ? (
                                            <ShieldCheck size={14} />
                                        ) : (
                                            <Zap size={14} />
                                        )}
                                        {item.label}
                                    </button>
                                ))}
                        </div>
                    </div>
                    )}

                </div>
            )}

            {/* INPUT */}

            <div className="chat-input-area">

                <div className="chat-input-box">

                    <Search size={19} />

                    <input
                        value={question}
                        onChange={(e) =>
                            setQuestion(e.target.value)
                        }
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                askQuestion();
                            }
                        }}
                        placeholder="Ask a question about your organization's knowledge..."
                    />

                    {question && (
                        <button
                            type="button"
                            className="clear-question"
                            onClick={clearQuestion}
                        >
                            <X size={16} />
                        </button>
                    )}

                    <button
                        type="button"
                        className="ask-button"
                        onClick={() => askQuestion()}
                        disabled={!question.trim() || loading}
                    >
                        Ask
                    </button>

                </div>

                <div className="chat-capabilities">

                    <span>
                        <ShieldCheck size={14} />
                        Evidence-backed
                    </span>

                    <span>
                        <Database size={14} />
                        Multi-source
                    </span>

                    <span>
                        <Clock3 size={14} />
                        Version-aware
                    </span>

                    <span>
                        <CheckCircle2 size={14} />
                        Verifiable
                    </span>

                </div>

            </div>

            {/* ERROR */}

            {error && !loading && (
                <div className="verification-notice" style={{ margin: "0 0 20px" }}>
                    <AlertTriangle size={18} />
                    <div>
                        <strong>Could not get an answer</strong>
                        <span>{error}</span>
                    </div>
                </div>
            )}

            {/* LOADING */}

            {loading && (
                <div className="chat-loading">

                    <div className="loading-icon">
                        <Sparkles size={21} />
                    </div>

                    <div className="loading-content">

                        <strong>
                            TrustRAG is verifying your question
                        </strong>

                        <div className="loading-steps">

                            <span className="loading-step done">
                                <CheckCircle2 size={14} />
                                Searching knowledge sources
                            </span>

                            <span className="loading-step active">
                                <Database size={14} />
                                Retrieving relevant evidence
                            </span>

                            <span className="loading-step">
                                <ShieldCheck size={14} />
                                Preparing grounded response
                            </span>

                        </div>

                    </div>

                </div>
            )}

            {/* ANSWER */}

            {showAnswer && (
                <div className="answer-workspace">

                    <div className="answer-main">

                        <div className="answer-question">
                            <span>YOUR QUESTION</span>
                            <strong>{submittedQuestion}</strong>
                        </div>

                        <Answer
                            text={answerText}
                            grounded={grounded}
                            sourceCount={sources.length}
                            responseType={responseType}
                            cached={cached}
                            latencyMs={prefs.showLatency ? latencyMs : null}
                            securityFlag={securityFlag}
                            onCitationClick={(idx) => {
                                if (idx >= 0 && idx < sources.length) {
                                    setSelectedEvidence(sources[idx]);
                                }
                            }}
                        />

                        {/* SOURCES */}

                        {sources.length > 0 && (
                            <div className="sources-section">

                                <div className="sources-heading">

                                    <div>
                                        <span className="eyebrow">
                                            SUPPORTING SOURCES
                                        </span>

                                        <h2>
                                            Evidence used for this answer
                                        </h2>
                                    </div>

                                    <span className="source-count">
                                        {sources.length} sources
                                    </span>

                                </div>

                                <div className="source-list">

                                    {sources.map((source, index) => (
                                        <button
                                            key={`${source.title}-${source.page}-${index}`}
                                            type="button"
                                            className="source-card"
                                            onClick={() =>
                                                setSelectedEvidence(source)
                                            }
                                        >

                                            <div className="source-number">
                                                {index + 1}
                                            </div>

                                            <div className="source-info">

                                                <strong>
                                                    {source.title}
                                                </strong>

                                                <span>
                                                    {source.page} · {source.section} ·{" "}
                                                    {source.version}
                                                </span>

                                            </div>

                                            <ExternalLink size={16} />

                                        </button>
                                    ))}

                                </div>

                            </div>
                        )}

                    </div>

                    {/* SIDE INFO */}

                    <aside className="answer-side">

                        <div className="side-card">

                            <div className="side-card-icon">
                                <ShieldCheck size={20} />
                            </div>

                            <h3>
                                Why this answer?
                            </h3>

                            <p>
                                TrustRAG retrieves relevant knowledge before
                                generating the response instead of answering
                                from unsupported assumptions.
                            </p>

                            <div className="side-check">
                                <CheckCircle2 size={15} />
                                Source verified
                            </div>

                            <div className="side-check">
                                <CheckCircle2 size={15} />
                                Version checked
                            </div>

                            <div className="side-check">
                                <CheckCircle2 size={15} />
                                Evidence available
                            </div>

                        </div>

                        <div className="side-card warning-side">

                            <AlertTriangle size={19} />

                            <div>
                                <strong>
                                    Decision support
                                </strong>

                                <p>
                                    Always verify the cited source before
                                    taking an official action.
                                </p>
                            </div>

                        </div>

                    </aside>

                </div>
            )}

            {/* EVIDENCE MODAL */}

            {selectedEvidence && (
                <div
                    className="evidence-overlay"
                    onClick={() =>
                        setSelectedEvidence(null)
                    }
                >

                    <div
                        className="evidence-modal"
                        onClick={(e) =>
                            e.stopPropagation()
                        }
                    >

                        <div className="evidence-modal-header">

                            <div>
                                <span className="eyebrow">
                                    SOURCE EVIDENCE
                                </span>

                                <h2>
                                    {selectedEvidence.title}
                                </h2>
                            </div>

                            <button
                                type="button"
                                className="modal-close"
                                onClick={() =>
                                    setSelectedEvidence(null)
                                }
                            >
                                <X size={19} />
                            </button>

                        </div>

                        <div className="evidence-meta">

                            <span>
                                {selectedEvidence.page}
                            </span>

                            <span>
                                {selectedEvidence.section}
                            </span>

                            <span>
                                {selectedEvidence.version}
                            </span>

                        </div>

                        <div className="evidence-text">

                            <FileText size={20} />

                            <p>
                                {selectedEvidence.evidence}
                            </p>

                        </div>

                        <div className="evidence-footer">

                            <ShieldCheck size={16} />

                            This evidence was retrieved as supporting
                            context for the generated response.

                        </div>

                    </div>

                </div>
            )}

        </div>
    );
}

export default Chat;