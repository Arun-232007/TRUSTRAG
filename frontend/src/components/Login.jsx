import { useState } from "react";
import {
    ShieldCheck,
    Mail,
    Lock,
    User,
    ArrowRight,
    Sparkles,
    AlertCircle,
    CheckCircle2,
    Eye,
    EyeOff,
} from "lucide-react";

import { constantTimeEqual, generateSalt, hashPassword } from "../utils/crypto";

function Login({ onLogin }) {
    const [isRegister, setIsRegister] = useState(false);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [role, setRole] = useState("User");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const resetMessages = () => {
        setError("");
        setSuccess("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        resetMessages();

        const normalizedEmail = email.trim().toLowerCase();

        // ---------------- REGISTER ----------------
        if (isRegister) {
            if (!name.trim()) {
                setError("Please enter your full name.");
                return;
            }

            if (!normalizedEmail) {
                setError("Please enter your email.");
                return;
            }

            if (password.length < 8) {
                setError("Password must contain at least 8 characters.");
                return;
            }

            const existingUsers = JSON.parse(
                localStorage.getItem("trustrag_users") || "[]"
            );

            const alreadyExists = existingUsers.some(
                (user) => user.email === normalizedEmail
            );

            if (alreadyExists) {
                setError(
                    "An account with this email already exists. Please sign in."
                );
                return;
            }

            let salt = "";
            let passwordHash = "";
            try {
                salt = generateSalt();
                passwordHash = await hashPassword(password, salt);
            } catch (err) {
                setError(err.message);
                return;
            }

            const newUser = {
                name: name.trim(),
                email: normalizedEmail,
                salt,
                passwordHash,
                role,
            };

            localStorage.setItem(
                "trustrag_users",
                JSON.stringify([...existingUsers, newUser])
            );

            setSuccess(
                "Account created securely. Please sign in."
            );

            // Go back to login.
            setIsRegister(false);

            setPassword("");

            return;
        }

        // ---------------- LOGIN ----------------

        const existingUsers = JSON.parse(
            localStorage.getItem("trustrag_users") || "[]"
        );

        const candidate = existingUsers.find(
            (user) =>
                user.email === normalizedEmail &&
                user.role === role
        );

        if (!candidate) {
            setError(
                "Invalid email, password, or role. Please register first."
            );
            return;
        }

        let valid = false;
        if (candidate.passwordHash && candidate.salt) {
            try {
                const attemptHash = await hashPassword(password, candidate.salt);
                valid = constantTimeEqual(attemptHash, candidate.passwordHash);
            } catch (err) {
                setError(err.message);
                return;
            }
        } else if (typeof candidate.password === "string") {
            valid = constantTimeEqual(password, candidate.password);
            if (valid) {
                try {
                    const salt = generateSalt();
                    const passwordHash = await hashPassword(password, salt);
                    const upgraded = existingUsers.map((u) =>
                        u.email === candidate.email && u.role === candidate.role
                            ? { name: u.name, email: u.email, role: u.role, salt, passwordHash }
                            : u
                    );
                    localStorage.setItem("trustrag_users", JSON.stringify(upgraded));
                } catch {
                    // Keep demo login working if hashing fails unexpectedly
                }
            }
        }

        if (!valid) {
            setError(
                "Invalid email, password, or role. Please register first."
            );
            return;
        }

        // Correct login
        onLogin(candidate.role);
    };

    const switchMode = () => {
        setIsRegister(!isRegister);
        resetMessages();
        setPassword("");
    };

    return (
        <div
            style={{
                minHeight: "100vh",
                background: "var(--background)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "30px",
            }}
        >
            <div className="login-container">

                {/* LEFT SIDE */}

                <div className="login-brand-panel">
                    <div className="login-brand-icon">
                        <ShieldCheck size={31} />
                    </div>

                    <div className="login-brand-name">
                        TRUSTRAG
                    </div>

                    <h1>
                        Knowledge you can
                        <br />
                        actually verify.
                    </h1>

                    <p>
                        An evidence-grounded AI knowledge and decision
                        support system for reliable organizational
                        information.
                    </p>

                    <div className="login-features">

                        <div>
                            <ShieldCheck size={17} />
                            Evidence-backed answers
                        </div>

                        <div>
                            <Sparkles size={17} />
                            AI-powered knowledge retrieval
                        </div>

                        <div>
                            <User size={17} />
                            Role-based access
                        </div>

                    </div>
                </div>

                {/* RIGHT SIDE */}

                <div className="login-form-panel">

                    <div className="login-heading">

                        <span className="eyebrow">
                            {isRegister
                                ? "CREATE ACCOUNT"
                                : "WELCOME BACK"}
                        </span>

                        <h2>
                            {isRegister
                                ? "Create your account"
                                : "Sign in to TrustRAG"}
                        </h2>

                        <p>
                            {isRegister
                                ? "Create an account to access the knowledge system."
                                : "Access your organization's trusted knowledge."}
                        </p>

                    </div>

                    {/* ERROR */}

                    {error && (
                        <div className="login-message error">
                            <AlertCircle size={17} />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* SUCCESS */}

                    {success && (
                        <div className="login-message success">
                            <CheckCircle2 size={17} />
                            <span>{success}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>

                        {/* NAME */}

                        {isRegister && (
                            <div className="login-field">
                                <label>Full Name</label>

                                <div className="login-input">
                                    <User size={17} />

                                    <input
                                        type="text"
                                        placeholder="Enter your name"
                                        value={name}
                                        onChange={(e) =>
                                            setName(e.target.value)
                                        }
                                    />
                                </div>
                            </div>
                        )}

                        {/* EMAIL */}

                        <div className="login-field">
                            <label>Email</label>

                            <div className="login-input">
                                <Mail size={17} />

                                <input
                                    type="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(e) =>
                                        setEmail(e.target.value)
                                    }
                                    required
                                />
                            </div>
                        </div>

                        {/* PASSWORD */}

                        <div className="login-field">
                            <label>Password</label>

                            <div className="login-input">
                                <Lock size={17} />

                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder={isRegister ? "At least 8 characters" : "Enter password"}
                                    autoComplete={isRegister ? "new-password" : "current-password"}
                                    value={password}
                                    onChange={(e) =>
                                        setPassword(e.target.value)
                                    }
                                    required
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "var(--text-muted)",
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        padding: 0,
                                    }}
                                >
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        {/* ROLE */}

                        <div className="login-field">
                            <label>
                                {isRegister
                                    ? "Create account as"
                                    : "Login as"}
                            </label>

                            <div className="role-selection">

                                <button
                                    type="button"
                                    className={
                                        role === "User"
                                            ? "role-button selected"
                                            : "role-button"
                                    }
                                    onClick={() => {
                                        setRole("User");
                                        resetMessages();
                                    }}
                                >
                                    <User size={17} />
                                    End User
                                </button>

                                <button
                                    type="button"
                                    className={
                                        role === "Admin"
                                            ? "role-button selected"
                                            : "role-button"
                                    }
                                    onClick={() => {
                                        setRole("Admin");
                                        resetMessages();
                                    }}
                                >
                                    <ShieldCheck size={17} />
                                    Admin
                                </button>

                            </div>
                        </div>

                        <button
                            type="submit"
                            className="primary-button login-submit"
                        >
                            {isRegister
                                ? "Create Account"
                                : "Sign In"}

                            <ArrowRight size={17} />
                        </button>

                    </form>

                    {/* SWITCH */}

                    <div className="login-switch">

                        {isRegister
                            ? "Already have an account?"
                            : "Don't have an account?"}

                        <button onClick={switchMode}>
                            {isRegister
                                ? "Sign in"
                                : "Register"}
                        </button>

                    </div>

                </div>
            </div>

            <style>{`

        .login-container {
          width: 100%;
          max-width: 980px;
          min-height: 600px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 24px;
          box-shadow: var(--shadow-lg);
          display: grid;
          grid-template-columns: 1fr 1fr;
          overflow: hidden;
        }

        .login-brand-panel {
          background: linear-gradient(
            145deg,
            var(--primary),
            var(--primary-dark)
          );
          color: white;
          padding: 55px 45px;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .login-brand-icon {
          width: 58px;
          height: 58px;
          border-radius: 17px;
          background: rgba(255,255,255,0.18);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 25px;
        }

        .login-brand-name {
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.12em;
          margin-bottom: 12px;
          opacity: 0.85;
        }

        .login-brand-panel h1 {
          font-size: 38px;
          line-height: 1.15;
          margin: 0 0 18px;
        }

        .login-brand-panel p {
          font-size: 15px;
          line-height: 1.7;
          opacity: 0.9;
          max-width: 390px;
        }

        .login-features {
          margin-top: 35px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .login-features div {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 13px;
        }

        .login-form-panel {
          padding: 45px;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .login-heading {
          margin-bottom: 24px;
        }

        .login-heading h2 {
          margin: 8px 0;
          font-size: 29px;
          color: var(--text);
        }

        .login-heading p {
          margin: 0;
          color: var(--text-secondary);
          font-size: 13px;
        }

        .login-field {
          margin-bottom: 17px;
        }

        .login-field label {
          display: block;
          margin-bottom: 7px;
          font-size: 13px;
          font-weight: 600;
          color: var(--text);
        }

        .login-input {
          height: 44px;
          border: 1px solid var(--border);
          border-radius: 10px;
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 0 13px;
          background: var(--surface);
          color: var(--text-muted);
        }

        .login-input:focus-within {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px var(--primary-light);
        }

        .login-input input {
          border: none;
          outline: none;
          width: 100%;
          background: transparent;
          color: var(--text);
          font-size: 13px;
        }

        .role-selection {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }

        .role-button {
          height: 44px;
          border-radius: 10px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text-secondary);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-weight: 600;
          cursor: pointer;
        }

        .role-button.selected {
          border: 2px solid var(--primary);
          background: var(--primary-light);
          color: var(--primary-dark);
        }

        .login-submit {
          width: 100%;
          justify-content: center;
          padding: 13px;
          margin-top: 5px;
        }

        .login-message {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 11px 13px;
          border-radius: 10px;
          font-size: 12px;
          margin-bottom: 18px;
        }

        .login-message.error {
          background: #fff0f2;
          border: 1px solid #f3c6cf;
          color: var(--danger);
        }

        .login-message.success {
          background: var(--success-light);
          border: 1px solid #c9eadc;
          color: var(--success);
        }

        .login-switch {
          text-align: center;
          margin-top: 22px;
          color: var(--text-secondary);
          font-size: 13px;
        }

        .login-switch button {
          border: none;
          background: transparent;
          color: var(--primary);
          font-weight: 700;
          margin-left: 5px;
          cursor: pointer;
        }

        @media (max-width: 750px) {
          .login-container {
            grid-template-columns: 1fr;
          }

          .login-brand-panel {
            display: none;
          }

          .login-form-panel {
            padding: 30px;
          }
        }

      `}</style>
        </div>
    );
}

export default Login;