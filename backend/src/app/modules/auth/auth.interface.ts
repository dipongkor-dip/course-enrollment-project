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
  tokenType: "Bearer";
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
