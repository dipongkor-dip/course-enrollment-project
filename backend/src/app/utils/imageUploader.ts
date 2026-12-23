import type { CloudinaryAsset } from "../cloudinary/cloudinary";
import { uploadImageAsset } from "../cloudinary/cloudinary";

export function imageUpload(
  file: Express.Multer.File,
  folder: string,
): Promise<CloudinaryAsset> {
  return uploadImageAsset(file.path, folder);
}