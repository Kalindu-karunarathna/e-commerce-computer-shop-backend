import { env } from "../config/env.js";

export function notFound(req, res) {
  res.status(404).json({ message: "route not found" });
}

function getDuplicateKeyMessage(err) {
  const duplicateFields = err.keyValue ? Object.keys(err.keyValue) : [];
  const field = duplicateFields[0];

  if (field === "email") {
    return "email already registered";
  }
  if (field === "productId") {
    return "product with this productId already exists";
  }
  if (field) {
    return `duplicate value for ${field}`;
  }
  return "duplicate resource";
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "invalid JSON payload" });
  }

  if (err?.type === "entity.too.large") {
    return res.status(413).json({ message: "request payload too large" });
  }

  if (err?.name === "ValidationError" && err.errors) {
    const errors = Object.entries(err.errors).map(([field, detail]) => ({
      field,
      message: detail.message,
    }));
    return res.status(400).json({
      message: "validation failed",
      errors,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      message: getDuplicateKeyMessage(err),
    });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({
      message: `invalid ${err.path || "identifier"}`,
    });
  }

  if (typeof err?.status === "number" && err.status >= 400 && err.status < 600) {
    if (err.status >= 500) {
      console.error(`[${req.method} ${req.originalUrl}] Error ${err.status}:`, err.message);
    }
    const payload = { message: err.message };
    if (Array.isArray(err.errors)) {
      payload.errors = err.errors;
    }
    return res.status(err.status).json(payload);
  }

  console.error(`[${req.method} ${req.originalUrl}] Unhandled error:`, err?.message || err);

  const response = { message: "internal server error" };
  if (env.NODE_ENV !== "production") {
    response.detail = err?.message;
    response.stack = err?.stack;
  }

  return res.status(500).json(response);
}
