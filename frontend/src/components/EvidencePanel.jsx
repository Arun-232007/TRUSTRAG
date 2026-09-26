import {
    X,
    FileText,
    CheckCircle2,
    Quote,
} from "lucide-react";

function EvidencePanel({ source, onClose }) {
    const sourceData = {
        attendance: {
            title: "Attendance Policy.pdf",
            page: "Page 4",
            section: "Section 3.2",
            version: "Version 3.2",
            text:
                "Students must satisfy the minimum attendance requirement specified by the institution. Attendance below the prescribed threshold may require approval under the applicable condonation rules.",
        },

        exam: {
            title: "Exam Regulations.pdf",
            page: "Page 12",
            section: "Section 5.1",
            version: "Version 2.1",
            text:
                "Students appearing for semester examinations must meet the attendance requirements applicable to their programme and academic regulations.",
        },

        handbook: {
            title: "Academic Handbook.pdf",
            page: "Page 28",
            section: "Attendance Rules",
            version: "Version 4.0",
            text:
                "Attendance requirements and related academic permissions are governed by the current institutional regulations.",
        },
    };

    const data = sourceData[source];

    if (!data) return null;

    return (
        <div className="evidence-overlay">
            <div className="evidence-panel">
                <div className="evidence-panel-header">
                    <div>
                        <span className="eyebrow">
                            SOURCE VERIFICATION
                        </span>

                        <h2>Evidence Details</h2>
                    </div>

                    <button
                        className="icon-button"
                        onClick={onClose}
                    >
                        <X size={19} />
                    </button>
                </div>

                <div className="evidence-document">
                    <div className="evidence-document-icon">
                        <FileText size={21} />
                    </div>

                    <div>
                        <strong>{data.title}</strong>

                        <span>
                            {data.page} · {data.section}
                        </span>
                    </div>

                    <div className="evidence-active">
                        <CheckCircle2 size={14} />
                        Active
                    </div>
                </div>

                <div className="evidence-details-grid">
                    <div>
                        <span>DOCUMENT VERSION</span>
                        <strong>{data.version}</strong>
                    </div>

                    <div>
                        <span>PAGE</span>
                        <strong>{data.page}</strong>
                    </div>

                    <div>
                        <span>SECTION</span>
                        <strong>{data.section}</strong>
                    </div>
                </div>

                <div className="quoted-evidence">
                    <div className="quote-icon">
                        <Quote size={18} />
                    </div>

                    <div>
                        <span>RELEVANT EVIDENCE</span>

                        <p>"{data.text}"</p>
                    </div>
                </div>

                <div className="evidence-explanation">
                    <strong>Why this evidence matters</strong>

                    <p>
                        This passage directly relates to the condition used
                        in the generated answer and provides a traceable
                        source for verification.
                    </p>
                </div>

                <button
                    className="primary-button evidence-close-button"
                    onClick={onClose}
                >
                    Close Evidence
                </button>
            </div>
        </div>
    );
}

export default EvidencePanel;