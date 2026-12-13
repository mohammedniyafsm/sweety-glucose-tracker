import { parseIsoDateOnly } from "./dateUtils.js";
import { HttpError } from "./errors.js";
import { prisma } from "./prisma.js";
import { serializeReading } from "./readingValidation.js";
import { getCachedReport, setCachedReport } from "./redis.js";
import { computeReportRanges, summarizeValues } from "./reportUtils.js";

function shiftUtcDays(date: Date, deltaDays: number): Date {
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + deltaDays,
    ),
  );
}

/**
 * Computes (or retrieves from Redis cache) Daily, Month-to-date, Monthly,
 * Last-15-days, and Last-30-days reports for a user.
 */
export async function buildUserReports(
  userId: number,
  rawDate: string,
): Promise<{ payload: Record<string, unknown>; cacheStatus: "HIT" | "MISS" }> {
  const selectedDate = parseIsoDateOnly(rawDate);
  if (!selectedDate) {
    throw new HttpError(400, "Invalid date parameter (expected YYYY-MM-DD).");
  }

  const cached = await getCachedReport<Record<string, unknown>>(userId, rawDate);
  if (cached) {
    return { payload: cached, cacheStatus: "HIT" };
  }

  const ranges = computeReportRanges(selectedDate);
  const last15Start = shiftUtcDays(selectedDate, -14);
  const last30Start = shiftUtcDays(selectedDate, -29);

  const [
    dailyReadings,
    mtdReadings,
    monthlyReadings,
    last15Readings,
    last30Readings,
  ] = await Promise.all([
    prisma.reading.findMany({
      where: { userId, date: ranges.daily.start },
      orderBy: { slot: "asc" },
    }),
    prisma.reading.findMany({
      where: {
        userId,
        date: { gte: ranges.monthToDate.start, lte: ranges.monthToDate.end },
      },
      orderBy: [{ date: "asc" }, { slot: "asc" }],
    }),
    prisma.reading.findMany({
      where: {
        userId,
        date: { gte: ranges.monthly.start, lte: ranges.monthly.end },
      },
      orderBy: [{ date: "asc" }, { slot: "asc" }],
    }),
    prisma.reading.findMany({
      where: {
        userId,
        date: { gte: last15Start, lte: selectedDate },
      },
      orderBy: [{ date: "asc" }, { slot: "asc" }],
    }),
    prisma.reading.findMany({
      where: {
        userId,
        date: { gte: last30Start, lte: selectedDate },
      },
      orderBy: [{ date: "asc" }, { slot: "asc" }],
    }),
  ]);

  const payload = {
    selectedDate: rawDate,
    daily: {
      ...summarizeValues(
        dailyReadings.map((r) => r.value),
        ranges.daily.start,
        ranges.daily.end,
      ),
      readings: dailyReadings.map(serializeReading),
    },
    monthToDate: {
      ...summarizeValues(
        mtdReadings.map((r) => r.value),
        ranges.monthToDate.start,
        ranges.monthToDate.end,
      ),
      readings: mtdReadings.map(serializeReading),
    },
    monthly: {
      ...summarizeValues(
        monthlyReadings.map((r) => r.value),
        ranges.monthly.start,
        ranges.monthly.end,
      ),
      readings: monthlyReadings.map(serializeReading),
    },
    last15Days: {
      ...summarizeValues(
        last15Readings.map((r) => r.value),
        last15Start,
        selectedDate,
      ),
      readings: last15Readings.map(serializeReading),
    },
    last30Days: {
      ...summarizeValues(
        last30Readings.map((r) => r.value),
        last30Start,
        selectedDate,
      ),
      readings: last30Readings.map(serializeReading),
    },
  };

  await setCachedReport(userId, rawDate, payload);
  return { payload, cacheStatus: "MISS" };
}
