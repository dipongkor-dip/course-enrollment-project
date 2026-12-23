import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("A valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("A valid email is required"),
  password: z.string().min(6, "Password is required"),
});

export const switchRoleSchema = z.object({
  role: z.string().min(1, "Role is required"),
});

export const createUserSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  contact: z.string().min(1, "Contact is required"),
  email: z.string().trim().email("A valid email is required"),
  password: z.string().min(6, "Password is required"),
  roles: z.array(z.string()).min(1, "At least one role is required"),
});