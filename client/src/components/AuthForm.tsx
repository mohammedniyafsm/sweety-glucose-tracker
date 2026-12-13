import { useState, type FormEvent } from "react";
import { api, setStoredToken } from "../api";
import type { User } from "../types";

interface AuthFormProps {
  onSuccess: (user: User) => void;
}

export function AuthForm({ onSuccess }: AuthFormProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result =
        mode === "register"
          ? await api.register({ name, email, password })
          : await api.login({ email, password });

      setStoredToken(result.token);
      onSuccess(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCredentials(demoEmail: string) {
    setMode("login");
    setEmail(demoEmail);
    setPassword("Password123!");
    setError(null);
  }

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="brand-header">
          <div className="brand-inline">
            <span className="brand-mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
              </svg>
            </span>
            <span className="brand-name">Sweety</span>
          </div>
          <h1>Blood glucose logbook</h1>
          <p className="muted small">
            {mode === "login"
              ? "Sign in to record daily readings and review your clinical summaries"
              : "Create a patient account to track your daily blood glucose"}
          </p>
        </div>

        <div className="tab-row" role="tablist">
          <button
            type="button"
            className={mode === "login" ? "tab active" : "tab"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
          >
            Log in
          </button>
          <button
            type="button"
            className={mode === "register" ? "tab active" : "tab"}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm">
          {mode === "register" && (
            <label className="field">
              <span>Full name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mohammed"
                required
              />
            </label>
          )}

          <label className="field">
            <span>Email address</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="patient@example.com"
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
              minLength={6}
            />
          </label>

          {error && (
            <div className="alert error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn primary" disabled={submitting}>
            {submitting
              ? "Signing in..."
              : mode === "login"
                ? "Log in"
                : "Create account"}
          </button>

          {mode === "login" && (
            <div className="stack-sm">
              <button
                type="button"
                className="btn secondary"
                onClick={() => fillDemoCredentials("demo@sweety.app")}
              >
                Use demo patient (demo@sweety.app)
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => fillDemoCredentials("doctor@sweety.app")}
              >
                Use demo doctor (doctor@sweety.app)
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
