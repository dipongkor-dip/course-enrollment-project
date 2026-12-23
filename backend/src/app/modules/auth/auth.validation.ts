import zod, { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("A valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("A valid email is required"),
  password: z.string().min(6, "Password is required"),
});

export const switchRoleSchema = z.object({
  changeRole: z.string().min(1, "Role is required"),
});

export const createUserSchema = z.object({
  fullname: z.string().min(1, "Full name is required"),
  contact: z.string().min(1, "Contact is required"),
  email: z.string().trim().email("A valid email is required"),
  password: z.string().min(6, "Password is required"),
  role: z.string().min(5, "At least one role is required"),
});

export type loginDTO = zod.infer<typeof loginSchema>;
export type registerDTO = zod.infer<typeof registerSchema>;
export type switchRoleDTO = zod.infer<typeof switchRoleSchema>;
export type createUserDTO = zod.infer<typeof createUserSchema>;
