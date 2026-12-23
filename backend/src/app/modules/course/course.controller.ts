import { rm } from "node:fs/promises";
import type { NextFunction, Request, Response } from "express";
import catchAsync from "../../shared/catchAsync";
import sendResponse from "../../shared/sendResponse";
import { CourseServiceError, createModule as createModuleService } from "./course.service";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getUploadedFiles(req: Request): {
  image?: Express.Multer.File;
  videos: Express.Multer.File[];
} {
  const files = req.files;
  if (!files || Array.isArray(files)) {
    return { videos: [] };
  }

  const image = files.image?.[0];
  return {
    ...(image ? { image } : {}),
    videos: files.videos ?? [],
  };
}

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

export const createModule = catchAsync(
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const uploaded = getUploadedFiles(req);
    const files = [...(uploaded.image ? [uploaded.image] : []), ...uploaded.videos];
    const body: unknown = req.body;

    if (
      !isRecord(body) ||
      typeof body.title !== "string" ||
      body.title.trim().length === 0 ||
      (body.description !== undefined && typeof body.description !== "string")
    ) {
      await sendInvalidRequest(res, files, "A title and optional description are required");
      return;
    }

    const milestoneId = Number(body.milestoneId);
    if (!Number.isSafeInteger(milestoneId) || milestoneId < 1) {
      await sendInvalidRequest(res, files, "A valid milestoneId is required");
      return;
    }

    if (!req.auth) {
      await sendInvalidRequest(res, files, "An authenticated instructor is required");
      return;
    }

    try {
      const createdModule = await createModuleService({
        title: body.title.trim(),
        ...(typeof body.description === "string" && body.description.trim()
          ? { description: body.description.trim() }
          : {}),
        milestoneId,
        instructorId: req.auth.userId,
        ...(uploaded.image ? { image: uploaded.image } : {}),
        videos: uploaded.videos,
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