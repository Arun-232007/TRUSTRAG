import { useState } from "react";
import {
    UploadCloud,
    FileText,
    ShieldCheck,
    CheckCircle2,
    X,
    Clock3,
    AlertTriangle,
} from "lucide-react";

import api from "../services/api";

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

function Upload({ setActivePage }) {
    const [files, setFiles] = useState([]);
    const [dragActive, setDragActive] = useState(false);
    const [category, setCategory] = useState("Academic Policy");
    const [version, setVersion] = useState("");
    const [effectiveDate, setEffectiveDate] = useState("");
    const [uploading, setUploading] = useState(false);
    const [uploaded, setUploaded] = useState(false);
    const [error, setError] = useState("");

    const processSelectedFiles = (rawList) => {
        const selectedFiles = Array.from(rawList || []);
        if (selectedFiles.length === 0) return;

        const warnings = [];
        const validFiles = [];
        const seen = new Set();

        for (const f of selectedFiles) {
            if (!f.name.toLowerCase().endsWith(".pdf")) {
                warnings.push(`Skipped non-PDF file: ${f.name}`);
                continue;
            }
            if (f.size > MAX_FILE_SIZE_BYTES) {
                warnings.push(`Skipped oversized file (>20 MB): ${f.name}`);
                continue;
            }
            const key = `${f.name}-${f.size}`;
            if (seen.has(key)) continue;
            seen.add(key);
            validFiles.push(f);
        }

        setError(warnings.join(" · "));
        setFiles(validFiles);
        setUploaded(false);
    };

    const handleFiles = (event) => {
        processSelectedFiles(event.target.files);
    };

    const handleDrag = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.type === "dragenter" || event.type === "dragover") {
            setDragActive(true);
        } else if (event.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setDragActive(false);
        processSelectedFiles(event.dataTransfer?.files);
    };

    const removeFile = (index) => {
        setFiles((current) =>
            current.filter((_, fileIndex) => fileIndex !== index)
        );
        setUploaded(false);
    };

    const startIndexing = async () => {
        if (files.length === 0) return;

        setUploading(true);
        setUploaded(false);
        setError("");

        try {
            await api.uploadDocuments(files);
            setUploading(false);
            setUploaded(true);
        } catch (err) {
            setUploading(false);
            setError(err.message);
        }
    };

    const formatSize = (bytes) => {
        if (bytes < 1024 * 1024) {
            return `${Math.max(1, Math.round(bytes / 1024))} KB`;
        }

        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    return (
        <div className="page">

            {/* HEADER */}
            <div className="page-heading">
                <div>
                    <span className="eyebrow">
                        KNOWLEDGE MANAGEMENT
                    </span>

                    <h1>Upload Knowledge</h1>

                    <p>
                        Add official documents to the TrustRAG knowledge base.
                    </p>
                </div>
            </div>

            <div className="upload-layout">

                {/* LEFT SIDE */}
                <div className="upload-main">

                    {/* UPLOAD BOX */}
                    <div
                        className={dragActive ? "upload-box drag-active" : "upload-box"}
                        onDragEnter={handleDrag}
                        onDragOver={handleDrag}
                        onDragLeave={handleDrag}
                        onDrop={handleDrop}
                    >

                        <div className="upload-icon">
                            <UploadCloud size={29} />
                        </div>

                        <h2>
                            Add a knowledge source
                        </h2>

                        <p>
                            Upload official PDF documents (max 20 MB each).
                            TrustRAG validates and indexes the content.
                        </p>

                        <label className="file-select-button">
                            Choose Documents

                            <input
                                type="file"
                                accept=".pdf"
                                multiple
                                onChange={handleFiles}
                            />
                        </label>

                        <span className="upload-format">
                            Supported format: PDF only (max 20 MB per file)
                        </span>

                    </div>

                    {/* SELECTED FILES */}
                    {files.length > 0 && (
                        <div
                            className="panel"
                            style={{
                                marginTop: "18px",
                                padding: "20px",
                            }}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    marginBottom: "15px",
                                }}
                            >
                                <div>
                                    <strong
                                        style={{
                                            color: "var(--text)",
                                            fontSize: "15px",
                                        }}
                                    >
                                        Selected Documents
                                    </strong>

                                    <span
                                        style={{
                                            display: "block",
                                            marginTop: "4px",
                                            color: "var(--text-secondary)",
                                            fontSize: "12px",
                                        }}
                                    >
                                        {files.length} document
                                        {files.length > 1 ? "s" : ""} selected
                                    </span>
                                </div>

                                <FileText
                                    size={20}
                                    style={{ color: "var(--primary)" }}
                                />
                            </div>

                            {files.map((file, index) => (
                                <div
                                    key={`${file.name}-${index}`}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "12px",
                                        padding: "12px",
                                        marginBottom:
                                            index === files.length - 1 ? 0 : "8px",
                                        border: "1px solid var(--border-light)",
                                        borderRadius: "10px",
                                        background: "var(--primary-soft)",
                                    }}
                                >
                                    <div
                                        style={{
                                            width: "38px",
                                            height: "38px",
                                            borderRadius: "9px",
                                            background: "var(--primary-light)",
                                            color: "var(--primary)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            flexShrink: 0,
                                        }}
                                    >
                                        <FileText size={18} />
                                    </div>

                                    <div
                                        style={{
                                            flex: 1,
                                            minWidth: 0,
                                        }}
                                    >
                                        <strong
                                            style={{
                                                display: "block",
                                                color: "var(--text)",
                                                fontSize: "13px",
                                                whiteSpace: "nowrap",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                            }}
                                        >
                                            {file.name}
                                        </strong>

                                        <span
                                            style={{
                                                display: "block",
                                                marginTop: "3px",
                                                color: "var(--text-muted)",
                                                fontSize: "11px",
                                            }}
                                        >
                                            {formatSize(file.size)}
                                        </span>
                                    </div>

                                    <button
                                        onClick={() => removeFile(index)}
                                        style={{
                                            border: "none",
                                            background: "transparent",
                                            color: "var(--text-muted)",
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                        }}
                                    >
                                        <X size={17} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* FORM */}
                    <div className="upload-form">

                        <div className="form-group">

                            <label>
                                Document category
                            </label>

                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                            >
                                <option>
                                    Academic Policy
                                </option>

                                <option>
                                    Examination
                                </option>

                                <option>
                                    Student Support
                                </option>

                                <option>
                                    Administrative
                                </option>

                                <option>
                                    Scholarship
                                </option>

                                <option>
                                    Hostel
                                </option>
                            </select>

                        </div>

                        <div className="form-group">

                            <label>
                                Version
                            </label>

                            <input
                                value={version}
                                onChange={(e) => setVersion(e.target.value)}
                                placeholder="Example: v3.2"
                            />

                        </div>

                        <div className="form-group">

                            <label>
                                Effective date
                            </label>

                            <input
                                type="date"
                                value={effectiveDate}
                                onChange={(e) =>
                                    setEffectiveDate(e.target.value)
                                }
                            />

                        </div>

                    </div>

                    {/* INDEX BUTTON */}
                    <button
                        className="primary-button upload-submit"
                        onClick={startIndexing}
                        disabled={files.length === 0 || uploading}
                        style={{
                            opacity:
                                files.length === 0 || uploading ? 0.6 : 1,
                            cursor:
                                files.length === 0 || uploading
                                    ? "not-allowed"
                                    : "pointer",
                        }}
                    >
                        {uploading ? (
                            <>
                                <Clock3 size={17} />
                                Processing & Indexing...
                            </>
                        ) : (
                            <>
                                <CheckCircle2 size={17} />
                                Upload & Start Indexing
                            </>
                        )}
                    </button>

                    {/* ERROR */}
                    {error && (
                        <div
                            style={{
                                marginTop: "16px",
                                padding: "14px 16px",
                                borderRadius: "12px",
                                background: "#fdecec",
                                border: "1px solid #f3b9b9",
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                color: "#b3261e",
                            }}
                        >
                            <AlertTriangle size={19} />
                            <span style={{ fontSize: "13px" }}>{error}</span>
                        </div>
                    )}

                    {/* SUCCESS */}
                    {uploaded && (
                        <div
                            style={{
                                marginTop: "16px",
                                padding: "14px 16px",
                                borderRadius: "12px",
                                background: "var(--success-light)",
                                border: "1px solid #c9eadc",
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                color: "var(--success)",
                            }}
                        >
                            <CheckCircle2 size={19} />

                            <div>
                                <strong
                                    style={{
                                        display: "block",
                                        fontSize: "13px",
                                    }}
                                >
                                    Documents indexed successfully
                                </strong>

                                <span
                                    style={{
                                        display: "block",
                                        marginTop: "2px",
                                        fontSize: "12px",
                                    }}
                                >
                                    Your documents are ready for TrustRAG retrieval.
                                </span>
                            </div>
                        </div>
                    )}

                </div>

                {/* RIGHT SIDE */}
                <div className="upload-info">

                    <div className="info-card">

                        <div className="info-icon">
                            <ShieldCheck size={20} />
                        </div>

                        <h3>
                            Evidence-first processing
                        </h3>

                        <p>
                            Documents are processed with page and section
                            metadata so answers can be traced back to their
                            original source.
                        </p>

                    </div>

                    <div className="info-card">

                        <div className="info-icon">
                            <FileText size={20} />
                        </div>

                        <h3>
                            Version awareness
                        </h3>

                        <p>
                            Maintain document versions and effective dates
                            to help TrustRAG use the appropriate source.
                        </p>

                    </div>

                    <div className="info-card">

                        <div className="info-icon">
                            <CheckCircle2 size={20} />
                        </div>

                        <h3>
                            Ready for AI retrieval
                        </h3>

                        <p>
                            Indexed documents can later be connected to the
                            RAG pipeline and used as supporting evidence.
                        </p>

                    </div>

                </div>

            </div>
        </div>
    );
}

export default Upload;