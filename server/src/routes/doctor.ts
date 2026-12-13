import { Router, type Response } from "express";
import { Role } from "../generated/prisma/client.js";
import { getTodayIsoDate } from "../lib/dateUtils.js";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { queryUserReadings } from "../lib/readingQuery.js";
import { buildUserReports } from "../lib/reportService.js";
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "../middleware/auth.js";

export const doctorRouter: Router = Router();
doctorRouter.use(requireAuth, requireRole(Role.DOCTOR));

async function assertAssignedPatient(doctorId: number, rawPatientId: unknown) {
  const patientId = Number.parseInt(String(rawPatientId), 10);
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

  return patient;
}

doctorRouter.get("/patients", async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const doctorId = req.user!.id;
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
    const rawLimit = Number.parseInt(String(req.query.limit ?? "25"), 10) || 25;
    const limit = Math.min(100, Math.max(1, rawLimit));

    const where = {
      doctorId,
      role: Role.PATIENT,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [total, patients] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          _count: { select: { readings: true } },
        },
        orderBy: { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      patients: patients.map((p) => ({
        id: p.id,
        name: p.name,
        email: p.email,
        readingCount: p._count.readings,
      })),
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

doctorRouter.get(
  "/patients/:patientId/reports",
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const patient = await assertAssignedPatient(
        req.user!.id,
        req.params.patientId,
      );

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

doctorRouter.get(
  "/patients/:patientId/readings",
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const patient = await assertAssignedPatient(
        req.user!.id,
        req.params.patientId,
      );
      const result = await queryUserReadings(patient.id, req.query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);
