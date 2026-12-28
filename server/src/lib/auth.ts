import bcrypt from "bcrypt";
import type { CookieOptions } from "express";
import jwt from "jsonwebtoken";
import type { User, UserRole } from "@prisma/client";
import { env } from "../config/env";

const BCRYPT_COST_FACTOR = 12;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const AUTH_COOKIE_NAME = "cadence_token";

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
}

export interface SafeUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
  legalName: string;
  stripeOnboarded: boolean;
  createdAt: Date;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_COST_FACTOR);
}

export async function verifyPassword(plainPassword: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signAuthToken(userId: string, role: UserRole): string {
  return jwt.sign({ role }, env.JWT_SECRET, {
    subject: userId,
    expiresIn: "7d",
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (
    typeof decoded !== "object" ||
    decoded === null ||
    typeof decoded.sub !== "string" ||
    (decoded.role !== "PRODUCER" && decoded.role !== "ARTIST")
  ) {
    throw new Error("Invalid token payload");
  }
  return { sub: decoded.sub, role: decoded.role };
}

export function getAuthCookieOptions(): CookieOptions {
  const isProd = env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    // Cross-site Vercel -> Railway cookies require SameSite=None over HTTPS in production.
    sameSite: isProd ? "none" : "lax",
    path: "/",
    maxAge: SEVEN_DAYS_MS,
  };
}

export function sanitizeUser(user: User): SafeUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    displayName: user.displayName,
    legalName: user.legalName,
    stripeOnboarded: user.stripeOnboarded,
    createdAt: user.createdAt,
  };
}
