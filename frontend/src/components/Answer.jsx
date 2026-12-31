import {
    ShieldCheck,
    ShieldAlert,
    Sparkles,
    CheckCircle2,
    AlertTriangle,
    Zap,
} from "lucide-react";

function formatLatency(latencyMs) {
    if (typeof latencyMs !== "number" || Number.isNaN(latencyMs)) return null;
    if (latencyMs < 1000) return `${latencyMs.toFixed(latencyMs < 10 ? 1 : 0)} ms`;
    return `${(latencyMs / 1000).toFixed(2)} s`;
}

function Answer({
    text,
    grounded,
    sourceCount,
    responseType = "rag",
    cached = false,
    latencyMs = null,
    securityFlag = null,
    onCitationClick,
}) {
    // Parse [1], [2] into clickable citation links
    const renderText = (content) => {
        if (!content) return null;
        
        const regex = /\[(\d+)\]/g;
        const parts = [];
        let lastIndex = 0;
        let match;
        
        while ((match = regex.exec(content)) !== null) {
            // Add text before the citation
            if (match.index > lastIndex) {
                parts.push(content.substring(lastIndex, match.index));
            }
            
            // Add the citation link
            const index = parseInt(match[1], 10);
            parts.push(
                <button 
                    key={`${match.index}-${index}`} 
                    className="citation-link" 
                    onClick={() => onCitationClick && onCitationClick(index - 1)}
                    title={`View source ${index}`}
                    style={{
                        background: '#f1f5f9',
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        padding: '0 4px',
                        margin: '0 2px',
                        fontSize: '0.85em',
                        cursor: 'pointer',
                        color: '#0369a1',
                        fontWeight: '600'
                    }}
                >
                    {index}
                </button>
            );
            
            lastIndex = regex.lastIndex;
        }
        
        // Add any remaining text
        if (lastIndex < content.length) {
            parts.push(content.substring(lastIndex));
        }
        
        return parts;
    };

    const isSecurityBlock = responseType === "security_block";
    const isFastReply = responseType === "fast_reply";
    const latencyLabel = formatLatency(latencyMs);

    let badgeLabel = "No Evidence Found";
    let badgeClass = "weak";
    let BadgeIcon = AlertTriangle;
    let eyebrow = "TRUSTED RESPONSE";
    let title = "Evidence-grounded answer";
    let noticeTitle = "Verified against active sources";
    let noticeText = `${sourceCount || 0} supporting documents · Current versions checked`;
    let noticeBg = "#f8fafc";
    let noticeBorder = "#e2e8f0";
    let noticeIconColor = "#0ea5e9";
    let NoticeIcon = ShieldCheck;

    if (isSecurityBlock) {
        badgeLabel = "Security Guard";
        badgeClass = "weak";
        BadgeIcon = ShieldAlert;
        eyebrow = "SECURITY PROTECTION";
        title = "Request safely blocked";
        noticeTitle = "Protected by TrustRAG security guardrails";
        noticeText = securityFlag
            ? `Category: ${securityFlag.replaceAll("_", " ")} · LLM was not called`
            : "Blocked before calling the LLM";
        noticeBg = "#fff1f2";
        noticeBorder = "#fecdd3";
        noticeIconColor = "#e11d48";
        NoticeIcon = ShieldAlert;
    } else if (isFastReply) {
        badgeLabel = "Fast Reply";
        badgeClass = "strong";
        BadgeIcon = Zap;
        eyebrow = "INSTANT ANSWER";
        title = "Built-in verified reply";
        noticeTitle = "Served instantly without calling the LLM";
        noticeText = "Pre-verified TrustRAG help & security guidance";
        noticeBg = "#f0fdf4";
        noticeBorder = "#bbf7d0";
        noticeIconColor = "#16a34a";
        NoticeIcon = Zap;
    } else if (cached) {
        badgeLabel = grounded ? "Cached Reply" : "Cached · No Evidence";
        badgeClass = grounded ? "strong" : "weak";
        BadgeIcon = Zap;
        noticeTitle = "Served from short-lived query cache";
        noticeText = `${sourceCount || 0} supporting documents · Automatically cleared on re-index`;
    } else if (grounded) {
        badgeLabel = "Strong Evidence";
        badgeClass = "strong";
        BadgeIcon = CheckCircle2;
    }

    if (securityFlag === "secret_redacted") {
        noticeTitle = "Sensitive content redacted";
        noticeText = "Potential credential or token values were masked before display.";
        noticeBg = "#fffbeb";
        noticeBorder = "#fde68a";
        noticeIconColor = "#d97706";
        NoticeIcon = ShieldAlert;
    }

    return (
        <div className="answer-card">
            <div className="answer-header">
                <div className="answer-title">
                    <div className="answer-icon">
                        {isSecurityBlock ? (
                            <ShieldAlert size={20} />
                        ) : isFastReply ? (
                            <Zap size={20} />
                        ) : (
                            <Sparkles size={20} />
                        )}
                    </div>

                    <div>
                        <span className="eyebrow">{eyebrow}</span>
                        <h2>{title}</h2>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div className={`confidence-badge ${badgeClass}`}>
                        <BadgeIcon size={14} />
                        {badgeLabel}
                    </div>
                    {latencyLabel && (
                        <span
                            style={{
                                fontSize: '0.75em',
                                fontWeight: 600,
                                color: '#64748b',
                                background: '#f1f5f9',
                                border: '1px solid #e2e8f0',
                                borderRadius: '999px',
                                padding: '4px 9px',
                            }}
                        >
                            {latencyLabel}
                        </span>
                    )}
                </div>
            </div>

            <div className="answer-body" style={{ padding: '20px' }}>
                <p style={{ whiteSpace: "pre-wrap", lineHeight: '1.6' }}>
                    {renderText(text)}
                </p>

                <div
                    className="verification-notice"
                    style={{
                        marginTop: '20px',
                        display: 'flex',
                        gap: '12px',
                        padding: '16px',
                        background: noticeBg,
                        borderRadius: '8px',
                        border: `1px solid ${noticeBorder}`,
                    }}
                >
                    <NoticeIcon size={24} style={{ color: noticeIconColor, flexShrink: 0 }} />
                    <div>
                        <strong style={{ display: 'block', color: '#0f172a', marginBottom: '4px' }}>
                            {noticeTitle}
                        </strong>
                        <span style={{ color: '#64748b', fontSize: '0.9em' }}>
                            {noticeText}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Answer;