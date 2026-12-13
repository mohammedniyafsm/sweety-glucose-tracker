import { getTodayIsoDate, parseIsoDateOnly } from "./dateUtils.js";
import { HttpError } from "./errors.js";
import { prisma } from "./prisma.js";
import { serializeReading, type SerializedReading } from "./readingValidation.js";

export interface ReadingListQuery {
  page?: unknown;
  limit?: unknown;
  date?: unknown;
  month?: unknown;
  range?: unknown;
  status?: unknown;
}

export interface PaginatedReadingsResult {
  readings: SerializedReading[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Shared paginated & filtered reading query used by both patient and doctor endpoints.
 */
export async function queryUserReadings(
  userId: number,
  query: ReadingListQuery,
): Promise<PaginatedReadingsResult> {
  const page = Math.max(1, Number.parseInt(String(query.page ?? "1"), 10) || 1);
  const rawLimit = Number.parseInt(String(query.limit ?? "20"), 10) || 20;
  const limit = Math.min(100, Math.max(1, rawLimit));

  const dateQuery = typeof query.date === "string" ? query.date.trim() : "";
  const monthQuery = typeof query.month === "string" ? query.month.trim() : "";
  const rangeQuery = typeof query.range === "string" ? query.range.trim() : "";
  const statusQuery = typeof query.status === "string" ? query.status.trim() : "";

  let dateFilter: Date | { gte: Date; lte: Date } | undefined;
  if (dateQuery) {
    const parsed = parseIsoDateOnly(dateQuery);
    if (!parsed) {
      throw new HttpError(400, "Invalid date filter (expected YYYY-MM-DD).");
    }
    dateFilter = parsed;
  } else if (monthQuery) {
    if (!/^\d{4}-\d{2}$/.test(monthQuery)) {
      throw new HttpError(400, "Invalid month filter (expected YYYY-MM).");
    }
    const [yStr, mStr] = monthQuery.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    dateFilter = {
      gte: new Date(Date.UTC(y, m - 1, 1)),
      lte: new Date(Date.UTC(y, m, 0)),
    };
  } else if (rangeQuery === "15d" || rangeQuery === "30d") {
    const today = parseIsoDateOnly(getTodayIsoDate())!;
    const days = rangeQuery === "15d" ? 14 : 29;
    dateFilter = {
      gte: new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth(),
          today.getUTCDate() - days,
        ),
      ),
      lte: today,
    };
  }

  let valueFilter: { lt?: number; gte?: number; lte?: number; gt?: number } | undefined;
  if (statusQuery === "low") {
    valueFilter = { lt: 70 };
  } else if (statusQuery === "normal") {
    valueFilter = { gte: 70, lte: 140 };
  } else if (statusQuery === "elevated") {
    valueFilter = { gt: 140 };
  }

  const where = {
    userId,
    ...(dateFilter ? { date: dateFilter } : {}),
    ...(valueFilter ? { value: valueFilter } : {}),
  };

  const [total, readings] = await Promise.all([
    prisma.reading.count({ where }),
    prisma.reading.findMany({
      where,
      orderBy: [{ date: "desc" }, { slot: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    readings: readings.map(serializeReading),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
