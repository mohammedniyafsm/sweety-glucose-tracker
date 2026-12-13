import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getGlucoseStatus } from "../glucoseRange";
import { READING_SLOTS, type ReportsResponse, type ReportSummary } from "../types";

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
        <span className="muted small tabular">
          {formatRange(summary.startDate, summary.endDate)}
        </span>
      </div>

      {summary.count === 0 ? (
        <p className="empty-state">No readings in this period</p>
      ) : (
        <dl className="stat-grid">
          <div>
            <dt>Average</dt>
            <dd>
              {summary.average?.toFixed(1)}
              <span className="stat-unit">mg/dl</span>
            </dd>
          </div>
          <div>
            <dt>Readings</dt>
            <dd>{summary.count}</dd>
          </div>
          <div>
            <dt>Highest</dt>
            <dd>
              {summary.highest}
              <span className="stat-unit">mg/dl</span>
            </dd>
          </div>
          <div>
            <dt>Lowest</dt>
            <dd>
              {summary.lowest}
              <span className="stat-unit">mg/dl</span>
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}

export function DailySlotChecklist({ summary }: { summary: ReportSummary }) {
  const bySlot = new Map(summary.readings.map((r) => [r.slot, r]));

  return (
    <section className="card">
      <div className="card-header">
        <h2>Daily schedule</h2>
        <span className="muted small tabular">
          {summary.count} / 4 logged
        </span>
      </div>

      <ul className="slot-list">
        {READING_SLOTS.map((slot) => {
          const reading = bySlot.get(slot);
          const range = reading ? getGlucoseStatus(reading.value) : null;

          return (
            <li key={slot} className={reading ? "slot-row logged" : "slot-row"}>
              <span className="slot-name">
                <span
                  className={`status-dot ${range ? range.status : ""}`}
                  style={range ? undefined : { background: "var(--border-strong)" }}
                  aria-hidden="true"
                />
                {slot}
              </span>
              {reading ? (
                <span className="slot-value">
                  {reading.value} <span className="stat-unit">mg/dl</span>
                </span>
              ) : (
                <span className="slot-empty">Not logged</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ReportsSection({
  selectedDate,
  onDateChange,
  reports,
  loading,
}: ReportsSectionProps) {
  const chartData = (reports?.monthly.readings ?? []).map((r) => ({
    label: `${r.date.slice(5)}`,
    value: r.value,
    slot: r.slot,
    date: r.date,
  }));

  return (
    <section className="stack">
      <div className="section-header">
        <div>
          <h2>Clinical summary</h2>
          <p className="muted small">
            Daily, month-to-date, and previous-month metrics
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
        <div className="card muted small">Loading clinical summary...</div>
      ) : reports ? (
        <>
          <div className="reports-grid">
            <StatCard title="Daily" summary={reports.daily} />
            <StatCard title="Month-to-date" summary={reports.monthToDate} />
            <StatCard title="Previous month" summary={reports.monthly} />
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h3>Previous month trend</h3>
                <span className="muted small tabular">
                  {formatRange(reports.monthly.startDate, reports.monthly.endDate)} · Target zone 70–140 mg/dl
                </span>
              </div>
            </div>

            {chartData.length === 0 ? (
              <p className="empty-state">
                No readings recorded in the previous month.
              </p>
            ) : (
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer>
                  <LineChart
                    data={chartData}
                    margin={{ top: 8, right: 12, bottom: 0, left: -12 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(15, 23, 42, 0.06)" />
                    <ReferenceArea
                      y1={70}
                      y2={140}
                      fill="#0d9488"
                      fillOpacity={0.06}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={{ stroke: "rgba(15, 23, 42, 0.1)" }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[40, "auto"]}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0]?.payload as {
                          date: string;
                          slot: string;
                          value: number;
                        };
                        return (
                          <div className="chart-tooltip">
                            <div className="tabular" style={{ fontWeight: 600 }}>
                              {item.value} mg/dl
                            </div>
                            <div className="muted">{item.slot}</div>
                            <div className="muted tabular">{item.date}</div>
                          </div>
                        );
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#0d9488"
                      strokeWidth={2}
                      dot={{ r: 3.5, fill: "#0d9488", strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: "#0f766e" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
