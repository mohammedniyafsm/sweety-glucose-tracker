import { Router, type Response } from "express";
import { getTodayIsoDate } from "../lib/dateUtils.js";
import { buildUserReports } from "../lib/reportService.js";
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

    const { payload, cacheStatus } = await buildUserReports(userId, rawDate);
    res.setHeader("X-Cache", cacheStatus);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});
