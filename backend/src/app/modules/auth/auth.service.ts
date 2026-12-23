import bcrypt from "bcryptjs";
import { UserRole } from "../../../generated/prisma/client";
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import { signAccessToken } from "../../utils/jsonwebtoken";
import type { AuthSession, LoginInput } from "./auth.interface";
import { AuthError } from "../../handler/AuthError";

function createSession(
  user: { id: number; email: string; roles: UserRole[] },
  activeRole: UserRole,
): AuthSession {
  return {
    accessToken: signAccessToken(user.id, activeRole),
    tokenType: "Bearer",
    user: {
      id: user.id,
      email: user.email,
      roles: user.roles,
      activeRole,
    },
  };
}

export async function loginUserService(
  input: LoginInput,
): Promise<AuthSession | null> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, password: true, roles: true },
  });

  if (
    !user?.password ||
    !(await bcrypt.compare(input.password, user.password))
  ) {
    return null;
  }

  if ((user.roles as UserRole[]).length === 0) {
    throw new AuthError("User has no assigned roles", 403);
  }

  const activeRole = input.role ?? user.roles[0];
  if (!activeRole || !(user.roles as UserRole[]).includes(activeRole)) {
    throw new AuthError("Requested role is not assigned to this user", 403);
  }

  return createSession(user, activeRole);
}

export async function switchUserRoleService(
  userId: number,
  activeRole: UserRole,
): Promise<AuthSession> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, roles: true },
  });

  if (!user) {
    throw new AuthError("User not found", 401);
  }
  if (!(user.roles as UserRole[]).includes(activeRole)) {
    throw new AuthError("Requested role is not assigned to this user", 403);
  }

  return createSession(user, activeRole);
}

export async function registerUserService(input: LoginInput): Promise<AuthSession> {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AuthError("Email is already registered", 409);
  }

  const hashedPassword = await bcrypt.hash(input.password, 10);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      password: hashedPassword,
    },
    select: { id: true, email: true, roles: true },
  });

  const activeRole = user.roles[0];
  if (!activeRole) {
    throw new AuthError("New user has no assigned role", 403);
  }

  return createSession(user, activeRole);
}

export async function getProfileService(userId: number, activeRole: UserRole) {
  const profileSelectionByRole = {
    [UserRole.STUDENT]: {
      studentProfile: {
        include: {
          address: true,
          education: true,
          jobProfile: true,
          jobExperiences: true,
          skills: true,
          importantLinks: true,
          onlineJudgeHandles: true,
          xpscAttendances: true,
          certifications: true,
        },
      },
    },
    [UserRole.INSTRUCTOR]: {
      instructorProfile: {
        include: {
          address: true,
          jobExperience: true,
          skills: true,
          importantLinks: true,
          education: true,
        },
      },
    },
    [UserRole.ADMIN]: {
      adminProfile: {
        include: {
          jobExperience: true,
          skills: true,
          importantLinks: true,
        },
      },
    },
    [UserRole.SUPERADMIN]: {
      superAdminProfile: true,
    },
  } as unknown as Record<UserRole, Prisma.UserSelect>;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      phoneNumber: true,
      avatarUrl: true,
      roles: true,
      ...profileSelectionByRole[activeRole],
    },
  });

  if (!user) return null;
  if (!(user.roles as UserRole[]).includes(activeRole)) {
    throw new AuthError("Active role is not assigned to this user", 403);
  }

  return { ...user, activeRole };
}

