import { Router, type Response } from "express";
import { SLOT_ENUM_TO_LABEL } from "../constants/slots.js";
import { parseIsoDateOnly } from "../lib/dateUtils.js";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import {
  serializeReading,
  validateReadingInput,
} from "../lib/readingValidation.js";
import { invalidateUserReports } from "../lib/redis.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

const MAX_READINGS_PER_DAY = 4;

export const readingsRouter: Router = Router();
readingsRouter.use(requireAuth);

async function assertDayAndSlotAvailable(
  userId: number,
  date: Date,
  slot: ReturnType<typeof validateReadingInput>["slot"],
  excludeReadingId?: number,
): Promise<void> {
  const existingForDay = await prisma.reading.findMany({
    where: {
      userId,
      date,
      ...(excludeReadingId !== undefined ? { id: { not: excludeReadingId } } : {}),
    },
    select: { id: true, slot: true },
  });

  if (existingForDay.length >= MAX_READINGS_PER_DAY) {
    throw new HttpError(400, "You can add only 4 readings per day.");
  }

  if (existingForDay.some((r) => r.slot === slot)) {
    const label = SLOT_ENUM_TO_LABEL[slot];
    throw new HttpError(409, `You already have an ${label} reading for this date.`);
  }
}

readingsRouter.get("/", async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const userId = req.user!.id;
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
    const rawLimit = Number.parseInt(String(req.query.limit ?? "20"), 10) || 20;
    const limit = Math.min(100, Math.max(1, rawLimit));

    const dateQuery = typeof req.query.date === "string" ? req.query.date.trim() : "";
    let dateFilter: Date | undefined;
    if (dateQuery) {
      const parsed = parseIsoDateOnly(dateQuery);
      if (!parsed) {
        throw new HttpError(400, "Invalid date filter (expected YYYY-MM-DD).");
      }
      dateFilter = parsed;
    }

    const where = {
      userId,
      ...(dateFilter ? { date: dateFilter } : {}),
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

    res.json({
      readings: readings.map(serializeReading),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

readingsRouter.post("/", async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const userId = req.user!.id;
    const input = validateReadingInput(req.body);

    await assertDayAndSlotAvailable(userId, input.date, input.slot);

    const created = await prisma.reading.create({
      data: {
        userId,
        date: input.date,
        slot: input.slot,
        value: input.value,
      },
    });

    await invalidateUserReports(userId);
    res.status(201).json({ reading: serializeReading(created) });
  } catch (err) {
    next(err);
  }
});

readingsRouter.put("/:id", async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const userId = req.user!.id;
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, "Invalid reading ID.");
    }

    const existing = await prisma.reading.findUnique({ where: { id } });
    if (!existing || existing.userId !== userId) {
      throw new HttpError(404, "Reading not found.");
    }

    const input = validateReadingInput(req.body);
    await assertDayAndSlotAvailable(userId, input.date, input.slot, id);

    const updated = await prisma.reading.update({
      where: { id },
      data: {
        date: input.date,
        slot: input.slot,
        value: input.value,
      },
    });

    await invalidateUserReports(userId);
    res.json({ reading: serializeReading(updated) });
  } catch (err) {
    next(err);
  }
});

readingsRouter.delete("/:id", async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const userId = req.user!.id;
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, "Invalid reading ID.");
    }

    const existing = await prisma.reading.findUnique({ where: { id } });
    if (!existing || existing.userId !== userId) {
      throw new HttpError(404, "Reading not found.");
    }

    await prisma.reading.delete({ where: { id } });
    await invalidateUserReports(userId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
