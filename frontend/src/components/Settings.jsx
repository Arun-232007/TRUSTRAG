import {
    Bell,
    Shield,
    Database,
    Sparkles,
    Moon,
    CheckCircle2,
} from "lucide-react";

function SettingsPage() {
    return (
        <div className="page">

            <div className="page-heading">
                <div>
                    <span className="eyebrow">
                        SYSTEM
                    </span>

                    <h1>Settings</h1>

                    <p>
                        Configure your TrustRAG workspace.
                    </p>
                </div>
            </div>

            <div className="settings-layout">

                <section className="settings-menu">

                    <div className="settings-menu-title">
                        SETTINGS
                    </div>

                    <button className="settings-menu-item active">
                        <Sparkles size={17} />
                        AI & Responses
                    </button>

                    <button className="settings-menu-item">
                        <Bell size={17} />
                        Notifications
                    </button>

                    <button className="settings-menu-item">
                        <Shield size={17} />
                        Security
                    </button>

                    <button className="settings-menu-item">
                        <Database size={17} />
                        Knowledge Storage
                    </button>

                </section>

                <section className="settings-content">

                    <div className="settings-card">

                        <div className="settings-card-heading">
                            <div>
                                <h3>AI Response Settings</h3>
                                <p>
                                    Control how TrustRAG generates grounded answers.
                                </p>
                            </div>

                            <div className="settings-icon">
                                <Sparkles size={19} />
                            </div>
                        </div>

                        <div className="setting-row">

                            <div>
                                <strong>Evidence required</strong>
                                <span>
                                    Only generate answers when supporting evidence
                                    is available.
                                </span>
                            </div>

                            <div className="toggle active">
                                <div></div>
                            </div>

                        </div>

                        <div className="setting-row">

                            <div>
                                <strong>Conflict detection</strong>
                                <span>
                                    Detect conflicting information across sources.
                                </span>
                            </div>

                            <div className="toggle active">
                                <div></div>
                            </div>

                        </div>

                        <div className="setting-row">

                            <div>
                                <strong>Version awareness</strong>
                                <span>
                                    Prefer the latest effective document version.
                                </span>
                            </div>

                            <div className="toggle active">
                                <div></div>
                            </div>

                        </div>

                    </div>

                    <div className="settings-card">

                        <div className="settings-card-heading">
                            <div>
                                <h3>Workspace Status</h3>
                                <p>
                                    Current TrustRAG system configuration.
                                </p>
                            </div>
                        </div>

                        <div className="system-status">

                            <div>
                                <CheckCircle2 size={18} />
                                Knowledge indexing
                                <strong>Operational</strong>
                            </div>

                            <div>
                                <CheckCircle2 size={18} />
                                Evidence retrieval
                                <strong>Operational</strong>
                            </div>

                            <div>
                                <CheckCircle2 size={18} />
                                AI reasoning
                                <strong>Operational</strong>
                            </div>

                        </div>

                    </div>

                </section>

            </div>

        </div>
    );
}

export default SettingsPage;