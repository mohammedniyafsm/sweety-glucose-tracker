import { useAuth } from "../context/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-inline">
          <img
            src="/sweety-logo.svg"
            alt="Sweety logo"
            className="brand-logo"
          />
          <span className="brand-name">Sweety</span>
          <span className="brand-divider" aria-hidden="true">
            /
          </span>
          <span className="brand-subtitle">
            {user.role === "DOCTOR" ? "Doctor portal" : "Blood glucose logbook"}
          </span>
        </div>

        <div className="user-bar">
          <span className="user-pill">
            <span className="status-dot normal" aria-hidden="true" />
            {user.name}
          </span>
          <button type="button" className="btn small ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
