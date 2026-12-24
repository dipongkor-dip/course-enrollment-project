import { rm } from "node:fs/promises";
import { Router } from "express";
import type { RequestHandler } from "express";
import { authorization } from "../../authorization/authorization";
import { UserRole } from "../../../generated/prisma/client";
import {
  moduleImageUpload,
  moduleVideoUpload,
} from "./course.upload";
import { courseController } from "./course.controller";
import { validateSchema } from "../../middlewares/validation";
import {
  createCourseSchema,
  createMilestoneSchema,
  createModuleSchema,
  createSubCourseSchema,
} from "./course.validate";

const router: Router = Router();

const validateModuleBody: RequestHandler = (req, res, next) => {
  const validation = createModuleSchema.safeParse(req.body);

  if (!validation.success) {
    const errors = validation.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));

    const cleanup = req.file
      ? rm(req.file.path, { force: true })
      : Promise.resolve();
    void cleanup
      .then(() => {
        res.status(400).json({
          success: false,
          message: "Validation error",
          errors,
        });
      })
      .catch(next);
    return;
  }

  req.body = validation.data;
  next();
};

router.get(
  "/",
  authorization(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.INSTRUCTOR),
  courseController.getCourses,
);

router.post(
  "/modules",
  authorization(UserRole.INSTRUCTOR),
  moduleImageUpload,
  validateModuleBody,
  courseController.createModule,
);

router.post(
  "/modules/:moduleId/videos",
  authorization(UserRole.INSTRUCTOR),
  moduleVideoUpload,
  courseController.uploadModuleVideo,
);

router.post(
  "/modules/:moduleId/complete",
  authorization(UserRole.INSTRUCTOR),
  courseController.completeModule,
);

router.post(
  "/course-create",
  validateSchema(createCourseSchema),
  authorization(UserRole.ADMIN, UserRole.SUPERADMIN),
  courseController.courseCreate,
);

router.post(
  "/create-subcourse",
  validateSchema(createSubCourseSchema),
  authorization(UserRole.ADMIN, UserRole.SUPERADMIN),
  courseController.subCourseCreate,
);

router.post(
  "/create-milestone",
  validateSchema(createMilestoneSchema),
  authorization(UserRole.ADMIN, UserRole.SUPERADMIN),
  courseController.milestoneCreate,
);

export default router;
