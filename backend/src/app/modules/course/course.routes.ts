import { Router } from "express";
import { authorization } from "../../authorization/authorization";
import { UserRole } from "../../../generated/prisma/client";
import { createModule } from "./course.controller";
import { moduleFileUpload } from "./course.upload";

const router: Router = Router();

router.post(
  "/modules",
  authorization(UserRole.INSTRUCTOR),
  moduleFileUpload,
  createModule,
);

export default router;