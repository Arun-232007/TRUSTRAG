import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Keep UI resilient without exposing internal stack traces to end users.
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            background: "var(--background, #fff8fb)",
            color: "var(--text, #241b22)",
          }}
        >
          <div
            style={{
              maxWidth: "460px",
              width: "100%",
              padding: "32px",
              background: "#ffffff",
              border: "1px solid var(--border, #f1dce5)",
              borderRadius: "18px",
              textAlign: "center",
              boxShadow: "0 12px 32px rgba(93, 38, 61, 0.09)",
            }}
          >
            <AlertTriangle size={34} style={{ color: "var(--danger, #d94b62)", marginBottom: "12px" }} />
            <h1 style={{ margin: "0 0 8px", fontSize: "22px" }}>
              Something went wrong
            </h1>
            <p style={{ margin: "0 0 22px", color: "var(--text-secondary, #766a72)", fontSize: "13px", lineHeight: 1.6 }}>
              TrustRAG ran into an unexpected display error. Reload the page to safely continue.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="primary-button"
              style={{ margin: "0 auto", display: "inline-flex", alignItems: "center", gap: "8px" }}
            >
              <RotateCcw size={16} />
              Reload TrustRAG
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
