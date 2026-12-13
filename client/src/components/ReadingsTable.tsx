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
      <div className="section-header">
        <h2>All Readings</h2>
        <span className="muted small">
          {pagination.total} total reading{pagination.total === 1 ? "" : "s"}
        </span>
      </div>

      {readings.length === 0 ? (
        <p className="empty-state">
          You have not recorded any glucose readings yet. Add your first reading above.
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
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((r) => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td>{r.slot}</td>
                    <td>
                      <strong>{r.value}</strong> mg/dl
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
                ))}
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
              <span className="muted small">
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
