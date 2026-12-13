import bcrypt from "bcrypt";
import { Router, type Response } from "express";
import { z } from "zod";
import { Role } from "../generated/prisma/client.js";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import {
  requireAuth,
  signToken,
  type AuthenticatedRequest,
} from "../middleware/auth.js";

const SALT_ROUNDS = 10;

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  role: z.enum(["PATIENT", "DOCTOR"]).optional(),
  doctorId: z.number().int().positive().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const authRouter: Router = Router();

authRouter.post("/register", async (req, res: Response, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Invalid input.";
      throw new HttpError(400, firstIssue);
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, SALT_ROUNDS);
    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: parsed.data.role === "DOCTOR" ? Role.DOCTOR : Role.PATIENT,
        ...(parsed.data.doctorId !== undefined
          ? { doctorId: parsed.data.doctorId }
          : {}),
      },
      select: { id: true, name: true, email: true, role: true },
    });

    const token = signToken(created);
    res.status(201).json({ token, user: created });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res: Response, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Invalid input.";
      throw new HttpError(400, firstIssue);
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      throw new HttpError(401, "Invalid email or password.");
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    const token = signToken(safeUser);
    res.json({ token, user: safeUser });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});
