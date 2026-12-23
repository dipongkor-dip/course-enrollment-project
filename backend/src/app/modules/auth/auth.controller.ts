import type { NextFunction, Request, Response } from "express";
import { AuthError } from "../../handler/AuthError";
import { isUserRole } from "../../utils/jsonwebtoken";
import {
  getProfileService,
  loginUserService,
  registerUserService,
  switchUserRoleService,
} from "./auth.service";
import sendResponse from "../../shared/sendResponse";
import status from "http-status";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sendError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof AuthError) {
    res.status(error.statusCode).json({ message: error.message });
    return;
  }
  next(error);
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const body: unknown = req.body;
  if (
    !isRecord(body) ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    (body.role !== undefined && !isUserRole(body.role))
  ) {
    res.status(400).json({
      message: "Email, password, and an optional valid role are required",
    });
    return;
  }

  try {
    const session = await loginUserService({
      email: body.email,
      password: body.password,
      ...(isUserRole(body.role) ? { role: body.role } : {}),
    });

    if (!session) {
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Login successful",
      data: session,
    });
  } catch (error) {
    sendError(error, res, next);
  }
}

export async function switchRole(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const body: unknown = req.body;
  if (!isRecord(body) || !isUserRole(body.role)) {
    res.status(400).json({ message: "A valid role is required" });
    return;
  }
  if (!req.auth) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  try {
    const session = await switchUserRoleService(req.auth.userId, body.role);
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Role switched successfully",
      data: session,
    });
  } catch (error) {
    sendError(error, res, next);
  }
}

export async function getProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.auth) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  try {
    const profile = await getProfileService(
      req.auth.userId,
      req.auth.activeRole,
    );
    if (!profile) {
      res.status(404).json({ message: "User not found" });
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
}

export async function registerUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const body: unknown = req.body;
  if (
    !isRecord(body) ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    (body.role !== undefined && !isUserRole(body.role))
  ) {
    res.status(400).json({
      message: "Email, password, and an optional valid role are required",
    });
    return;
  }

  try {
    const session = await registerUserService({
      email: body.email,
      password: body.password,
      ...(isUserRole(body.role) ? { role: body.role } : {}),
    });

    sendResponse(res, {
      status: status.CREATED,
      success: true,
      message: "User registered successfully",
      data: session,
    });
  } catch (error) {
    sendError(error, res, next);
  }
}
