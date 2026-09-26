import {
    FileText,
    ExternalLink,
    CheckCircle2,
} from "lucide-react";

function SourceCard({
    document,
    page,
    section,
    version,
    active,
    onView,
}) {
    return (
        <div className="source-card">
            <div className="source-card-top">
                <div className="source-file-icon">
                    <FileText size={19} />
                </div>

                {active && (
                    <span className="active-source">
                        <CheckCircle2 size={13} />
                        Active
                    </span>
                )}
            </div>

            <h3>{document}</h3>

            <div className="source-meta">
                <span>{page}</span>
                <span>{section}</span>
                <span>{version}</span>
            </div>

            <button
                className="view-evidence-button"
                onClick={onView}
            >
                View Evidence
                <ExternalLink size={15} />
            </button>
        </div>
    );
}

export default SourceCard;