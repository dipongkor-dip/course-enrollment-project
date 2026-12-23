import { Router } from "express";
import { authorization } from "../../authorization/authorization";
import {
  createUserWithRole,
  getProfile,
  login,
  registerUser,
  switchRole,
} from "./auth.controller";
import { UserRole } from "../../../generated/prisma/browser";
import {
  createUserSchema,
  loginSchema,
  registerSchema,
  switchRoleSchema,
} from "./auth.validation";
import { validateSchema } from "../../middlewares/validation";

const router: Router = Router();

router.post("/login", validateSchema(loginSchema), login);
router.post(
  "/switch-role",
  validateSchema(switchRoleSchema),
  authorization(),
  switchRole,
);
router.get("/profile", authorization(), getProfile);
router.post("/register", validateSchema(registerSchema), registerUser);
router.post(
  "/create-user",
  validateSchema(createUserSchema),
  authorization(UserRole.ADMIN, UserRole.SUPERADMIN),
  createUserWithRole,
);

export default router;
