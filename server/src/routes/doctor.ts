import { Router, type Response } from "express";
import { Role } from "../generated/prisma/client.js";
import { getTodayIsoDate } from "../lib/dateUtils.js";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { buildUserReports } from "../lib/reportService.js";
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "../middleware/auth.js";

export const doctorRouter: Router = Router();
doctorRouter.use(requireAuth, requireRole(Role.DOCTOR));

doctorRouter.get("/patients", async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const doctorId = req.user!.id;
    const patients = await prisma.user.findMany({
      where: { doctorId, role: Role.PATIENT },
      select: {
        id: true,
        name: true,
        email: true,
        _count: { select: { readings: true } },
      },
      orderBy: { name: "asc" },
    });

    res.json({
      patients: patients.map((p) => ({
        id: p.id,
        name: p.name,
        email: p.email,
        readingCount: p._count.readings,
      })),
    });
  } catch (err) {
    next(err);
  }
});

doctorRouter.get(
  "/patients/:patientId/reports",
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const doctorId = req.user!.id;
      const patientId = Number.parseInt(String(req.params.patientId), 10);
      if (!Number.isInteger(patientId) || patientId <= 0) {
        throw new HttpError(400, "Invalid patient ID.");
      }

      const patient = await prisma.user.findUnique({
        where: { id: patientId },
        select: { id: true, name: true, email: true, doctorId: true, role: true },
      });

      if (!patient || patient.role !== Role.PATIENT || patient.doctorId !== doctorId) {
        throw new HttpError(403, "Patient is not assigned to you.");
      }

      const rawDate =
        typeof req.query.date === "string" && req.query.date.trim()
          ? req.query.date.trim()
          : getTodayIsoDate();

      const { payload, cacheStatus } = await buildUserReports(patient.id, rawDate);
      res.setHeader("X-Cache", cacheStatus);
      res.json({
        patient: { id: patient.id, name: patient.name, email: patient.email },
        ...payload,
      });
    } catch (err) {
      next(err);
    }
  },
);
