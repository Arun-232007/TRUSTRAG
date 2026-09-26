import {
    Users,
    ShieldCheck,
    FileCheck,
    Activity,
    UserPlus,
    Settings,
} from "lucide-react";

function AdminCenter({ setActivePage }) {
    return (
        <div className="page">

            <div className="page-heading">
                <div>
                    <span className="eyebrow">
                        MANAGEMENT
                    </span>

                    <h1>Admin Center</h1>

                    <p>
                        Manage users, permissions and knowledge governance.
                    </p>
                </div>

                <button
                    className="primary-button"
                    onClick={() => setActivePage("upload")}
                >
                    <FileCheck size={17} />
                    Manage Knowledge
                </button>
            </div>

            <section className="admin-overview-grid">

                <div className="admin-stat-card">
                    <div className="admin-stat-icon pink">
                        <Users size={21} />
                    </div>

                    <div>
                        <span>Total Users</span>
                        <strong>128</strong>
                        <small>+12 this month</small>
                    </div>
                </div>

                <div className="admin-stat-card">
                    <div className="admin-stat-icon green">
                        <ShieldCheck size={21} />
                    </div>

                    <div>
                        <span>Active Sources</span>
                        <strong>24</strong>
                        <small>All indexed</small>
                    </div>
                </div>

                <div className="admin-stat-card">
                    <div className="admin-stat-icon orange">
                        <Activity size={21} />
                    </div>

                    <div>
                        <span>System Activity</span>
                        <strong>94%</strong>
                        <small>Healthy</small>
                    </div>
                </div>

            </section>

            <div className="admin-content-grid">

                <section className="panel">

                    <div className="panel-header">
                        <div>
                            <h3>User Management</h3>
                            <p>
                                Manage access to the knowledge system.
                            </p>
                        </div>

                        <button className="small-action-button">
                            <UserPlus size={15} />
                            Add User
                        </button>
                    </div>

                    <div className="user-list">

                        <div className="user-row">
                            <div className="user-avatar">AK</div>

                            <div>
                                <strong>Admin User</strong>
                                <span>Administrator</span>
                            </div>

                            <span className="role-badge admin">
                                Admin
                            </span>
                        </div>

                        <div className="user-row">
                            <div className="user-avatar">RS</div>

                            <div>
                                <strong>Research Team</strong>
                                <span>Knowledge User</span>
                            </div>

                            <span className="role-badge user">
                                User
                            </span>
                        </div>

                        <div className="user-row">
                            <div className="user-avatar">PM</div>

                            <div>
                                <strong>Policy Manager</strong>
                                <span>Knowledge User</span>
                            </div>

                            <span className="role-badge user">
                                User
                            </span>
                        </div>

                    </div>
                </section>

                <section className="panel">

                    <div className="panel-header">
                        <div>
                            <h3>Governance</h3>
                            <p>
                                Knowledge quality and access controls.
                            </p>
                        </div>
                    </div>

                    <div className="governance-list">

                        <div className="governance-item">
                            <div className="governance-icon">
                                <ShieldCheck size={17} />
                            </div>

                            <div>
                                <strong>Evidence verification</strong>
                                <span>
                                    Enabled for all responses
                                </span>
                            </div>

                            <span className="enabled-badge">
                                Enabled
                            </span>
                        </div>

                        <div className="governance-item">
                            <div className="governance-icon">
                                <FileCheck size={17} />
                            </div>

                            <div>
                                <strong>Version control</strong>
                                <span>
                                    Active documents only
                                </span>
                            </div>

                            <span className="enabled-badge">
                                Active
                            </span>
                        </div>

                        <div className="governance-item">
                            <div className="governance-icon">
                                <Settings size={17} />
                            </div>

                            <div>
                                <strong>Access control</strong>
                                <span>
                                    Role-based permissions
                                </span>
                            </div>

                            <span className="enabled-badge">
                                Active
                            </span>
                        </div>

                    </div>
                </section>

            </div>

        </div>
    );
}

export default AdminCenter;