import type { NextFunction, Request, Response } from "express";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { Role } from "../generated/prisma/client.js";
import { HttpError } from "../lib/errors.js";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not set");
  }
  return secret;
}

export function signToken(user: AuthUser): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN ?? "7d") as NonNullable<
    SignOptions["expiresIn"]
  >;
  return jwt.sign(user, getJwtSecret(), { expiresIn });
}

/**
 * Express middleware that requires a valid Bearer JWT and sets req.user.
 */
export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(new HttpError(401, "Authentication required."));
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    next(new HttpError(401, "Authentication required."));
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role ?? "PATIENT",
    };
    next();
  } catch {
    next(new HttpError(401, "Invalid or expired token."));
  }
}

/**
 * Middleware factory enforcing that the authenticated user has the required role.
 */
export function requireRole(role: Role) {
  return (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user || req.user.role !== role) {
      next(new HttpError(403, "Forbidden: insufficient permissions."));
      return;
    }
    next();
  };
}
