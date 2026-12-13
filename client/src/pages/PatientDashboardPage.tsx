import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "../api";
import { Navbar } from "../components/Navbar";
import { ReadingForm } from "../components/ReadingForm";
import { ReadingsTable } from "../components/ReadingsTable";
import { DailySlotChecklist, ReportsSection } from "../components/ReportsSection";
import type {
  PaginationInfo,
  Reading,
  ReadingFilters,
  ReadingSlotLabel,
  ReportsResponse,
} from "../types";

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

export function PatientDashboardPage() {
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
  }, [selectedDate, filters]);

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

  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        {bannerError && (
          <div className="alert error" role="alert">
            {bannerError}
          </div>
        )}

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
      </main>
    </div>
  );
}
