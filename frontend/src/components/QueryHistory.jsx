import {
    MessageSquare,
    ShieldCheck,
    ChevronRight,
} from "lucide-react";

function QueryHistory() {
    return (
        <div className="page">

            <div className="page-heading">

                <div>
                    <span className="eyebrow">
                        KNOWLEDGE ACTIVITY
                    </span>

                    <h1>Query History</h1>

                    <p>
                        Review questions, answers and supporting evidence.
                    </p>
                </div>

            </div>

            <div className="history-summary">

                <div>
                    <strong>87</strong>
                    <span>Queries this week</span>
                </div>

                <div>
                    <strong>94%</strong>
                    <span>Evidence-backed</span>
                </div>

                <div>
                    <strong>6</strong>
                    <span>Needs review</span>
                </div>

            </div>

            <div className="history-page-list">

                <div className="history-page-item">

                    <div className="history-question-icon">
                        <MessageSquare size={17} />
                    </div>

                    <div className="history-question">

                        <strong>
                            Can I write the exam with 68% attendance?
                        </strong>

                        <span>
                            Asked 10 minutes ago · Attendance Policy
                        </span>

                        <div className="history-evidence">
                            <ShieldCheck size={13} />
                            Strong evidence · 3 sources
                        </div>

                    </div>

                    <ChevronRight size={17} />

                </div>

                <div className="history-page-item">

                    <div className="history-question-icon">
                        <MessageSquare size={17} />
                    </div>

                    <div className="history-question">

                        <strong>
                            Explain the current attendance policy.
                        </strong>

                        <span>
                            Asked 1 hour ago · Academic Policy
                        </span>

                        <div className="history-evidence">
                            <ShieldCheck size={13} />
                            Strong evidence · 2 sources
                        </div>

                    </div>

                    <ChevronRight size={17} />

                </div>

                <div className="history-page-item">

                    <div className="history-question-icon">
                        <MessageSquare size={17} />
                    </div>

                    <div className="history-question">

                        <strong>
                            Compare scholarship policy versions.
                        </strong>

                        <span>
                            Asked 3 hours ago · Scholarship Guidelines
                        </span>

                        <div className="history-evidence partial">
                            <ShieldCheck size={13} />
                            Partial evidence · 4 sources
                        </div>

                    </div>

                    <ChevronRight size={17} />

                </div>

                <div className="history-page-item">

                    <div className="history-question-icon">
                        <MessageSquare size={17} />
                    </div>

                    <div className="history-question">

                        <strong>
                            What documents support the attendance decision?
                        </strong>

                        <span>
                            Asked yesterday · Evidence search
                        </span>

                        <div className="history-evidence">
                            <ShieldCheck size={13} />
                            Strong evidence · 4 sources
                        </div>

                    </div>

                    <ChevronRight size={17} />

                </div>

            </div>

        </div>
    );
}

export default QueryHistory;