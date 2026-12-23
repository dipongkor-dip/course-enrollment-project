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

const router: Router = Router();

router.post("/login", login);
router.post("/switch-role", authorization(), switchRole);
router.get("/profile", authorization(), getProfile);
router.post("/register", registerUser);
router.post(
  "/create-user",
  authorization(UserRole.ADMIN, UserRole.SUPERADMIN),
  createUserWithRole,
);

export default router;
