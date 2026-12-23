import bcrypt from "bcryptjs";
import { UserRole } from "../../generated/prisma/client";
import config from "../config";
import { prisma } from "../../lib/prisma";

export async function ensureSuperAdmin(): Promise<void> {
  const existingSuperAdmin = await prisma.user.findFirst({
    where: { roles: { has: UserRole.SUPERADMIN } },
    select: { id: true },
  });

  if (existingSuperAdmin) {
    console.log("✅ Super admin already exists. Skipping creation.");
    return;
  }

  const saltRounds = Number(config.BCRYPT_SALT_ROUND || 10);
  if (!Number.isInteger(saltRounds) || saltRounds < 4 || saltRounds > 31) {
    throw new Error("BCRYPT_SALT_ROUND must be an integer between 4 and 31.");
  }

  const password = await bcrypt.hash(config.SUPER_ADMIN_PASS, saltRounds);
  await prisma.user.create({
    data: {
      email: config.SUPER_ADMIN_EMAIL,
      phoneNumber: config.SUPER_ADMIN_CONTACT,
      password,
      roles: [UserRole.SUPERADMIN],
      adminProfile: { create: {
        fullname: "Super Admin",
        contact: config.SUPER_ADMIN_CONTACT,
      } },
    },
  });

  console.log("✅ Initial super admin account created.");
}
