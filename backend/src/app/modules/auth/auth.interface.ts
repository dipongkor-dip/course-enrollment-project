import { UserRole } from "../../../generated/prisma/client";

export interface AuthClaims {
  userId: number;
  activeRole: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
  role?: UserRole;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    email: string;
    roles: UserRole[];
    activeRole: UserRole;
  };
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthClaims;
    }
  }
}

export interface RegisterInput {
  email: string;
  password: string;
}

export interface CreateUserWithRoleInput {
  email: string;
  password: string;
  role: UserRole;
  fullName: string;
  contact: string;
}