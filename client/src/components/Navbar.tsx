import { useAuth } from "../context/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-inline">
          <span className="brand-mark" aria-hidden="true">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
            </svg>
          </span>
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
