import { useState } from "react";

import {
  LayoutDashboard,
  FileText,
  MessageSquare,
  Upload,
  History,
  Settings,
  ShieldCheck,
  AlertTriangle,
  Search,
  LogOut,
} from "lucide-react";

import Header from "./components/Header";
import Dashboard from "./components/Dashboard";
import UploadPage from "./components/Upload";
import DocumentList from "./components/DocumentList";
import Chat from "./components/Chat";
import QueryHistory from "./components/QueryHistory";
import Login from "./components/Login";

import "./styles/App.css";

function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [role, setRole] = useState("");
  const [activePage, setActivePage] = useState("dashboard");
  const [pendingQuestion, setPendingQuestion] = useState("");

  const handleAskFromDashboard = (question) => {
    setPendingQuestion(question);
    setActivePage("chat");
  };

  const handleLogin = (selectedRole) => {
    setRole(selectedRole);
    setLoggedIn(true);
    setActivePage("dashboard");
  };

  const handleLogout = () => {
    setLoggedIn(false);
    setRole("");
    setActivePage("dashboard");
  };

  // ---------------- LOGIN ----------------

  if (!loggedIn) {
    return <Login onLogin={handleLogin} />;
  }

  // ---------------- COMMON MENU ----------------

  const commonMenu = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      id: "chat",
      label: "Ask TrustRAG",
      icon: MessageSquare,
    },
    {
      id: "documents",
      label: "Knowledge Base",
      icon: FileText,
    },
    {
      id: "history",
      label: "Query History",
      icon: History,
    },
    {
      id: "evidence",
      label: "Evidence Explorer",
      icon: Search,
    },
  ];

  // ---------------- ADMIN ONLY ----------------

  const adminMenu = [
    {
      id: "upload",
      label: "Upload Documents",
      icon: Upload,
    },
    {
      id: "conflicts",
      label: "Conflicts",
      icon: AlertTriangle,
    },
  ];

  const menuItems =
    role === "Admin"
      ? [...commonMenu, ...adminMenu]
      : commonMenu;

  // ---------------- PAGE RENDER ----------------

  const renderPage = () => {
    switch (activePage) {
      case "dashboard":
        return (
          <Dashboard
            role={role}
            setActivePage={setActivePage}
            onAskQuestion={handleAskFromDashboard}
          />
        );

      case "chat":
        return (
          <Chat
            initialQuestion={pendingQuestion}
            onInitialQuestionConsumed={() => setPendingQuestion("")}
          />
        );

      case "documents":
        return <DocumentList />;

      case "history":
        return <QueryHistory />;

      case "upload":
        // Security check
        if (role !== "Admin") {
          return (
            <Dashboard
              role={role}
              setActivePage={setActivePage}
            />
          );
        }

        return (
          <UploadPage
            setActivePage={setActivePage}
          />
        );

      case "evidence":
        return (
          <div className="page">
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  TRACEABILITY
                </span>

                <h1>Evidence Explorer</h1>

                <p>
                  Search and inspect the evidence supporting
                  TrustRAG responses.
                </p>
              </div>
            </div>

            <div className="panel">
              <div className="evidence-card">
                <div className="evidence-document">
                  <FileText size={21} />

                  <div>
                    <strong>
                      Attendance Policy.pdf
                    </strong>

                    <span>
                      Page 4 · Section 3.2 · Version 3.2
                    </span>
                  </div>
                </div>

                <div className="quoted-evidence">
                  Students must maintain the required
                  attendance percentage according to the
                  applicable academic regulations.
                </div>
              </div>
            </div>
          </div>
        );

      case "conflicts":
        // Admin only
        if (role !== "Admin") {
          return (
            <Dashboard
              role={role}
              setActivePage={setActivePage}
            />
          );
        }

        return (
          <div className="page">
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  VERIFICATION CENTER
                </span>

                <h1>Conflicts</h1>

                <p>
                  Review conflicting or potentially outdated
                  information detected across knowledge sources.
                </p>
              </div>
            </div>

            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Detected Conflicts</h2>

                  <p>
                    Review knowledge sources that may require
                    administrator attention.
                  </p>
                </div>
              </div>

              <div className="activity-list">

                <div className="activity-item">
                  <div className="activity-dot warning"></div>

                  <div>
                    <strong>
                      Scholarship eligibility criteria
                    </strong>

                    <span>
                      Two document versions contain different
                      eligibility requirements.
                    </span>
                  </div>
                </div>

                <div className="activity-item">
                  <div className="activity-dot warning"></div>

                  <div>
                    <strong>
                      Attendance condonation rule
                    </strong>

                    <span>
                      Older and current documents contain
                      different attendance conditions.
                    </span>
                  </div>
                </div>

              </div>
            </div>
          </div>
        );

      case "settings":
        return (
          <div className="page">
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  SYSTEM
                </span>

                <h1>Settings</h1>

                <p>
                  Configure TrustRAG knowledge and
                  verification preferences.
                </p>
              </div>
            </div>

            <div className="settings-grid">

              <div className="panel">

                <div className="panel-heading">
                  <div>
                    <h2>Knowledge Settings</h2>

                    <p>
                      Configure evidence and document
                      verification behaviour.
                    </p>
                  </div>
                </div>

                <div className="setting-row">
                  <div>
                    <strong>
                      Version Awareness
                    </strong>

                    <span>
                      Prefer currently effective documents.
                    </span>
                  </div>

                  <div className="toggle active"></div>
                </div>

                <div className="setting-row">
                  <div>
                    <strong>
                      Conflict Detection
                    </strong>

                    <span>
                      Detect conflicting knowledge sources.
                    </span>
                  </div>

                  <div className="toggle active"></div>
                </div>

                <div className="setting-row">
                  <div>
                    <strong>
                      Evidence Requirement
                    </strong>

                    <span>
                      Require supporting evidence for answers.
                    </span>
                  </div>

                  <div className="toggle active"></div>
                </div>

              </div>

              <div className="panel">

                <div className="panel-heading">
                  <div>
                    <h2>Account</h2>

                    <p>
                      Your current TrustRAG access level.
                    </p>
                  </div>
                </div>

                <div className="profile-large">

                  <div className="profile-avatar">
                    {role === "Admin" ? "A" : "U"}
                  </div>

                  <div>
                    <strong>
                      {role === "Admin"
                        ? "Administrator"
                        : "End User"}
                    </strong>

                    <span>
                      {role === "Admin"
                        ? "Administrator Account"
                        : "End User Account"}
                    </span>
                  </div>

                </div>

              </div>

            </div>
          </div>
        );

      default:
        return (
          <Dashboard
            role={role}
            setActivePage={setActivePage}
          />
        );
    }
  };

  // ---------------- MAIN APP ----------------

  return (
    <div className="app-shell">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">

          <div className="brand-icon">
            <ShieldCheck size={21} />
          </div>

          <div>
            <strong>TrustRAG</strong>
            <span>
              Knowledge Intelligence
            </span>
          </div>

        </div>

        <div className="sidebar-section">

          <span className="sidebar-label">
            WORKSPACE
          </span>

          <nav className="sidebar-nav">

            {menuItems.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  className={
                    activePage === item.id
                      ? "sidebar-item active"
                      : "sidebar-item"
                  }
                  onClick={() =>
                    setActivePage(item.id)
                  }
                >
                  <Icon size={18} />

                  <span>
                    {item.label}
                  </span>
                </button>
              );
            })}

          </nav>

        </div>

        <div className="sidebar-bottom">

          {/* SETTINGS */}

          <button
            type="button"
            className={
              activePage === "settings"
                ? "sidebar-item active"
                : "sidebar-item"
            }
            onClick={() =>
              setActivePage("settings")
            }
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>

          {/* PROFILE */}

          <div className="admin-card">

            <div className="admin-avatar">
              {role === "Admin" ? "A" : "U"}
            </div>

            <div>

              <strong>
                {role === "Admin"
                  ? "Administrator"
                  : "End User"}
              </strong>

              <span>
                {role === "Admin"
                  ? "Admin"
                  : "User"}
              </span>

            </div>

          </div>

          {/* LOGOUT */}

          <button
            type="button"
            className="sidebar-item logout-button"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main-area">

        <Header role={role} />

        {renderPage()}

      </main>

    </div>
  );
}

export default App;