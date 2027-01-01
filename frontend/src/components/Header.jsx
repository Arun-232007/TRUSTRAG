import { useEffect, useState } from "react";
import {
    Bell,
    Search,
    CircleCheck,
    AlertCircle,
} from "lucide-react";

import api from "../services/api";

function Header({ role = "User", onQuickSearch }) {
    const isAdmin = role === "Admin";
    const [searchText, setSearchText] = useState("");
    const [apiOnline, setApiOnline] = useState(null);

    useEffect(() => {
        let active = true;
        api.health()
            .then(() => {
                if (active) setApiOnline(true);
            })
            .catch(() => {
                if (active) setApiOnline(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleSearchKeyDown = (event) => {
        if (event.key === "Enter" && searchText.trim() && onQuickSearch) {
            onQuickSearch(searchText.trim());
            setSearchText("");
        }
    };

    return (
        <header className="top-header">
            <div className="header-search">
                <Search size={18} />

                <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Ask TrustRAG or search policies (press Enter)..."
                    aria-label="Quick ask TrustRAG"
                />
            </div>

            <div className="header-actions">
                <div
                    className="knowledge-status"
                    style={
                        apiOnline === false
                            ? { color: "var(--danger)", background: "#fff0f2", borderColor: "#f3c6cf" }
                            : undefined
                    }
                    title={
                        apiOnline === null
                            ? "Checking backend connection"
                            : apiOnline
                              ? "FastAPI backend is reachable"
                              : "Backend is currently offline"
                    }
                >
                    {apiOnline === false ? (
                        <AlertCircle size={16} />
                    ) : (
                        <CircleCheck size={16} />
                    )}
                    {apiOnline === null
                        ? "Checking API"
                        : apiOnline
                          ? "Knowledge Live"
                          : "API Offline"}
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
                        <strong>{isAdmin ? "Admin" : "End User"}</strong>
                        <span>{isAdmin ? "Administrator" : "User"}</span>
                    </div>
                </div>
            </div>
        </header>
    );
}

export default Header;
