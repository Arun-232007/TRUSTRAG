import {
    AlertTriangle,
    Info,
} from "lucide-react";

function ConflictAlert() {
    return (
        <div className="conflict-alert">
            <div className="conflict-alert-icon">
                <AlertTriangle size={20} />
            </div>

            <div className="conflict-alert-content">
                <div className="conflict-alert-title">
                    <strong>Verification notice</strong>

                    <span>
                        Version-aware retrieval enabled
                    </span>
                </div>

                <p>
                    TrustRAG checked multiple policy sources before
                    generating this answer. No unresolved conflict was
                    used as the basis for the response.
                </p>
            </div>

            <Info size={18} />
        </div>
    );
}

export default ConflictAlert;