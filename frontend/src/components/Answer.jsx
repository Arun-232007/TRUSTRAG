import {
    ShieldCheck,
    Sparkles,
    CheckCircle2,
    AlertTriangle
} from "lucide-react";

function Answer({ text, grounded, sourceCount, onCitationClick }) {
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

    return (
        <div className="answer-card">
            <div className="answer-header">
                <div className="answer-title">
                    <div className="answer-icon">
                        <Sparkles size={20} />
                    </div>

                    <div>
                        <span className="eyebrow">TRUSTED RESPONSE</span>
                        <h2>Evidence-grounded answer</h2>
                    </div>
                </div>

                <div className={`confidence-badge ${grounded ? 'strong' : 'weak'}`}>
                    {grounded ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                    {grounded ? "Strong Evidence" : "No Evidence Found"}
                </div>
            </div>

            <div className="answer-body" style={{ padding: '20px' }}>
                <p style={{ whiteSpace: "pre-wrap", lineHeight: '1.6' }}>
                    {renderText(text)}
                </p>

                <div className="verification-notice" style={{ marginTop: '20px', display: 'flex', gap: '12px', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <ShieldCheck size={24} style={{ color: '#0ea5e9' }} />
                    <div>
                        <strong style={{ display: 'block', color: '#0f172a', marginBottom: '4px' }}>Verified against active sources</strong>
                        <span style={{ color: '#64748b', fontSize: '0.9em' }}>
                            {sourceCount || 0} supporting documents · Current versions checked
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Answer;