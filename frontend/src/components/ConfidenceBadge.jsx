import {
    AlertTriangle,
    CheckCircle2,
    ShieldAlert,
    Zap,
} from "lucide-react";

function formatLatency(latencyMs) {
    if (typeof latencyMs !== "number" || Number.isNaN(latencyMs)) return null;
    if (latencyMs < 1000) return `${latencyMs.toFixed(latencyMs < 10 ? 1 : 0)} ms`;
    return `${(latencyMs / 1000).toFixed(2)} s`;
}

function ConfidenceBadge({
    grounded = false,
    responseType = "rag",
    cached = false,
    latencyMs = null,
}) {
    let label = "No Evidence Found";
    let variant = "weak";
    let Icon = AlertTriangle;

    if (responseType === "security_block") {
        label = "Security Guard";
        variant = "weak";
        Icon = ShieldAlert;
    } else if (responseType === "fast_reply") {
        label = "Fast Reply";
        variant = "strong";
        Icon = Zap;
    } else if (cached) {
        label = grounded ? "Cached Reply" : "Cached · No Evidence";
        variant = grounded ? "strong" : "weak";
        Icon = Zap;
    } else if (grounded) {
        label = "Strong Evidence";
        variant = "strong";
        Icon = CheckCircle2;
    }

    const latencyLabel = formatLatency(latencyMs);

    return (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                flexWrap: "wrap",
            }}
        >
            <div className={`confidence-badge ${variant}`}>
                <Icon size={14} />
                {label}
            </div>
            {latencyLabel && (
                <span
                    style={{
                        fontSize: "0.75em",
                        fontWeight: 600,
                        color: "#64748b",
                        background: "#f1f5f9",
                        border: "1px solid #e2e8f0",
                        borderRadius: "999px",
                        padding: "4px 9px",
                    }}
                >
                    {latencyLabel}
                </span>
            )}
        </div>
    );
}

export default ConfidenceBadge;
