import { rm } from "node:fs/promises";
import { parse } from "node:path";
import { UserRole } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import {
  deleteCloudinaryAsset,
  type CloudinaryAsset,
} from "../../cloudinary/cloudinary";
import { imageUpload } from "../../utils/imageUploader";
import { videoUpload } from "../../utils/videoUploader";
import type { CreateModuleInput } from "./course.interface";

const minimumVideos = 8;
const maximumVideos = 10;

export class CourseServiceError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "CourseServiceError";
  }
}

function validateVideoMetadata(asset: CloudinaryAsset): void {
  if (
    asset.duration === null ||
    !Number.isFinite(asset.duration) ||
    asset.duration < 600 ||
    asset.duration > 900
  ) {
    throw new CourseServiceError(
      "Each video must be between 10 and 15 minutes long",
      400,
    );
  }

  const shortestSide = Math.min(asset.width, asset.height);
  const longestSide = Math.max(asset.width, asset.height);
  if (
    !Number.isFinite(shortestSide) ||
    !Number.isFinite(longestSide) ||
    shortestSide < 1080 ||
    longestSide > 2560
  ) {
    throw new CourseServiceError(
      "Each video must have a resolution between 1080p and 2K",
      400,
    );
  }
}

function videoTitle(file: Express.Multer.File, index: number): string {
  return parse(file.originalname).name.trim() || `Video ${index + 1}`;
}

export async function createModule(input: CreateModuleInput) {
  const files = [...(input.image ? [input.image] : []), ...input.videos];
  const uploadedAssets: CloudinaryAsset[] = [];

  try {
    if (input.videos.length < minimumVideos || input.videos.length > maximumVideos) {
      throw new CourseServiceError(
        `A module must contain between ${minimumVideos} and ${maximumVideos} videos`,
        400,
      );
    }

    const [milestone, instructor] = await Promise.all([
      prisma.milestone.findUnique({
        where: { id: input.milestoneId },
        select: { id: true },
      }),
      prisma.user.findUnique({
        where: { id: input.instructorId },
        select: { id: true, roles: true },
      }),
    ]);

    if (!milestone) {
      throw new CourseServiceError("Milestone not found", 404);
    }
    if (!instructor || !instructor.roles.includes(UserRole.INSTRUCTOR)) {
      throw new CourseServiceError("An instructor account is required", 403);
    }

    const thumbnail = input.image
      ? await imageUpload(input.image, `course-modules/${input.milestoneId}/thumbnails`)
      : undefined;
    if (thumbnail) {
      uploadedAssets.push(thumbnail);
    }

    const uploadedVideos: Array<{ file: Express.Multer.File; asset: CloudinaryAsset }> = [];
    for (const file of input.videos) {
      const asset = await videoUpload(file, `course-modules/${input.milestoneId}/videos`);
      uploadedAssets.push(asset);
      validateVideoMetadata(asset);
      uploadedVideos.push({ file, asset });
    }

    await Promise.all(files.map((file) => rm(file.path, { force: true })));

    return await prisma.module.create({
      data: {
        title: input.title,
        ...(input.description ? { description: input.description } : {}),
        milestoneId: input.milestoneId,
        instructorId: input.instructorId,
        ...(thumbnail
          ? {
              thumbnailAssetId: thumbnail.assetId,
              thumbnailPublicId: thumbnail.publicId,
              thumbnailUrl: thumbnail.secureUrl,
            }
          : {}),
        videos: {
          create: uploadedVideos.map(({ file, asset }, index) => ({
            title: videoTitle(file, index),
            cloudinaryAssetId: asset.assetId,
            cloudinaryPublicId: asset.publicId,
            secureUrl: asset.secureUrl,
            resourceType: asset.resourceType,
            format: asset.format,
            duration: asset.duration,
            bytes: BigInt(asset.bytes),
            width: asset.width,
            height: asset.height,
            cloudinaryVersion: asset.version,
          })),
        },
      },
      include: { videos: true },
    });
  } catch (error) {
    const cleanupResults = await Promise.allSettled([
      ...uploadedAssets.map((asset) =>
        deleteCloudinaryAsset(asset.publicId, asset.resourceType),
      ),
      ...files.map((file) => rm(file.path, { force: true })),
    ]);
    const cleanupErrors = cleanupResults.flatMap((result) =>
      result.status === "rejected" ? [result.reason] : [],
    );

    if (cleanupErrors.length > 0) {
      throw new AggregateError(
        [error, ...cleanupErrors],
        "Module creation failed and uploaded files could not all be cleaned up",
      );
    }

    throw error;
  }
}