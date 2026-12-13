import { useCallback, useEffect, useRef, useState } from "react";
import { Toaster, toast } from "sonner";
import { api, getStoredToken, setStoredToken } from "./api";
import { AuthForm } from "./components/AuthForm";
import { DoctorPortal } from "./components/DoctorPortal";
import { ReadingForm } from "./components/ReadingForm";
import { ReadingsTable } from "./components/ReadingsTable";
import { DailySlotChecklist, ReportsSection } from "./components/ReportsSection";
import type {
  PaginationInfo,
  Reading,
  ReadingFilters,
  ReadingSlotLabel,
  ReportsResponse,
  User,
} from "./types";

const PAGE_SIZE = 10;

const INITIAL_FILTERS: ReadingFilters = {
  date: "",
  month: "",
  range: "",
  status: "",
};

function getTodayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(() => !getStoredToken());

  const [readings, setReadings] = useState<Reading[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loadingReadings, setLoadingReadings] = useState(false);
  const [filters, setFilters] = useState<ReadingFilters>(INITIAL_FILTERS);
  const [editingReading, setEditingReading] = useState<Reading | null>(null);
  const formContainerRef = useRef<HTMLDivElement | null>(null);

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

  const loadReadings = useCallback(
    async (page: number, activeFilters: ReadingFilters) => {
      setLoadingReadings(true);
      try {
        const res = await api.listReadings(page, PAGE_SIZE, activeFilters);
        setReadings(res.readings);
        setPagination(res.pagination);
      } finally {
        setLoadingReadings(false);
      }
    },
    [],
  );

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
    if (!user || user.role === "DOCTOR") return;
    let cancelled = false;

    Promise.all([
      api.listReadings(1, PAGE_SIZE, filters),
      api.getReports(selectedDate),
    ])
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
  }, [user, selectedDate, filters]);

  async function handleSaveReading(payload: {
    date: string;
    slot: ReadingSlotLabel;
    value: number;
  }) {
    if (editingReading) {
      await api.updateReading(editingReading.id, payload);
      setEditingReading(null);
      toast.success("Reading updated");
    } else {
      await api.createReading(payload);
      toast.success("Reading added");
    }
    await Promise.all([
      loadReadings(pagination.page, filters),
      loadReports(selectedDate),
    ]);
  }

  async function handleDeleteReading(id: number) {
    setBannerError(null);
    try {
      await api.deleteReading(id);
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
      toast.success("Reading deleted");
      const nextPage =
        readings.length === 1 && pagination.page > 1
          ? pagination.page - 1
          : pagination.page;
      await Promise.all([
        loadReadings(nextPage, filters),
        loadReports(selectedDate),
      ]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not delete reading.";
      setBannerError(message);
      toast.error(message);
    }
  }

  function handleStartEdit(reading: Reading) {
    setEditingReading(reading);
    formContainerRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }

  function handleDateChange(nextDate: string) {
    setSelectedDate(nextDate);
    setReports(null);
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setReadings([]);
    setReports(null);
    setEditingReading(null);
    toast("Signed out");
  }

  return (
    <>
      <Toaster position="bottom-right" richColors />

      {!authChecked ? (
        <div className="loading-screen">Loading Sweety...</div>
      ) : !user ? (
        <AuthForm
          onSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            toast.success(`Signed in as ${loggedInUser.name}`);
          }}
        />
      ) : (
        <div className="app-shell">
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
                <span className="brand-subtitle">Blood glucose logbook</span>
              </div>

              <div className="user-bar">
                <span className="user-pill">
                  <span className="status-dot normal" aria-hidden="true" />
                  {user.name}
                </span>
                <button
                  type="button"
                  className="btn small ghost"
                  onClick={handleLogout}
                >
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

            {user.role === "DOCTOR" ? (
              <DoctorPortal
                selectedDate={selectedDate}
                onDateChange={handleDateChange}
              />
            ) : (
              <>
                <div className="dashboard-grid">
                  <div className="stack" ref={formContainerRef}>
                    <ReadingForm
                      key={editingReading ? `edit-${editingReading.id}` : "create"}
                      editingReading={editingReading}
                      onCancelEdit={() => setEditingReading(null)}
                      onSubmit={handleSaveReading}
                    />
                    <DailySlotChecklist
                      summary={reports?.daily}
                      loading={loadingReports || !reports}
                    />
                  </div>

                  <ReportsSection
                    selectedDate={selectedDate}
                    onDateChange={handleDateChange}
                    reports={reports}
                    loading={loadingReports || !reports}
                  />
                </div>

                <ReadingsTable
                  readings={readings}
                  pagination={pagination}
                  filters={filters}
                  loading={loadingReadings}
                  onFiltersChange={setFilters}
                  onPageChange={(page) => void loadReadings(page, filters)}
                  onEdit={handleStartEdit}
                  onDelete={(id) => void handleDeleteReading(id)}
                />
              </>
            )}
          </main>
        </div>
      )}
    </>
  );
}

export default App;
