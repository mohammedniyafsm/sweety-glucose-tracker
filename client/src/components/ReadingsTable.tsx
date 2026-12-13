import { getGlucoseStatus } from "../glucoseRange";
import type { PaginationInfo, Reading, ReadingFilters } from "../types";

interface ReadingsTableProps {
  readings: Reading[];
  pagination: PaginationInfo;
  filters: ReadingFilters;
  loading: boolean;
  readOnly?: boolean;
  onFiltersChange: (next: ReadingFilters) => void;
  onPageChange: (page: number) => void;
  onEdit?: (reading: Reading) => void;
  onDelete?: (id: number) => void;
}

const EMPTY_FILTERS: ReadingFilters = {
  date: "",
  month: "",
  range: "",
  status: "",
};

export function ReadingsTable({
  readings,
  pagination,
  filters,
  loading,
  readOnly = false,
  onFiltersChange,
  onPageChange,
  onEdit,
  onDelete,
}: ReadingsTableProps) {
  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);

  const hasFilters = Boolean(
    filters.date || filters.month || filters.range || filters.status,
  );

  return (
    <section className="card">
      <div className="card-header">
        <h2>Reading logbook</h2>
        <span className="muted small tabular">
          {pagination.total} matching reading{pagination.total === 1 ? "" : "s"}
        </span>
      </div>

      <div className="filter-bar" aria-label="Filter readings">
        <label className="field">
          <span>Specific date</span>
          <input
            type="date"
            value={filters.date}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                date: e.target.value,
                month: "",
                range: "",
              })
            }
          />
        </label>

        <label className="field">
          <span>Month</span>
          <input
            type="month"
            value={filters.month}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                month: e.target.value,
                date: "",
                range: "",
              })
            }
          />
        </label>

        <label className="field">
          <span>Quick range</span>
          <select
            value={filters.range}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                range: e.target.value as ReadingFilters["range"],
                date: "",
                month: "",
              })
            }
          >
            <option value="">All dates</option>
            <option value="15d">Last 15 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </label>

        <label className="field">
          <span>Glucose range</span>
          <select
            value={filters.status}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                status: e.target.value as ReadingFilters["status"],
              })
            }
          >
            <option value="">All levels</option>
            <option value="normal">In range (70–140)</option>
            <option value="elevated">Elevated (&gt; 140)</option>
            <option value="low">Low (&lt; 70)</option>
          </select>
        </label>

        {hasFilters && (
          <button
            type="button"
            className="btn secondary"
            onClick={() => onFiltersChange(EMPTY_FILTERS)}
          >
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="table-wrap" aria-label="Loading reading logbook">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time slot</th>
                <th>Glucose</th>
                <th>Status</th>
                {!readOnly && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map((row) => (
                <tr key={row}>
                  <td>
                    <span className="skeleton skeleton-line" style={{ width: "88px" }} />
                  </td>
                  <td>
                    <span className="skeleton skeleton-line" style={{ width: "124px" }} />
                  </td>
                  <td>
                    <span className="skeleton skeleton-line" style={{ width: "68px" }} />
                  </td>
                  <td>
                    <span className="skeleton skeleton-line" style={{ width: "74px" }} />
                  </td>
                  {!readOnly && (
                    <td>
                      <span className="skeleton skeleton-line" style={{ width: "104px" }} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : readings.length === 0 ? (
        <p className="empty-state">
          {hasFilters
            ? "No readings match the selected filters."
            : "No readings recorded yet. Use the form above to log your first reading."}
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time slot</th>
                  <th>Glucose</th>
                  <th>Status</th>
                  {!readOnly && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {readings.map((r) => {
                  const range = getGlucoseStatus(r.value);
                  return (
                    <tr key={r.id}>
                      <td className="tabular">{r.date}</td>
                      <td>{r.slot}</td>
                      <td className="tabular">
                        <strong>{r.value}</strong>{" "}
                        <span className="muted small">mg/dl</span>
                      </td>
                      <td>
                        <span className={`range-badge ${range.status}`}>
                          <span
                            className={`status-dot ${range.status}`}
                            aria-hidden="true"
                          />
                          {range.label}
                        </span>
                      </td>
                      {!readOnly && (
                        <td className="actions-cell">
                          <button
                            type="button"
                            className="btn small secondary"
                            onClick={() => onEdit?.(r)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn small danger"
                            onClick={() => onDelete?.(r.id)}
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span className="muted small tabular">
              Showing {startItem}–{endItem} of {pagination.total}
            </span>
            <div className="pagination-controls">
              <button
                type="button"
                className="btn small secondary"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(pagination.page - 1)}
              >
                Previous
              </button>
              <span className="muted small tabular">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn small secondary"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
