import type { NextFunction, Request, RequestHandler, Response } from "express";
import { UserRole } from "../../generated/prisma/client";
import sendResponse from "../shared/sendResponse";
import { verifyAccessToken } from "../utils/jsonwebtoken";
import { ACCESS_TOKEN_COOKIE } from "../utils/cookies";

export function authorization(...requiredRoles: UserRole[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authorizationHeader = req.header("authorization");
    const [scheme, token, extra] =
      authorizationHeader?.trim().split(/\s+/) ?? [];

    const cookieToken = req.headers.cookie
      ?.split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(`${ACCESS_TOKEN_COOKIE}=`))
      ?.slice(ACCESS_TOKEN_COOKIE.length + 1);

    const accessToken =
      cookieToken ||
      (scheme?.toLowerCase() === "bearer" && !extra ? token : undefined);

    if (!accessToken) {
      sendResponse(res, {
        status: 401,
        success: false,
        message: "Authentication required",
        data: null,
      });
      return;
    }

    try {
      const claims = verifyAccessToken(accessToken);
      if (!claims) {
        sendResponse(res, {
          status: 401,
          success: false,
          message: "Invalid or expired token",
          data: null,
        });
        return;
      }

      if (
        requiredRoles.length > 0 &&
        !requiredRoles.includes(claims.activeRole)
      ) {
        sendResponse(res, {
          status: 403,
          success: false,
          message: "Insufficient role",
          data: null,
        });
        return;
      }

      req.auth = claims;
      next();
    } catch (error) {
      next(error);
    }
  };
}
