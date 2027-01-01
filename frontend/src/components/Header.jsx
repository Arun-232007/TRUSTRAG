import {
    Bell,
    Search,
    CircleCheck,
} from "lucide-react";

function Header({ role = "User" }) {
    const isAdmin = role === "Admin";

    return (
        <header className="top-header">

            <div className="header-search">

                <Search size={18} />

                <input
                    type="text"
                    placeholder="Search knowledge, documents or policies..."
                />

            </div>

            <div className="header-actions">

                <div className="knowledge-status">
                    <CircleCheck size={16} />
                    Knowledge Live
                </div>

                <button
                    className="icon-button"
                    type="button"
                    aria-label="Notifications"
                    title="Notifications"
                >
                    <Bell size={19} />
                </button>

                <div className="profile-mini">

                    <div className="profile-avatar">
                        {isAdmin ? "A" : "U"}
                    </div>

                    <div>

                        <strong>
                            {isAdmin
                                ? "Admin"
                                : "End User"}
                        </strong>

                        <span>
                            {isAdmin
                                ? "Administrator"
                                : "User"}
                        </span>

                    </div>

                </div>

            </div>

        </header>
    );
}

export default Header;