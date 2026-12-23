import jwt from "jsonwebtoken";
import { UserRole } from "../../generated/prisma/client";
import type { AuthClaims } from "../modules/auth/auth.interface";
import config from "../config";

const accessTokenLifetime = "15m";
const roles = new Set<string>(Object.values(UserRole));

function getJwtSecret(): string {
  const secret = config.JWT.ACCESS_TOKEN_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return secret;
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && roles.has(value);
}

export function signAccessToken(userId: number, activeRole: UserRole): string {
  return jwt.sign({ role: activeRole }, getJwtSecret(), {
    algorithm: "HS256",
    subject: String(userId),
    expiresIn: accessTokenLifetime,
  });
}

export function verifyAccessToken(token: string): AuthClaims | null {
  const secret = getJwtSecret();

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      !isUserRole(payload.role)
    ) {
      return null;
    }

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return null;
    }

    return { userId, activeRole: payload.role };
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return null;
    }
    throw error;
  }
}
