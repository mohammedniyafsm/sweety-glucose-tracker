import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/errors.js";

/**
 * Centralized Express error handler that formats HttpError and unexpected errors.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error." });
}
