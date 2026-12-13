import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type {
  AssignedPatient,
  PaginationInfo,
  Reading,
  ReadingFilters,
  ReportsResponse,
} from "../types";
import { ReadingsTable } from "./ReadingsTable";
import { DailySlotChecklist, ReportsSection } from "./ReportsSection";

interface DoctorPortalProps {
  selectedDate: string;
  onDateChange: (nextDate: string) => void;
}

const EMPTY_FILTERS: ReadingFilters = {
  date: "",
  month: "",
  range: "",
  status: "",
};

const PATIENT_PAGE_SIZE = 25;
const READING_PAGE_SIZE = 10;

export function DoctorPortal({ selectedDate, onDateChange }: DoctorPortalProps) {
  const [patients, setPatients] = useState<AssignedPatient[]>([]);
  const [patientPagination, setPatientPagination] = useState<PaginationInfo>({
    page: 1,
    limit: PATIENT_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingPatients, setLoadingPatients] = useState(true);

  const [selectedPatient, setSelectedPatient] = useState<AssignedPatient | null>(
    null,
  );
  const [reports, setReports] = useState<ReportsResponse | null>(null);
  const [loadingReports, setLoadingReports] = useState(false);

  const [readings, setReadings] = useState<Reading[]>([]);
  const [readingsPagination, setReadingsPagination] = useState<PaginationInfo>({
    page: 1,
    limit: READING_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [loadingReadings, setLoadingReadings] = useState(false);
  const [filters, setFilters] = useState<ReadingFilters>(EMPTY_FILTERS);
  const [error, setError] = useState<string | null>(null);

  const fetchPatients = useCallback(
    async (search: string, page: number) => {
      setLoadingPatients(true);
      try {
        const res = await api.listDoctorPatients(
          search,
          page,
          PATIENT_PAGE_SIZE,
        );
        setPatients(res.patients);
        setPatientPagination(res.pagination);
        setSelectedPatient((prev) => prev ?? res.patients[0] ?? null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load patients.",
        );
      } finally {
        setLoadingPatients(false);
      }
    },
    [],
  );

  // Debounced server-side patient search (handles 100+ patients cleanly)
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchPatients(searchQuery, 1);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchPatients]);

  const selectedPatientId = selectedPatient?.id ?? null;

  // Fetch reports + readings whenever selected patient, date, or filters change
  useEffect(() => {
    if (!selectedPatientId) return;
    let cancelled = false;

    Promise.all([
      api.getDoctorPatientReports(selectedPatientId, selectedDate),
      api.getDoctorPatientReadings(selectedPatientId, 1, READING_PAGE_SIZE, filters),
    ])
      .then(([reportsRes, readingsRes]) => {
        if (cancelled) return;
        setReports(reportsRes);
        setReadings(readingsRes.readings);
        setReadingsPagination(readingsRes.pagination);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load patient clinical data.",
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingReports(false);
          setLoadingReadings(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPatientId, selectedDate, filters]);

  async function handleReadingPageChange(page: number) {
    if (!selectedPatientId) return;
    setLoadingReadings(true);
    try {
      const res = await api.getDoctorPatientReadings(
        selectedPatientId,
        page,
        READING_PAGE_SIZE,
        filters,
      );
      setReadings(res.readings);
      setReadingsPagination(res.pagination);
    } finally {
      setLoadingReadings(false);
    }
  }

  function handleSelectPatient(patient: AssignedPatient) {
    if (patient.id === selectedPatientId) return;
    setSelectedPatient(patient);
    setReports(null);
    setLoadingReports(true);
    setLoadingReadings(true);
  }

  function handleDateUpdate(nextDate: string) {
    setReports(null);
    setLoadingReports(true);
    onDateChange(nextDate);
  }

  function handleFiltersChange(nextFilters: ReadingFilters) {
    setLoadingReadings(true);
    setFilters(nextFilters);
  }

  return (
    <div className="stack">
      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}

      <div className="doctor-shell">
        <aside className="doctor-sidebar card">
          <div className="card-header">
            <h2>Patients</h2>
            <span className="muted small tabular">
              {patientPagination.total} assigned
            </span>
          </div>

          <input
            type="search"
            className="search-input"
            aria-label="Search assigned patients"
            placeholder="Search name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          {loadingPatients ? (
            <div className="stack-sm">
              <span className="skeleton skeleton-line" style={{ height: "48px" }} />
              <span className="skeleton skeleton-line" style={{ height: "48px" }} />
              <span className="skeleton skeleton-line" style={{ height: "48px" }} />
            </div>
          ) : patients.length === 0 ? (
            <p className="empty-state">
              {searchQuery.trim()
                ? "No matching patients found."
                : "No patients assigned to you yet."}
            </p>
          ) : (
            <>
              <ul className="patient-list patient-scroll">
                {patients.map((p) => {
                  const active = p.id === selectedPatientId;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className={active ? "patient-item active" : "patient-item"}
                        onClick={() => handleSelectPatient(p)}
                      >
                        <div className="patient-meta">
                          <div className="patient-name">{p.name}</div>
                          <div className="muted small patient-email">{p.email}</div>
                        </div>
                        <span className="muted small tabular">
                          {p.readingCount}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {patientPagination.totalPages > 1 && (
                <div className="pagination-bar">
                  <button
                    type="button"
                    className="btn small secondary"
                    disabled={patientPagination.page <= 1}
                    onClick={() =>
                      void fetchPatients(searchQuery, patientPagination.page - 1)
                    }
                  >
                    Prev
                  </button>
                  <span className="muted small tabular">
                    {patientPagination.page} / {patientPagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn small secondary"
                    disabled={
                      patientPagination.page >= patientPagination.totalPages
                    }
                    onClick={() =>
                      void fetchPatients(searchQuery, patientPagination.page + 1)
                    }
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </aside>

        <div className="stack">
          {selectedPatient ? (
            <>
              <div className="card patient-banner">
                <div>
                  <span className="muted small">Selected patient</span>
                  <h2>{selectedPatient.name}</h2>
                </div>
                <span className="muted small tabular">
                  {selectedPatient.email} · {selectedPatient.readingCount} total readings
                </span>
              </div>

              <ReportsSection
                selectedDate={selectedDate}
                onDateChange={handleDateUpdate}
                reports={reports}
                loading={loadingReports || !reports}
              />

              <DailySlotChecklist
                summary={reports?.daily}
                loading={loadingReports || !reports}
              />

              <ReadingsTable
                readings={readings}
                pagination={readingsPagination}
                filters={filters}
                loading={loadingReadings}
                readOnly
                onFiltersChange={handleFiltersChange}
                onPageChange={(page) => void handleReadingPageChange(page)}
              />
            </>
          ) : (
            <div className="card empty-state">
              Select an assigned patient from the sidebar to view their clinical
              reports and reading history.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
