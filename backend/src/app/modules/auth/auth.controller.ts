import type { NextFunction, Request, Response } from "express";
import { AuthError } from "../../handler/AuthError";
import {
  createUserWithRoleService,
  getProfileService,
  loginUserService,
  registerUserService,
  switchUserRoleService,
} from "./auth.service";
import sendResponse from "../../shared/sendResponse";
import status from "http-status";
import {
  type createUserDTO,
  type loginDTO,
  type registerDTO,
  type switchRoleDTO,
} from "./auth.validation";
import catchAsync from "../../shared/catchAsync";

function sendError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof AuthError) {
    res.status(error.statusCode).json({ message: error.message });
    return;
  }
  next(error);
}

export const login = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await loginUserService(req.body as loginDTO);

      if (!session) {
        res.status(401).json({ message: "Invalid email or password" });
        return;
      }

      res.cookie("accessToken", session.accessToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      }); // 7 days
      res.cookie("refreshToken", session.refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      }); // 30 days

      sendResponse(res, {
        status: status.OK,
        success: true,
        message: "Login successful",
        data: session.user,
      });
    } catch (error) {
      sendError(error, res, next);
    }
  },
);

export const switchRole = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.auth) {
        res
          .status(status.UNAUTHORIZED)
          .json({ message: "Authentication required" });
        return;
      }

      const session = await switchUserRoleService(
        req.auth.userId,
        req.body as switchRoleDTO,
      );
      res.cookie("accessToken", session.accessToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      }); // 7 days
      res.cookie("refreshToken", session.refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      }); // 30 days

      sendResponse(res, {
        status: status.OK,
        success: true,
        message: "Role switched successfully",
        data: session.user,
      });
    } catch (error) {
      sendError(error, res, next);
    }
  },
);

export const getProfile = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      res
        .status(status.UNAUTHORIZED)
        .json({ message: "Authentication required" });
      return;
    }

    try {
      const profile = await getProfileService(
        req.auth.userId,
        req.auth.activeRole,
      );
      if (!profile) {
        res.status(status.NOT_FOUND).json({ message: "User not found" });
        return;
      }
      sendResponse(res, {
        status: status.OK,
        success: true,
        message: "Profile retrieved successfully",
        data: profile,
      });
    } catch (error) {
      sendError(error, res, next);
    }
  },
);

export const registerUser = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await registerUserService(req.body as registerDTO);

      res.cookie("accessToken", session.accessToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      }); // 7 days
      res.cookie("refreshToken", session.refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000,
      }); // 30 days
      sendResponse(res, {
        status: status.CREATED,
        success: true,
        message: "User registered successfully",
        data: session.user,
      });
    } catch (error) {
      sendError(error, res, next);
    }
  },
);

export const createUserWithRole = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      res
        .status(status.UNAUTHORIZED)
        .json({ message: "Authentication required" });
      return;
    }

    try {
      const result = await createUserWithRoleService(
        { userId: req.auth.userId, activeRole: req.auth.activeRole },
        req.body as createUserDTO,
      );

      sendResponse(res, {
        status: status.CREATED,
        success: true,
        message: "User created successfully",
        data: result,
      });
    } catch (error) {
      sendError(error, res, next);
    }
  },
);
