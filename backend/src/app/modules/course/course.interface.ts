export interface CreateModuleInput {
  title: string;
  description?: string;
  milestoneId: number;
  instructorId: number;
  image?: Express.Multer.File;
  videos: Express.Multer.File[];
}