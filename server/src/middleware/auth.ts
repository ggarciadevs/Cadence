import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@prisma/client";
import { AUTH_COOKIE_NAME, type SafeUser, verifyAuthToken } from "../lib/auth";
import { prisma } from "../lib/prisma";
import { AppError } from "./errorHandler";

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new AppError(401, "INVALID_TOKEN", "Session is invalid or expired");
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        displayName: true,
        legalName: true,
        stripeOnboarded: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Account no longer exists");
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, "FORBIDDEN", "You do not have permission to perform this action"));
      return;
    }

    next();
  };
}
