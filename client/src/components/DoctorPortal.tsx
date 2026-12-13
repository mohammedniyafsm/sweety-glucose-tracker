import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { AssignedPatient, ReportsResponse } from "../types";
import { DailySlotChecklist, ReportsSection } from "./ReportsSection";

interface DoctorPortalProps {
  selectedDate: string;
  onDateChange: (nextDate: string) => void;
}

export function DoctorPortal({ selectedDate, onDateChange }: DoctorPortalProps) {
  const [patients, setPatients] = useState<AssignedPatient[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [reports, setReports] = useState<ReportsResponse | null>(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listDoctorPatients()
      .then((res) => {
        if (cancelled) return;
        setPatients(res.patients);
        if (res.patients[0]) {
          setSelectedPatientId(res.patients[0].id);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load patients.");
      })
      .finally(() => {
        if (!cancelled) setLoadingPatients(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedPatientId) return;
    let cancelled = false;

    api
      .getDoctorPatientReports(selectedPatientId, selectedDate)
      .then((res) => {
        if (cancelled) return;
        setReports(res);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load patient reports.");
      })
      .finally(() => {
        if (!cancelled) setLoadingReports(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPatientId, selectedDate]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q),
    );
  }, [patients, searchQuery]);

  function handleSelectPatient(id: number) {
    if (id === selectedPatientId) return;
    setSelectedPatientId(id);
    setReports(null);
    setLoadingReports(true);
  }

  function handleDateUpdate(nextDate: string) {
    setReports(null);
    setLoadingReports(true);
    onDateChange(nextDate);
  }

  return (
    <div className="stack">
      {error && (
        <div className="alert error" role="alert">
          {error}
        </div>
      )}

      <div className="dashboard-grid">
        <div className="stack">
          <section className="card">
            <div className="card-header">
              <h2>Assigned patients</h2>
              <span className="muted small tabular">
                {filteredPatients.length} / {patients.length}
              </span>
            </div>

            <input
              type="search"
              className="search-input"
              aria-label="Search assigned patients"
              placeholder="Search patient by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            {loadingPatients ? (
              <div className="stack-sm">
                <span className="skeleton skeleton-line" style={{ height: "44px" }} />
                <span className="skeleton skeleton-line" style={{ height: "44px" }} />
                <span className="skeleton skeleton-line" style={{ height: "44px" }} />
              </div>
            ) : filteredPatients.length === 0 ? (
              <p className="empty-state">
                {patients.length === 0
                  ? "No patients assigned to you yet."
                  : "No matching patients found."}
              </p>
            ) : (
              <ul className="patient-list">
                {filteredPatients.map((p) => {
                  const active = p.id === selectedPatientId;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className={active ? "patient-item active" : "patient-item"}
                        onClick={() => handleSelectPatient(p.id)}
                      >
                        <div>
                          <div className="patient-name">{p.name}</div>
                          <div className="muted small">{p.email}</div>
                        </div>
                        <span className="muted small tabular">
                          {p.readingCount} readings
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {selectedPatientId !== null && (
            <DailySlotChecklist
              summary={reports?.daily}
              loading={loadingReports || !reports}
            />
          )}
        </div>

        {selectedPatientId !== null ? (
          <ReportsSection
            selectedDate={selectedDate}
            onDateChange={handleDateUpdate}
            reports={reports}
            loading={loadingReports || !reports}
          />
        ) : (
          <div className="card empty-state">
            Select an assigned patient to view their clinical glucose reports.
          </div>
        )}
      </div>
    </div>
  );
}
