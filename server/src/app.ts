import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { AppError, errorHandler } from "./middleware/errorHandler";
import { aiRouter } from "./routes/ai.routes";
import { authRouter } from "./routes/auth.routes";
import { beatsRouter } from "./routes/beats.routes";
import { connectRouter } from "./routes/connect.routes";
import { ordersRouter } from "./routes/orders.routes";
import { uploadsRouter } from "./routes/uploads.routes";
import { webhooksRouter } from "./routes/webhooks.routes";

const PRIVATE_LAN_DEV_ORIGIN =
  /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/;

export function createApp() {
  const app = express();
  const allowedOrigins = new Set(
    env.CLIENT_ORIGIN.split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  );

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        if (env.NODE_ENV === "development" && PRIVATE_LAN_DEV_ORIGIN.test(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, "CORS_BLOCKED", `Origin ${origin} not allowed`));
      },
      credentials: true,
    }),
  );
  // Stripe webhook signature verification requires the raw unparsed request body.
  app.use("/api/webhooks", express.raw({ type: "application/json" }), webhooksRouter);

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", database: "connected" });
  });

  app.use("/api/ai", aiRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/beats", beatsRouter);
  app.use("/api/connect", connectRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/uploads", uploadsRouter);

  app.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "Route not found"));
  });

  app.use(errorHandler);

  return app;
}
