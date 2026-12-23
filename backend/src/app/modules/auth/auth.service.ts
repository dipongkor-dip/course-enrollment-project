import bcrypt from "bcryptjs";
import { UserRole } from "../../../generated/prisma/client";
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import type {
  AuthSession,
  LoginInput,
  RegisterInput,
} from "./auth.interface";
import { AuthError } from "../../handler/AuthError";
import status from "http-status";
import { signAccessToken, signRefreshToken } from "../../utils/jsonwebtoken";
import type { createUserDTO, switchRoleDTO } from "./auth.validation";

function createSession(
  user: { id: number; email: string; roles: UserRole[] },
  activeRole: UserRole,
): AuthSession {
  return {
    accessToken: signAccessToken(user.id, activeRole),
    refreshToken: signRefreshToken(user.id),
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
    throw new AuthError("User has no assigned roles", status.FORBIDDEN);
  }

  const activeRole = input.role ?? user.roles[0];
  if (!activeRole || !(user.roles as UserRole[]).includes(activeRole)) {
    throw new AuthError(
      "Requested role is not assigned to this user",
      status.FORBIDDEN,
    );
  }

  return createSession(user, activeRole);
}

export async function switchUserRoleService(
  userId: number,
  payload: switchRoleDTO,
): Promise<AuthSession> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, roles: true },
  });

  if (!user) {
    throw new AuthError("User not found", status.UNAUTHORIZED);
  }
  if (!(user.roles as UserRole[]).includes(payload.changeRole as UserRole)) {
    throw new AuthError(
      "Requested role is not assigned to this user",
      status.FORBIDDEN,
    );
  }

  return createSession(user, payload.changeRole as UserRole);
}

export async function registerUserService(
  input: RegisterInput,
): Promise<AuthSession> {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AuthError("Email is already registered", status.CONFLICT);
  }

  const hashedPassword = await bcrypt.hash(input.password, 10);

  const name = input.email.split("@")[0];

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email: input.email,
        password: hashedPassword,
      },
      select: { id: true, email: true, roles: true },
    });

    await tx.studentProfile.create({
      data: {
        userId: newUser.id,
        fullName: name as string,
      },
    });

    return newUser;
  });

  const activeRole = user.roles[0];
  if (!activeRole) {
    throw new AuthError("New user has no assigned role", status.FORBIDDEN);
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
      adminProfile: {
        include: {
          jobExperience: true,
          skills: true,
          importantLinks: true,
        },
      },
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
    throw new AuthError(
      "Active role is not assigned to this user",
      status.FORBIDDEN,
    );
  }

  return { ...user, activeRole };
}

export async function createUserWithRoleService(
  superUser: {
    userId: number;
    activeRole: UserRole;
  },
  payload: createUserDTO,
): Promise<{ id: number; email: string; roles: UserRole[] }> {
  const suUs = await prisma.user.findUnique({
    where: { id: superUser.userId },
    select: { roles: true },
  });

  if (!suUs || !suUs.roles.includes(superUser.activeRole)) {
    throw new AuthError(
      "Superuser not found or role mismatch",
      status.UNAUTHORIZED,
    );
  }

  if (
    (superUser.activeRole == UserRole.SUPERADMIN &&
      payload.role == UserRole.ADMIN) ||
    (superUser.activeRole == UserRole.SUPERADMIN &&
      payload.role == UserRole.INSTRUCTOR)
  ) {
    const newUser = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: payload.email,
          password: await bcrypt.hash(payload.password, 10),
          roles: [payload.role as UserRole],
        },
        select: { id: true, email: true, roles: true },
      });

      await tx.adminProfile.create({
        data: {
          fullname: payload.fullname,
          contact: payload.contact,
          userId: createdUser.id,
        },
      });

      return createdUser;
    });

    return newUser;
  }

  if (
    superUser.activeRole == UserRole.ADMIN &&
    payload.role == UserRole.INSTRUCTOR
  ) {
    const newUser = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: payload.email,
          password: await bcrypt.hash(payload.password, 10),
          roles: [payload.role as UserRole],
        },
        select: { id: true, email: true, roles: true },
      });

      await tx.instructorProfile.create({
        data: {
          userId: createdUser.id,
          fullname: payload.fullname,
          contact: payload.contact,
        },
      });

      return createdUser;
    });

    return newUser;
  }

  throw new AuthError("Unauthorized role creation attempt", status.FORBIDDEN);
}
