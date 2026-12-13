import { useCallback, useEffect, useState } from "react";
import { api, getStoredToken, setStoredToken } from "./api";
import { AuthForm } from "./components/AuthForm";
import { ReadingForm } from "./components/ReadingForm";
import { ReadingsTable } from "./components/ReadingsTable";
import { DailySlotChecklist, ReportsSection } from "./components/ReportsSection";
import type {
  PaginationInfo,
  Reading,
  ReadingSlotLabel,
  ReportsResponse,
  User,
} from "./types";

function getTodayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(() => !getStoredToken());

  const [readings, setReadings] = useState<Reading[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [editingReading, setEditingReading] = useState<Reading | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso());
  const [reports, setReports] = useState<ReportsResponse | null>(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      return;
    }

    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setStoredToken(null))
      .finally(() => setAuthChecked(true));
  }, []);

  const loadReadings = useCallback(async (page: number) => {
    const res = await api.listReadings(page, 20);
    setReadings(res.readings);
    setPagination(res.pagination);
  }, []);

  const loadReports = useCallback(async (date: string) => {
    setLoadingReports(true);
    try {
      const res = await api.getReports(date);
      setReports(res);
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    Promise.all([api.listReadings(1, 20), api.getReports(selectedDate)])
      .then(([readingsRes, reportsRes]) => {
        if (cancelled) return;
        setReadings(readingsRes.readings);
        setPagination(readingsRes.pagination);
        setReports(reportsRes);
        setBannerError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setBannerError(err instanceof Error ? err.message : "Failed to load data.");
      });

    return () => {
      cancelled = true;
    };
  }, [user, selectedDate]);

  async function handleSaveReading(payload: {
    date: string;
    slot: ReadingSlotLabel;
    value: number;
  }) {
    if (editingReading) {
      await api.updateReading(editingReading.id, payload);
      setEditingReading(null);
    } else {
      await api.createReading(payload);
    }
    await Promise.all([loadReadings(pagination.page), loadReports(selectedDate)]);
  }

  async function handleDeleteReading(id: number) {
    setBannerError(null);
    try {
      await api.deleteReading(id);
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
      await Promise.all([loadReadings(pagination.page), loadReports(selectedDate)]);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Could not delete reading.");
    }
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setReadings([]);
    setReports(null);
    setEditingReading(null);
  }

  if (!authChecked) {
    return <div className="loading-screen">Loading Sweety...</div>;
  }

  if (!user) {
    return <AuthForm onSuccess={setUser} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-inline">
            <span className="brand-mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
              </svg>
            </span>
            <span className="brand-name">Sweety</span>
            <span className="brand-divider" aria-hidden="true">/</span>
            <span className="brand-subtitle">Blood glucose logbook</span>
          </div>

          <div className="user-bar">
            <span className="user-pill">
              <span className="status-dot normal" aria-hidden="true" />
              {user.name}
            </span>
            <button type="button" className="btn small ghost" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {bannerError && (
          <div className="alert error" role="alert">
            {bannerError}
          </div>
        )}

        <div className="dashboard-grid">
          <div className="stack">
            <ReadingForm
              key={editingReading ? `edit-${editingReading.id}` : "create"}
              editingReading={editingReading}
              onCancelEdit={() => setEditingReading(null)}
              onSubmit={handleSaveReading}
            />
            {reports && <DailySlotChecklist summary={reports.daily} />}
          </div>

          <ReportsSection
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            reports={reports}
            loading={loadingReports}
          />
        </div>

        <ReadingsTable
          readings={readings}
          pagination={pagination}
          onPageChange={(page) => void loadReadings(page)}
          onEdit={setEditingReading}
          onDelete={(id) => void handleDeleteReading(id)}
        />
      </main>
    </div>
  );
}

export default App;
