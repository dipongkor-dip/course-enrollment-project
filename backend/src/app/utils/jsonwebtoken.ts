import jwt, { type SignOptions } from "jsonwebtoken";
import { UserRole } from "../../generated/prisma/client";
import type { AuthClaims } from "../modules/auth/auth.interface";
import config from "../config";

const roles = new Set<string>(Object.values(UserRole));

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && roles.has(value);
}

export function signAccessToken(userId: number, activeRole: UserRole): string {
  return jwt.sign(
    { role: activeRole, type: "access" },
    config.JWT.ACCESS_TOKEN_SECRET,
    {
      algorithm: "HS256",
      subject: String(userId),
      expiresIn: "15m",
    },
  );
}

export function signRefreshToken(userId: number): string {
  return jwt.sign({ type: "refresh" }, config.JWT.REFRESH_TOKEN_SECRET, {
    algorithm: "HS256",
    subject: String(userId),
    expiresIn: "15d",
  });
}

export function verifyAccessToken(token: string): AuthClaims | null {
  const secret = config.JWT.ACCESS_TOKEN_SECRET;

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      payload.type !== "access" ||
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

export function verifyRefreshToken(token: string): number | null {
  try {
    const payload = jwt.verify(token, config.JWT.REFRESH_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      payload.type !== "refresh"
    ) {
      return null;
    }

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return null;
    }

    return userId;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return null;
    }
    throw error;
  }
}
