import { Router } from "express";
import { authorization } from "../../authorization/authorization";
import { getProfile, login, registerUser, switchRole } from "./auth.controller";

const router: Router = Router();

router.post("/login", login);
router.post("/switch-role", authorization(), switchRole);
router.get("/profile", authorization(), getProfile);
router.post("/register", registerUser);

export default router;
