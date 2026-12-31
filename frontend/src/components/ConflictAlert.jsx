import {
    AlertTriangle,
    Info,
} from "lucide-react";

function ConflictAlert({
    title = "Verification notice",
    badge = "Version-aware retrieval enabled",
    message = "TrustRAG checked multiple policy sources before generating this answer. No unresolved conflict was used as the basis for the response.",
}) {
    return (
        <div className="conflict-alert">
            <div className="conflict-alert-icon">
                <AlertTriangle size={20} />
            </div>

            <div className="conflict-alert-content">
                <div className="conflict-alert-title">
                    <strong>{title}</strong>

                    <span>{badge}</span>
                </div>

                <p>{message}</p>
            </div>

            <Info size={18} />
        </div>
    );
}

export default ConflictAlert;