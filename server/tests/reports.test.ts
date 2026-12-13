import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { parseIsoDateOnly } from "../src/lib/dateUtils.js";
import { prisma } from "../src/lib/prisma.js";
import { computeReportRanges, summarizeValues } from "../src/lib/reportUtils.js";

const app = createApp();
const email = `reports-${Date.now()}@example.com`;
let token = "";

describe("Reports utils and API", () => {
  beforeAll(async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Report User",
      email,
      password: "Password123!",
    });
    token = res.body.token;

    // Seed readings for Oct 2026 and Sep 2026
    const seeds = [
      { date: "2026-09-01", slot: "Morning (fasting)", value: 90 },
      { date: "2026-09-30", slot: "After dinner", value: 155 },
      { date: "2026-10-01", slot: "Morning (fasting)", value: 100 },
      { date: "2026-10-15", slot: "Morning (fasting)", value: 110 },
      { date: "2026-10-15", slot: "After lunch", value: 141 },
      { date: "2026-10-20", slot: "Morning (fasting)", value: 200 }, // after Oct 15, excluded from Oct 15 MTD
    ];

    for (const s of seeds) {
      await request(app)
        .post("/api/readings")
        .set("Authorization", `Bearer ${token}`)
        .send(s);
    }
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it("computes exact date ranges across year boundaries and leap years", () => {
    const janRanges = computeReportRanges(parseIsoDateOnly("2026-01-10")!);
    expect(janRanges.monthly.start.toISOString().slice(0, 10)).toBe("2025-12-01");
    expect(janRanges.monthly.end.toISOString().slice(0, 10)).toBe("2025-12-31");

    const leapMarRanges = computeReportRanges(parseIsoDateOnly("2024-03-05")!);
    expect(leapMarRanges.monthly.start.toISOString().slice(0, 10)).toBe("2024-02-01");
    expect(leapMarRanges.monthly.end.toISOString().slice(0, 10)).toBe("2024-02-29");
  });

  it("rounds averages to 1 decimal and handles empty sets", () => {
    const d = parseIsoDateOnly("2026-10-15")!;
    const summary = summarizeValues([100, 110, 141], d, d);
    expect(summary).toEqual({
      startDate: "2026-10-15",
      endDate: "2026-10-15",
      count: 3,
      highest: 141,
      lowest: 100,
      average: 117,
    });

    const decimalSummary = summarizeValues([100, 101, 101], d, d);
    expect(decimalSummary.average).toBe(100.7);

    const empty = summarizeValues([], d, d);
    expect(empty).toEqual({
      startDate: "2026-10-15",
      endDate: "2026-10-15",
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    });
  });

  it("returns Daily, Month-to-date, and Monthly reports for selected date", async () => {
    const res = await request(app)
      .get("/api/reports?date=2026-10-15")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.daily).toMatchObject({
      startDate: "2026-10-15",
      endDate: "2026-10-15",
      count: 2,
      highest: 141,
      lowest: 110,
      average: 125.5,
    });
    expect(res.body.daily.readings).toHaveLength(2);
    expect(res.body.daily.readings[0].slot).toBe("Morning (fasting)");

    expect(res.body.monthToDate).toMatchObject({
      startDate: "2026-10-01",
      endDate: "2026-10-15",
      count: 3,
      highest: 141,
      lowest: 100,
      average: 117,
    });

    expect(res.body.monthly).toMatchObject({
      startDate: "2026-09-01",
      endDate: "2026-09-30",
      count: 2,
      highest: 155,
      lowest: 90,
      average: 122.5,
    });

    expect(res.body.last15Days).toMatchObject({
      startDate: "2026-10-01",
      endDate: "2026-10-15",
      count: 3,
    });

    expect(res.body.last30Days).toMatchObject({
      startDate: "2026-09-16",
      endDate: "2026-10-15",
      count: 4,
    });
  });
});
