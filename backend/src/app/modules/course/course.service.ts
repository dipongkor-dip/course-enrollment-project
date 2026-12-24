import { rm } from "node:fs/promises";
import { parse } from "node:path";
import { UserRole } from "../../../generated/prisma/client";
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import {
  deleteCloudinaryAsset,
  type CloudinaryAsset,
} from "../../cloudinary/cloudinary";
import { imageUpload } from "../../utils/imageUploader";
import { videoUpload } from "../../utils/videoUploader";
import type {
  CreateModuleInput,
  UploadModuleVideoInput,
} from "./course.interface";
import type {
  createCourseDTO,
  createMilestoneDTO,
  createSubCourseDTO,
} from "./course.validate";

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

async function getAdminProfile(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      roles: true,
      adminProfile: { select: { id: true } },
    },
  });

  if (
    !user ||
    (!user.roles.includes(UserRole.ADMIN) &&
      !user.roles.includes(UserRole.SUPERADMIN)) ||
    !user.adminProfile
  ) {
    throw new CourseServiceError("Admin privileges are required", 403);
  }

  return user.adminProfile;
}

async function assertInstructorAssignedToMilestone(
  milestoneId: number,
  instructorId: number,
): Promise<void> {
  const assignment = await prisma.milestone.findFirst({
    where: {
      id: milestoneId,
      OR: [
        { instructors: { some: { userId: instructorId } } },
        {
          subCourse: {
            instructors: { some: { userId: instructorId } },
          },
        },
        {
          subCourse: {
            course: {
              instructors: { some: { userId: instructorId } },
            },
          },
        },
      ],
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new CourseServiceError(
      "You are not assigned to this course, sub-course, or milestone",
      403,
    );
  }
}

const courseInclude = {
  subCourses: {
    include: {
      milestones: {
        include: {
          instructors: { select: { userId: true } },
          modules: { include: { videos: true } },
        },
      },
    },
  },
} satisfies Prisma.CourseInclude;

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

async function createModule(input: CreateModuleInput) {
  const files = input.image ? [input.image] : [];
  const uploadedAssets: CloudinaryAsset[] = [];

  try {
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
    await assertInstructorAssignedToMilestone(
      input.milestoneId,
      input.instructorId,
    );

    const thumbnail = input.image
      ? await imageUpload(
          input.image,
          `course-modules/${input.milestoneId}/thumbnails`,
        )
      : undefined;
    if (thumbnail) {
      uploadedAssets.push(thumbnail);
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

async function uploadModuleVideo(input: UploadModuleVideoInput) {
  const uploadedAssets: CloudinaryAsset[] = [];

  try {
    const module = await prisma.module.findUnique({
      where: { id: input.moduleId },
      select: {
        id: true,
        milestoneId: true,
        instructorId: true,
        isComplete: true,
        _count: { select: { videos: true } },
      },
    });

    if (!module) {
      throw new CourseServiceError("Module not found", 404);
    }
    if (module.instructorId !== input.instructorId) {
      throw new CourseServiceError(
        "Only the assigned instructor can upload module videos",
        403,
      );
    }
    await assertInstructorAssignedToMilestone(
      module.milestoneId,
      input.instructorId,
    );
    if (module.isComplete) {
      throw new CourseServiceError(
        "No more videos can be uploaded to a completed module",
        409,
      );
    }
    if (module._count.videos >= maximumVideos) {
      throw new CourseServiceError(
        `A module cannot contain more than ${maximumVideos} videos`,
        400,
      );
    }

    const asset = await videoUpload(
      input.video,
      `course-modules/${module.milestoneId}/videos`,
    );
    uploadedAssets.push(asset);
    validateVideoMetadata(asset);

    await rm(input.video.path, { force: true });

    const createdVideo = await prisma.video.create({
      data: {
        title: videoTitle(input.video, module._count.videos),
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
        moduleId: module.id,
      },
    });

    return createdVideo;
  } catch (error) {
    const cleanupResults = await Promise.allSettled([
      ...uploadedAssets.map((asset) =>
        deleteCloudinaryAsset(asset.publicId, asset.resourceType),
      ),
      rm(input.video.path, { force: true }),
    ]);
    const cleanupErrors = cleanupResults.flatMap((result) =>
      result.status === "rejected" ? [result.reason] : [],
    );

    if (cleanupErrors.length > 0) {
      throw new AggregateError(
        [error, ...cleanupErrors],
        "Video upload failed and uploaded files could not all be cleaned up",
      );
    }

    throw error;
  }
}

async function completeModule(moduleId: number, instructorId: number) {
  const module = await prisma.module.findUnique({
    where: { id: moduleId },
    select: {
      id: true,
      instructorId: true,
      milestoneId: true,
      isComplete: true,
      _count: { select: { videos: true } },
    },
  });

  if (!module) {
    throw new CourseServiceError("Module not found", 404);
  }
  if (module.instructorId !== instructorId) {
    throw new CourseServiceError(
      "Only the assigned instructor can complete this module",
      403,
    );
  }
  await assertInstructorAssignedToMilestone(module.milestoneId, instructorId);
  if (module._count.videos < minimumVideos) {
    throw new CourseServiceError(
      `A module must contain at least ${minimumVideos} videos before completion`,
      400,
    );
  }
  if (module._count.videos > maximumVideos) {
    throw new CourseServiceError(
      `A module cannot contain more than ${maximumVideos} videos`,
      400,
    );
  }

  if (module.isComplete) {
    return {
      id: module.id,
      isComplete: true,
      _count: module._count,
    };
  }

  return prisma.module.update({
    where: { id: module.id },
    data: { isComplete: true },
    select: {
      id: true,
      isComplete: true,
      _count: { select: { videos: true } },
    },
  });
}

const courseCreate = async (adminId: number, payload: createCourseDTO) => {
  const adminProfile = await getAdminProfile(adminId);
  // const instructorIds = await validateInstructorIds(payload.instructorIds);

  return prisma.course.create({
    data: {
      title: payload.title,
      ...(payload.description ? { description: payload.description } : {}),
      adminId: adminProfile.id,
    },
  });
};

const subCourseCreate = async (
  adminId: number,
  payload: createSubCourseDTO,
) => {
  const adminProfile = await getAdminProfile(adminId);

  const course = await prisma.course.findUnique({
    where: { id: payload.courseId },
    select: { id: true, adminId: true },
  });

  if (!course) {
    throw new CourseServiceError("Course not found", 404);
  }
  if (course.adminId !== adminProfile.id) {
    throw new CourseServiceError(
      "You can only add sub-courses to courses you manage",
      403,
    );
  }

  return prisma.subCourse.create({
    data: {
      title: payload.title,
      ...(payload.description ? { description: payload.description } : {}),
      courseId: course.id,
    },
  });
};

const createMilestone = async (
  adminId: number,
  payload: createMilestoneDTO,
) => {
  const adminProfile = await getAdminProfile(adminId);

  const subCourse = await prisma.subCourse.findUnique({
    where: { id: payload.subCourseId },
    select: { id: true, course: { select: { adminId: true } } },
  });

  if (!subCourse) {
    throw new CourseServiceError("Sub-course not found", 404);
  }
  if (subCourse.course.adminId !== adminProfile.id) {
    throw new CourseServiceError(
      "You can only add milestones to courses you manage",
      403,
    );
  }

  return prisma.milestone.create({
    data: {
      title: payload.title,
      ...(payload.description ? { description: payload.description } : {}),
      subCourseId: subCourse.id,
    },
    include: { instructors: { select: { userId: true } } },
  });
};

async function getCourses(userId: number, activeRole: UserRole) {
  if (activeRole === UserRole.ADMIN || activeRole === UserRole.SUPERADMIN) {
    return prisma.course.findMany({
      include: courseInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  if (activeRole !== UserRole.INSTRUCTOR) {
    throw new CourseServiceError("Insufficient role", 403);
  }

  return prisma.course.findMany({
    where: {
      OR: [
        { instructors: { some: { userId } } },
        { subCourses: { some: { instructors: { some: { userId } } } } },
        {
          subCourses: {
            some: {
              milestones: { some: { instructors: { some: { userId } } } },
            },
          },
        },
      ],
    },
    include: courseInclude,
    orderBy: { createdAt: "desc" },
  });
}

export const courseService = {
  createModule,
  uploadModuleVideo,
  completeModule,
  courseCreate,
  subCourseCreate,
  createMilestone,
  getCourses,
};
