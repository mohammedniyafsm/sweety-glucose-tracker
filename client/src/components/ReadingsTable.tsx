import { getGlucoseStatus } from "../glucoseRange";
import type { PaginationInfo, Reading } from "../types";

interface ReadingsTableProps {
  readings: Reading[];
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  onEdit: (reading: Reading) => void;
  onDelete: (id: number) => void;
}

export function ReadingsTable({
  readings,
  pagination,
  onPageChange,
  onEdit,
  onDelete,
}: ReadingsTableProps) {
  return (
    <section className="card">
      <div className="card-header">
        <h2>Reading logbook</h2>
        <span className="muted small tabular">
          {pagination.total} total reading{pagination.total === 1 ? "" : "s"}
        </span>
      </div>

      {readings.length === 0 ? (
        <p className="empty-state">
          No readings recorded yet. Use the form above to log your first reading.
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
                  <th>Actions</th>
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
                          <span className={`status-dot ${range.status}`} aria-hidden="true" />
                          {range.label}
                        </span>
                      </td>
                      <td className="actions-cell">
                        <button
                          type="button"
                          className="btn small secondary"
                          onClick={() => onEdit(r)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn small danger"
                          onClick={() => onDelete(r.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination-row">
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
          )}
        </>
      )}
    </section>
  );
}
