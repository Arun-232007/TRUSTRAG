import { useState, useEffect, useMemo } from "react";
import {
    FileText,
    Upload,
    Search,
    CheckCircle2,
    Clock3,
    MoreHorizontal,
    X,
    Database,
    AlertTriangle,
} from "lucide-react";

import api from "../services/api";

// Fallback demo rows shown only while the backend is unreachable, so the
// screen still looks reasonable during design review / offline demos.
const DEMO_DOCUMENTS = [
    {
        name: "Attendance Policy.pdf",
        category: "Academic Policy",
        version: "v3.2",
        status: "Active",
        updated: "Today",
        size: "1.8 MB",
    },
    {
        name: "Exam Regulations.pdf",
        category: "Examinations",
        version: "v2.1",
        status: "Active",
        updated: "Yesterday",
        size: "2.4 MB",
    },
];

function DocumentList() {
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [showUpload, setShowUpload] = useState(false);

    const loadDocuments = () => {
        setLoading(true);
        setError("");

        api
            .listDocuments()
            .then((data) => {
                const names = data.documents || [];
                setDocuments(
                    names.map((name) => ({
                        name,
                        category: "Indexed Document",
                        version: "—",
                        status: "Active",
                        updated: "—",
                        size: "—",
                    }))
                );
            })
            .catch((err) => {
                setError(err.message);
                setDocuments(DEMO_DOCUMENTS);
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadDocuments();
    }, []);

    const filteredDocuments = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return documents;
        return documents.filter((doc) =>
            `${doc.name} ${doc.category} ${doc.version}`
                .toLowerCase()
                .includes(query)
        );
    }, [documents, search]);

    const activeCount = useMemo(
        () => documents.filter((doc) => doc.status === "Active").length,
        [documents]
    );

    const handleUpload = async (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!file.name.toLowerCase().endsWith(".pdf")) {
            setError("Only PDF files are indexed right now.");
            return;
        }

        const placeholder = {
            name: file.name,
            category: "New Document",
            version: "v1.0",
            status: "Indexing…",
            updated: "Just now",
            size:
                file.size < 1024 * 1024
                    ? `${Math.max(1, Math.round(file.size / 1024))} KB`
                    : `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        };

        setDocuments((current) => [placeholder, ...current]);
        setShowUpload(false);

        try {
            await api.uploadDocuments([file]);
            loadDocuments(); // refresh with the real, backend-confirmed list
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="page">
            {/* PAGE HEADER */}
            <div
                className="page-heading"
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "24px",
                }}
            >
                <div>
                    <span className="eyebrow">KNOWLEDGE REPOSITORY</span>

                    <h1>Knowledge Base</h1>

                    <p>
                        Manage the documents and knowledge sources available to
                        TrustRAG.
                    </p>
                </div>

                <button
                    className="primary-button"
                    onClick={() => setShowUpload(true)}
                    style={{
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        gap: "9px",
                    }}
                >
                    <Upload size={17} />
                    Add Document
                </button>
            </div>

            {error && (
                <div
                    style={{
                        marginBottom: "20px",
                        padding: "12px 16px",
                        borderRadius: "12px",
                        background: "#fdecec",
                        border: "1px solid #f3b9b9",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        color: "#b3261e",
                        fontSize: "13px",
                    }}
                >
                    <AlertTriangle size={17} />
                    {error}
                </div>
            )}

            {loading && (
                <div
                    style={{
                        marginBottom: "20px",
                        color: "var(--text-secondary)",
                        fontSize: "13px",
                    }}
                >
                    Loading documents from TrustRAG backend…
                </div>
            )}

            {/* SUMMARY CARDS */}
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    gap: "16px",
                    marginBottom: "28px",
                }}
            >
                <div
                    className="panel"
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                        padding: "18px 20px",
                    }}
                >
                    <div
                        style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "12px",
                            background: "var(--primary-light)",
                            color: "var(--primary)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                        }}
                    >
                        <FileText size={20} />
                    </div>

                    <div>
                        <strong
                            style={{
                                display: "block",
                                fontSize: "22px",
                                color: "var(--text)",
                            }}
                        >
                            {documents.length}
                        </strong>

                        <span
                            style={{
                                color: "var(--text-secondary)",
                                fontSize: "13px",
                            }}
                        >
                            Total Documents
                        </span>
                    </div>
                </div>

                <div
                    className="panel"
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                        padding: "18px 20px",
                    }}
                >
                    <div
                        style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "12px",
                            background: "var(--success-light)",
                            color: "var(--success)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                        }}
                    >
                        <CheckCircle2 size={20} />
                    </div>

                    <div>
                        <strong
                            style={{
                                display: "block",
                                fontSize: "22px",
                                color: "var(--text)",
                            }}
                        >
                            {activeCount}
                        </strong>

                        <span
                            style={{
                                color: "var(--text-secondary)",
                                fontSize: "13px",
                            }}
                        >
                            Active Sources
                        </span>
                    </div>
                </div>

                <div
                    className="panel"
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                        padding: "18px 20px",
                    }}
                >
                    <div
                        style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "12px",
                            background: "var(--primary-soft)",
                            color: "var(--primary)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                        }}
                    >
                        <Database size={20} />
                    </div>

                    <div>
                        <strong
                            style={{
                                display: "block",
                                fontSize: "22px",
                                color: "var(--text)",
                            }}
                        >
                            100%
                        </strong>

                        <span
                            style={{
                                color: "var(--text-secondary)",
                                fontSize: "13px",
                            }}
                        >
                            Indexed
                        </span>
                    </div>
                </div>
            </div>

            {/* DOCUMENT PANEL */}
            <div
                className="panel"
                style={{
                    padding: 0,
                    overflow: "hidden",
                }}
            >
                {/* TOOLBAR */}
                <div
                    style={{
                        padding: "22px 24px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "20px",
                        borderBottom: "1px solid var(--border-light)",
                    }}
                >
                    <div>
                        <h2
                            style={{
                                margin: 0,
                                fontSize: "21px",
                                color: "var(--text)",
                            }}
                        >
                            Documents
                        </h2>

                        <span
                            style={{
                                display: "block",
                                marginTop: "5px",
                                color: "var(--text-secondary)",
                                fontSize: "13px",
                            }}
                        >
                            {filteredDocuments.length} knowledge sources
                        </span>
                    </div>

                    <div
                        style={{
                            width: "280px",
                            height: "42px",
                            border: "1px solid var(--border)",
                            borderRadius: "11px",
                            display: "flex",
                            alignItems: "center",
                            gap: "9px",
                            padding: "0 13px",
                            background: "var(--surface)",
                        }}
                    >
                        <Search
                            size={17}
                            style={{ color: "var(--text-muted)", flexShrink: 0 }}
                        />

                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search documents..."
                            style={{
                                border: "none",
                                outline: "none",
                                width: "100%",
                                fontSize: "13px",
                                color: "var(--text)",
                                background: "transparent",
                            }}
                        />
                    </div>
                </div>

                {/* TABLE */}
                <div
                    style={{
                        width: "100%",
                        overflowX: "auto",
                    }}
                >
                    {/* TABLE HEADER */}
                    <div
                        style={{
                            minWidth: "850px",
                            display: "grid",
                            gridTemplateColumns:
                                "2.4fr 1.35fr 0.8fr 0.9fr 1fr 50px",
                            alignItems: "center",
                            gap: "12px",
                            padding: "14px 24px",
                            background: "var(--primary-soft)",
                            borderBottom: "1px solid var(--border)",
                            color: "var(--text-secondary)",
                            fontSize: "11px",
                            fontWeight: 700,
                            letterSpacing: "0.06em",
                        }}
                    >
                        <span>DOCUMENT</span>
                        <span>CATEGORY</span>
                        <span>VERSION</span>
                        <span>STATUS</span>
                        <span>UPDATED</span>
                        <span></span>
                    </div>

                    {/* TABLE ROWS */}
                    {filteredDocuments.map((document) => (
                        <div
                            key={`${document.name}-${document.version}`}
                            style={{
                                minWidth: "850px",
                                display: "grid",
                                gridTemplateColumns:
                                    "2.4fr 1.35fr 0.8fr 0.9fr 1fr 50px",
                                alignItems: "center",
                                gap: "12px",
                                padding: "18px 24px",
                                borderBottom: "1px solid var(--border-light)",
                                background: "var(--surface)",
                            }}
                        >
                            {/* DOCUMENT */}
                            <div
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "12px",
                                    minWidth: 0,
                                }}
                            >
                                <div
                                    style={{
                                        width: "40px",
                                        height: "40px",
                                        borderRadius: "10px",
                                        background: "var(--primary-light)",
                                        color: "var(--primary)",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexShrink: 0,
                                    }}
                                >
                                    <FileText size={19} />
                                </div>

                                <div
                                    style={{
                                        minWidth: 0,
                                    }}
                                >
                                    <strong
                                        style={{
                                            display: "block",
                                            color: "var(--text)",
                                            fontSize: "14px",
                                            whiteSpace: "nowrap",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                        }}
                                    >
                                        {document.name}
                                    </strong>

                                    <span
                                        style={{
                                            display: "block",
                                            marginTop: "4px",
                                            color: "var(--text-muted)",
                                            fontSize: "12px",
                                        }}
                                    >
                                        {document.size}
                                    </span>
                                </div>
                            </div>

                            {/* CATEGORY */}
                            <span
                                style={{
                                    color: "var(--text-secondary)",
                                    fontSize: "13px",
                                }}
                            >
                                {document.category}
                            </span>

                            {/* VERSION */}
                            <span
                                style={{
                                    display: "inline-flex",
                                    width: "fit-content",
                                    padding: "5px 9px",
                                    borderRadius: "7px",
                                    background: "var(--primary-soft)",
                                    color: "var(--primary-dark)",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                }}
                            >
                                {document.version}
                            </span>

                            {/* STATUS */}
                            <span
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    width: "fit-content",
                                    padding: "6px 9px",
                                    borderRadius: "20px",
                                    background:
                                        document.status === "Active"
                                            ? "var(--success-light)"
                                            : "var(--warning-light)",
                                    color:
                                        document.status === "Active"
                                            ? "var(--success)"
                                            : "var(--warning)",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                }}
                            >
                                {document.status === "Active" ? (
                                    <CheckCircle2 size={13} />
                                ) : (
                                    <Clock3 size={13} />
                                )}

                                {document.status}
                            </span>

                            {/* UPDATED */}
                            <span
                                style={{
                                    color: "var(--text-secondary)",
                                    fontSize: "13px",
                                }}
                            >
                                {document.updated}
                            </span>

                            {/* MENU */}
                            <button
                                style={{
                                    width: "34px",
                                    height: "34px",
                                    border: "1px solid var(--border)",
                                    borderRadius: "8px",
                                    background: "var(--surface)",
                                    color: "var(--text-secondary)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    cursor: "pointer",
                                }}
                                title="More options"
                            >
                                <MoreHorizontal size={17} />
                            </button>
                        </div>
                    ))}

                    {filteredDocuments.length === 0 && (
                        <div
                            style={{
                                padding: "55px 20px",
                                textAlign: "center",
                                color: "var(--text-muted)",
                            }}
                        >
                            <FileText
                                size={30}
                                style={{
                                    color: "var(--primary)",
                                    marginBottom: "10px",
                                }}
                            />

                            <strong
                                style={{
                                    display: "block",
                                    color: "var(--text)",
                                    marginBottom: "5px",
                                }}
                            >
                                No documents found
                            </strong>

                            <span style={{ fontSize: "13px" }}>
                                Try a different search term.
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* ADD DOCUMENT MODAL */}
            {showUpload && (
                <div
                    className="evidence-overlay"
                    onClick={() => setShowUpload(false)}
                >
                    <div
                        className="evidence-panel"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="evidence-panel-header">
                            <div>
                                <span className="eyebrow">KNOWLEDGE MANAGEMENT</span>

                                <h2>Add Document</h2>
                            </div>

                            <button
                                className="icon-button"
                                onClick={() => setShowUpload(false)}
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div
                            style={{
                                marginTop: "20px",
                                padding: "42px 25px",
                                border: "1.5px dashed var(--border)",
                                borderRadius: "16px",
                                background: "var(--primary-soft)",
                                textAlign: "center",
                            }}
                        >
                            <div
                                style={{
                                    width: "58px",
                                    height: "58px",
                                    borderRadius: "16px",
                                    margin: "0 auto 16px",
                                    background: "var(--primary-light)",
                                    color: "var(--primary)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Upload size={25} />
                            </div>

                            <h3
                                style={{
                                    margin: "0 0 8px",
                                    color: "var(--text)",
                                }}
                            >
                                Upload a knowledge document
                            </h3>

                            <p
                                style={{
                                    margin: "0 auto 22px",
                                    maxWidth: "360px",
                                    color: "var(--text-secondary)",
                                    fontSize: "13px",
                                    lineHeight: 1.6,
                                }}
                            >
                                Add a validated PDF file (max 20 MB) to the
                                TrustRAG knowledge repository.
                            </p>

                            <label
                                className="primary-button"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    cursor: "pointer",
                                }}
                            >
                                <Upload size={16} />
                                Choose Document

                                <input
                                    type="file"
                                    accept=".pdf"
                                    onChange={handleUpload}
                                    hidden
                                />
                            </label>

                            <div
                                style={{
                                    marginTop: "15px",
                                    color: "var(--text-muted)",
                                    fontSize: "12px",
                                }}
                            >
                                Supported format: PDF only (max 20 MB)
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default DocumentList;