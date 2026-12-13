import { Router, type Response } from "express";
import { getTodayIsoDate, parseIsoDateOnly } from "../lib/dateUtils.js";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { serializeReading } from "../lib/readingValidation.js";
import { getCachedReport, setCachedReport } from "../lib/redis.js";
import { computeReportRanges, summarizeValues } from "../lib/reportUtils.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

export const reportsRouter: Router = Router();
reportsRouter.use(requireAuth);

reportsRouter.get("/", async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const userId = req.user!.id;
    const rawDate =
      typeof req.query.date === "string" && req.query.date.trim()
        ? req.query.date.trim()
        : getTodayIsoDate();

    const selectedDate = parseIsoDateOnly(rawDate);
    if (!selectedDate) {
      throw new HttpError(400, "Invalid date parameter (expected YYYY-MM-DD).");
    }

    const cached = await getCachedReport<Record<string, unknown>>(userId, rawDate);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      res.json(cached);
      return;
    }

    const ranges = computeReportRanges(selectedDate);

    const [dailyReadings, mtdReadings, monthlyReadings] = await Promise.all([
      prisma.reading.findMany({
        where: {
          userId,
          date: ranges.daily.start,
        },
        orderBy: { slot: "asc" },
      }),
      prisma.reading.findMany({
        where: {
          userId,
          date: {
            gte: ranges.monthToDate.start,
            lte: ranges.monthToDate.end,
          },
        },
        orderBy: [{ date: "asc" }, { slot: "asc" }],
      }),
      prisma.reading.findMany({
        where: {
          userId,
          date: {
            gte: ranges.monthly.start,
            lte: ranges.monthly.end,
          },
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
    };

    await setCachedReport(userId, rawDate, payload);
    res.setHeader("X-Cache", "MISS");
    res.json(payload);
  } catch (err) {
    next(err);
  }
});
