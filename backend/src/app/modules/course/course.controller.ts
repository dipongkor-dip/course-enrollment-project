import { rm } from "node:fs/promises";
import type { NextFunction, Request, Response } from "express";
import catchAsync from "../../shared/catchAsync";
import sendResponse from "../../shared/sendResponse";
import {
  courseService,
  CourseServiceError,
} from "./course.service";
import type {
  createCourseDTO,
  createMilestoneDTO,
  createModuleDTO,
  createSubCourseDTO,
} from "./course.validate";

async function removeTempFiles(files: Express.Multer.File[]): Promise<void> {
  await Promise.all(files.map((file) => rm(file.path, { force: true })));
}

function sendInvalidRequest(
  res: Response,
  files: Express.Multer.File[],
  message: string,
): Promise<void> {
  return removeTempFiles(files).then(() => {
    sendResponse(res, { status: 400, success: false, message, data: null });
  });
}

const createModule = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const files = req.file ? [req.file] : [];
    const body = req.body as createModuleDTO;

    if (!req.auth) {
      await sendInvalidRequest(
        res,
        files,
        "An authenticated instructor is required",
      );
      return;
    }

    try {
      const createdModule = await courseService.createModule({
        title: body.title,
        ...(body.description
          ? { description: body.description }
          : {}),
        milestoneId: body.milestoneId,
        instructorId: req.auth.userId,
        ...(req.file ? { image: req.file } : {}),
      });

      sendResponse(res, {
        status: 201,
        success: true,
        message: "Module created successfully",
        data: {
          ...createdModule,
          videos: createdModule.videos.map((video) => ({
            ...video,
            bytes: video.bytes?.toString() ?? null,
          })),
        },
      });
    } catch (error) {
      if (error instanceof CourseServiceError) {
        sendResponse(res, {
          status: error.statusCode,
          success: false,
          message: error.message,
          data: null,
        });
        return;
      }

      console.error(error);
      next(error);
    }
  },
);

const uploadModuleVideo = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const file = req.file;
    const moduleId = Number(req.params.moduleId);

    if (!Number.isSafeInteger(moduleId) || moduleId < 1) {
      await sendInvalidRequest(
        res,
        file ? [file] : [],
        "A valid module ID is required",
      );
      return;
    }

    if (!file) {
      sendResponse(res, {
        status: 400,
        success: false,
        message: "A video file is required",
        data: null,
      });
      return;
    }

    if (!req.auth) {
      await sendInvalidRequest(
        res,
        [file],
        "An authenticated instructor is required",
      );
      return;
    }

    try {
      const createdVideo = await courseService.uploadModuleVideo({
        moduleId,
        instructorId: req.auth.userId,
        video: file,
      });

      sendResponse(res, {
        status: 201,
        success: true,
        message: "Video uploaded successfully",
        data: {
          ...createdVideo,
          bytes: createdVideo.bytes?.toString() ?? null,
        },
      });
    } catch (error) {
      if (error instanceof CourseServiceError) {
        await removeTempFiles([file]);
        sendResponse(res, {
          status: error.statusCode,
          success: false,
          message: error.message,
          data: null,
        });
        return;
      }

      console.error(error);
      next(error);
    }
  },
);

const completeModule = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const moduleId = Number(req.params.moduleId);

    if (!Number.isSafeInteger(moduleId) || moduleId < 1) {
      sendResponse(res, {
        status: 400,
        success: false,
        message: "A valid module ID is required",
        data: null,
      });
      return;
    }

    if (!req.auth) {
      sendResponse(res, {
        status: 401,
        success: false,
        message: "An authenticated instructor is required",
        data: null,
      });
      return;
    }

    try {
      const completedModule = await courseService.completeModule(
        moduleId,
        req.auth.userId,
      );
      sendResponse(res, {
        status: 200,
        success: true,
        message: "Module completed successfully",
        data: {
          id: completedModule.id,
          isComplete: completedModule.isComplete,
          videoCount: completedModule._count.videos,
        },
      });
    } catch (error) {
      if (error instanceof CourseServiceError) {
        sendResponse(res, {
          status: error.statusCode,
          success: false,
          message: error.message,
          data: null,
        });
        return;
      }

      console.error(error);
      next(error);
    }
  },
);

const getCourses = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      sendResponse(res, {
        status: 401,
        success: false,
        message: "Authentication required",
        data: null,
      });
      return;
    }

    try {
      const courses = await courseService.getCourses(
        req.auth.userId,
        req.auth.activeRole,
      );
      sendResponse(res, {
        status: 200,
        success: true,
        message: "Courses retrieved successfully",
        data: courses.map((course) => ({
          ...course,
          subCourses: course.subCourses.map((subCourse) => ({
            ...subCourse,
            milestones: subCourse.milestones.map((milestone) => ({
              ...milestone,
              modules: milestone.modules.map((module) => ({
                ...module,
                videos: module.videos.map((video) => ({
                  ...video,
                  bytes: video.bytes?.toString() ?? null,
                })),
              })),
            })),
          })),
        })),
      });
    } catch (error) {
      if (error instanceof CourseServiceError) {
        sendResponse(res, {
          status: error.statusCode,
          success: false,
          message: error.message,
          data: null,
        });
        return;
      }

      console.error(error);
      next(error);
    }
  },
);

const courseCreate = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      sendResponse(res, {
        status: 401,
        success: false,
        message: "An authenticated admin is required",
        data: null,
      });
      return;
    }

    try {
      const createdCourse = await courseService.courseCreate(
        req.auth.userId,
        req.body as createCourseDTO,
      );
      sendResponse(res, {
        status: 201,
        success: true,
        message: "Course created successfully",
        data: createdCourse,
      });
    } catch (error) {
      if (error instanceof CourseServiceError) {
        sendResponse(res, {
          status: error.statusCode,
          success: false,
          message: error.message,
          data: null,
        });
        return;
      }

      console.error(error);
      next(error);
    }
  },
);

const subCourseCreate = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      sendResponse(res, {
        status: 401,
        success: false,
        message: "An authenticated admin is required",
        data: null,
      });
      return;
    }

    try {
      const createdSubCourse = await courseService.subCourseCreate(
        req.auth.userId,
        req.body as createSubCourseDTO,
      );
      sendResponse(res, {
        status: 201,
        success: true,
        message: "Sub-course created successfully",
        data: createdSubCourse,
      });
    } catch (error) {
      if (error instanceof CourseServiceError) {
        sendResponse(res, {
          status: error.statusCode,
          success: false,
          message: error.message,
          data: null,
        });
        return;
      }

      console.error(error);
      next(error);
    }
  },
);

const milestoneCreate = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      sendResponse(res, {
        status: 401,
        success: false,
        message: "An authenticated admin is required",
        data: null,
      });
      return;
    }

    try {
      const createdMilestone = await courseService.createMilestone(
        req.auth.userId,
        req.body as createMilestoneDTO,
      );
      sendResponse(res, {
        status: 201,
        success: true,
        message: "Milestone created successfully",
        data: createdMilestone,
      });
    } catch (error) {
      if (error instanceof CourseServiceError) {
        sendResponse(res, {
          status: error.statusCode,
          success: false,
          message: error.message,
          data: null,
        });
        return;
      }

      console.error(error);
      next(error);
    }
  },
);

export const courseController = {
  getCourses,
  createModule,
  uploadModuleVideo,
  completeModule,
  courseCreate,
  subCourseCreate,
  milestoneCreate,
};
