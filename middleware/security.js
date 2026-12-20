import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "../config/env.js";

export const securityHeaders = helmet();

export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || env.CORS_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  allowedHeaders: ["Content-Type", "Authorization"],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
});

export const jsonBodyParser = express.json({ limit: "100kb" });

export function applySecurityMiddleware(app) {
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(securityHeaders);
  app.use(corsMiddleware);
  app.use(jsonBodyParser);
}
