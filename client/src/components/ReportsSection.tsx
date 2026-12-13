import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ReportsResponse, ReportSummary } from "../types";

interface ReportsSectionProps {
  selectedDate: string;
  onDateChange: (nextDate: string) => void;
  reports: ReportsResponse | null;
  loading: boolean;
}

function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatRange(startIso: string, endIso: string): string {
  if (startIso === endIso) {
    return formatDisplayDate(startIso);
  }
  return `${formatDisplayDate(startIso)} – ${formatDisplayDate(endIso)}`;
}

function StatCard({
  title,
  summary,
}: {
  title: string;
  summary: ReportSummary;
}) {
  return (
    <div className="card stat-card">
      <div className="stat-header">
        <h3>{title}</h3>
        <span className="muted small">
          {formatRange(summary.startDate, summary.endDate)}
        </span>
      </div>

      {summary.count === 0 ? (
        <p className="empty-state">No readings recorded in this period.</p>
      ) : (
        <dl className="stat-grid">
          <div>
            <dt>Highest</dt>
            <dd>{summary.highest} mg/dl</dd>
          </div>
          <div>
            <dt>Lowest</dt>
            <dd>{summary.lowest} mg/dl</dd>
          </div>
          <div>
            <dt>Average</dt>
            <dd>{summary.average?.toFixed(1)} mg/dl</dd>
          </div>
          <div>
            <dt>Readings</dt>
            <dd>{summary.count}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}

export function ReportsSection({
  selectedDate,
  onDateChange,
  reports,
  loading,
}: ReportsSectionProps) {
  const chartData = (reports?.monthly.readings ?? []).map((r) => ({
    label: `${r.date.slice(5)} (${r.slot.split(" ")[0]})`,
    value: r.value,
    slot: r.slot,
    date: r.date,
  }));

  return (
    <section className="stack">
      <div className="section-header">
        <div>
          <h2>Reports</h2>
          <p className="muted small">
            Daily, month-to-date, and previous-month summaries for the selected date.
          </p>
        </div>
        <label className="field inline-field">
          <span>Report date</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </label>
      </div>

      {loading && !reports ? (
        <div className="card">Loading reports...</div>
      ) : reports ? (
        <>
          <div className="reports-grid">
            <StatCard title="Daily" summary={reports.daily} />
            <StatCard title="Month-to-date" summary={reports.monthToDate} />
            <StatCard title="Monthly (Previous Month)" summary={reports.monthly} />
          </div>

          <div className="reports-detail-grid">
            <div className="card">
              <h3>Daily Readings ({formatDisplayDate(reports.daily.startDate)})</h3>
              {reports.daily.readings.length === 0 ? (
                <p className="empty-state">
                  No readings logged for {formatDisplayDate(reports.daily.startDate)}.
                </p>
              ) : (
                <ul className="daily-list">
                  {reports.daily.readings.map((r) => (
                    <li key={r.id} className="daily-item">
                      <span>{r.slot}</span>
                      <strong>{r.value} mg/dl</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card">
              <h3>
                Previous Month Trend ({formatRange(reports.monthly.startDate, reports.monthly.endDate)})
              </h3>
              {chartData.length === 0 ? (
                <p className="empty-state">
                  No readings in the previous month to chart.
                </p>
              ) : (
                <div style={{ width: "100%", height: 220 }}>
                  <ResponsiveContainer>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis domain={[40, "auto"]} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#0d9488"
                        strokeWidth={2}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
