import type { CloudinaryAsset } from "../cloudinary/cloudinary";
import { uploadVideoAsset } from "../cloudinary/cloudinary";

export function videoUpload(
  file: Express.Multer.File,
  folder: string,
): Promise<CloudinaryAsset> {
  return uploadVideoAsset(file.path, folder);
}