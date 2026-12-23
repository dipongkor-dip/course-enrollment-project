import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import multer from "multer";
import type { Request, RequestHandler, Response, NextFunction } from "express";
import sendResponse from "../../shared/sendResponse";

const maxFileSize = 512 * 1024 * 1024;
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, tmpdir()),
    filename: (_req, _file, callback) => callback(null, randomUUID()),
  }),
  limits: {
    fileSize: maxFileSize,
    files: 11,
    fieldSize: 16 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    const validImage = file.fieldname === "image" && file.mimetype.startsWith("image/");
    const validVideo = file.fieldname === "videos" && file.mimetype.startsWith("video/");

    if (!validImage && !validVideo) {
      callback(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
      return;
    }

    callback(null, true);
  },
});

const parseModuleFiles = upload.fields([
  { name: "image", maxCount: 1 },
  { name: "videos", maxCount: 10 },
]);

export const moduleFileUpload: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  parseModuleFiles(req, res, (error?: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      sendResponse(res, {
        status: 400,
        success: false,
        message: error.message,
        data: null,
      });
      return;
    }

    next(error);
  });
};
