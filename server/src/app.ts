import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/auth.js";
import { doctorRouter } from "./routes/doctor.js";
import { readingsRouter } from "./routes/readings.js";
import { reportsRouter } from "./routes/reports.js";

/**
 * Creates the configured Express application without binding a network port.
 */
export function createApp(): express.Express {
  const app = express();

  const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/readings", readingsRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/doctor", doctorRouter);

  app.use(errorHandler);
  return app;
}
