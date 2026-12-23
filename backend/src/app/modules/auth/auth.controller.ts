import type { NextFunction, Request, Response } from "express";
import { AuthError } from "../../handler/AuthError";
import { isUserRole } from "../../utils/jsonwebtoken";
import {
  createUserWithRoleService,
  getProfileService,
  loginUserService,
  registerUserService,
  switchUserRoleService,
} from "./auth.service";
import sendResponse from "../../shared/sendResponse";
import status from "http-status";
import { loginSchema, registerSchema } from "./auth.validation";
import { setAuthCookie } from "../../utils/cookies";
import type { CreateUserWithRoleInput } from "./auth.interface";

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
  const validation = loginSchema.safeParse(req.body);
  if (!validation.success) {
    sendResponse(res, {
      status: status.BAD_REQUEST,
      success: false,
      message: validation.error.issues.map((issue) => issue.message).join(", "),
      data: null,
    });
    return;
  }

  try {
    const session = await loginUserService({
      email: validation.data.email,
      password: validation.data.password,
    });

    if (!session) {
      res.status(401).json({ message: "Invalid email or password" });
      return;
    }

    setAuthCookie(res, session.accessToken);
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Login successful",
      data: session.user,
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
  if (!req.auth) {
    res
      .status(status.UNAUTHORIZED)
      .json({ message: "Authentication required" });
    return;
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("newRole" in body) ||
    !isUserRole(body.newRole)
  ) {
    res
      .status(status.BAD_REQUEST)
      .json({ message: "A valid newRole is required" });
    return;
  }

  try {
    const session = await switchUserRoleService(req.auth.userId, body.newRole);
    setAuthCookie(res, session.accessToken);
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Role switched successfully",
      data: session.user,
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
}

export async function registerUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const validation = registerSchema.safeParse(req.body);
  if (!validation.success) {
    sendResponse(res, {
      status: status.BAD_REQUEST,
      success: false,
      message: validation.error.issues.map((issue) => issue.message).join(", "),
      data: null,
    });
    return;
  }

  try {
    const session = await registerUserService(validation.data);

    setAuthCookie(res, session.accessToken);
    sendResponse(res, {
      status: status.CREATED,
      success: true,
      message: "User registered successfully",
      data: session.user,
    });
  } catch (error) {
    sendError(error, res, next);
  }
}

export async function createUserWithRole(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.auth) {
    res
      .status(status.UNAUTHORIZED)
      .json({ message: "Authentication required" });
    return;
  }

  const validation = registerSchema.safeParse(req.body);
  if (!validation.success) {
    sendResponse(res, {
      status: status.BAD_REQUEST,
      success: false,
      message: validation.error.issues.map((issue) => issue.message).join(", "),
      data: null,
    });
    return;
  }

  try {
    const session = await createUserWithRoleService(
      { userId: req.auth.userId, activeRole: req.auth.activeRole },
      validation.data as CreateUserWithRoleInput,
    );

    sendResponse(res, {
      status: status.CREATED,
      success: true,
      message: "User created successfully",
      data: session,
    });
  } catch (error) {
    sendError(error, res, next);
  }
}
