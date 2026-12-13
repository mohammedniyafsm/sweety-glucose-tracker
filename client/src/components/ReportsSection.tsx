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
  loading,
}: {
  title: string;
  summary: ReportSummary | undefined;
  loading: boolean;
}) {
  return (
    <div className="card stat-card">
      <div className="stat-header">
        <h3>{title}</h3>
        {loading || !summary ? (
          <span className="skeleton skeleton-line" style={{ width: "68%" }} />
        ) : (
          <span className="muted small tabular">
            {formatRange(summary.startDate, summary.endDate)}
          </span>
        )}
      </div>

      {loading || !summary ? (
        <div className="stat-grid" aria-label={`Loading ${title} report`}>
          <div>
            <dt className="muted small">Average</dt>
            <span className="skeleton skeleton-value" />
          </div>
          <div>
            <dt className="muted small">Readings</dt>
            <span className="skeleton skeleton-value" style={{ width: "44px" }} />
          </div>
          <div>
            <dt className="muted small">Highest</dt>
            <span className="skeleton skeleton-value" />
          </div>
          <div>
            <dt className="muted small">Lowest</dt>
            <span className="skeleton skeleton-value" />
          </div>
        </div>
      ) : summary.count === 0 ? (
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

export function DailySlotChecklist({
  summary,
  loading,
}: {
  summary: ReportSummary | undefined;
  loading: boolean;
}) {
  const bySlot = new Map((summary?.readings ?? []).map((r) => [r.slot, r]));

  return (
    <section className="card">
      <div className="card-header">
        <h2>Daily schedule</h2>
        {loading || !summary ? (
          <span className="skeleton skeleton-line" style={{ width: "64px" }} />
        ) : (
          <span className="muted small tabular">{summary.count} / 4 logged</span>
        )}
      </div>

      <ul className="slot-list">
        {loading || !summary
          ? READING_SLOTS.map((slot) => (
              <li key={slot} className="slot-row">
                <span className="skeleton skeleton-line" style={{ width: "48%" }} />
                <span className="skeleton skeleton-line" style={{ width: "22%" }} />
              </li>
            ))
          : READING_SLOTS.map((slot) => {
              const reading = bySlot.get(slot);
              const range = reading ? getGlucoseStatus(reading.value) : null;

              return (
                <li key={slot} className={reading ? "slot-row logged" : "slot-row"}>
                  <span className="slot-name">
                    <span
                      className={`status-dot ${range ? range.status : ""}`}
                      style={
                        range ? undefined : { background: "var(--border-strong)" }
                      }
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

      <div className="reports-grid">
        <StatCard title="Daily" summary={reports?.daily} loading={loading} />
        <StatCard
          title="Month-to-date"
          summary={reports?.monthToDate}
          loading={loading}
        />
        <StatCard
          title="Previous month"
          summary={reports?.monthly}
          loading={loading}
        />
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Previous month trend</h3>
            {loading || !reports ? (
              <span
                className="skeleton skeleton-line"
                style={{ width: "220px", marginTop: "6px" }}
              />
            ) : (
              <span className="muted small tabular">
                {formatRange(reports.monthly.startDate, reports.monthly.endDate)} ·
                Target zone 70–140 mg/dl
              </span>
            )}
          </div>
        </div>

        {loading || !reports ? (
          <div className="skeleton skeleton-chart" aria-label="Loading trend chart" />
        ) : chartData.length === 0 ? (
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
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(17, 24, 39, 0.06)"
                />
                <ReferenceArea
                  y1={70}
                  y2={140}
                  fill="#1d4ed8"
                  fillOpacity={0.05}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#6b7487" }}
                  axisLine={{ stroke: "rgba(17, 24, 39, 0.1)" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[40, "auto"]}
                  tick={{ fontSize: 11, fill: "#6b7487" }}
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
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: "#1d4ed8", strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: "#1e40af" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
