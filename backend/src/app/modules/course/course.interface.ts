export interface CreateModuleInput {
  title: string;
  description?: string;
  milestoneId: number;
  instructorId: number;
  image?: Express.Multer.File;
}

export interface UploadModuleVideoInput {
  moduleId: number;
  instructorId: number;
  video: Express.Multer.File;
}