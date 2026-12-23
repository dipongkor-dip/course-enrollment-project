import type { Response } from "express";
import config from "../config";

export const ACCESS_TOKEN_COOKIE = "accessToken";
export const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000;

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(ACCESS_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: ACCESS_TOKEN_MAX_AGE_MS,
    path: "/",
  });
}
