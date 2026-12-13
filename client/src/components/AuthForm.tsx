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

  function fillDemoCredentials() {
    setMode("login");
    setEmail("demo@sweety.app");
    setPassword("Password123!");
    setError(null);
  }

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="brand-header">
          <span className="brand-badge">Sweety</span>
          <h1>Blood Glucose Tracker</h1>
          <p className="muted">
            {mode === "login"
              ? "Sign in to record readings and view your reports."
              : "Create an account to start tracking your glucose."}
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

        <form onSubmit={handleSubmit} className="stack">
          {mode === "register" && (
            <label className="field">
              <span>Name</span>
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
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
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
              ? "Please wait..."
              : mode === "login"
                ? "Log in"
                : "Create account"}
          </button>

          {mode === "login" && (
            <button
              type="button"
              className="btn secondary"
              onClick={fillDemoCredentials}
            >
              Fill demo user (demo@sweety.app)
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
