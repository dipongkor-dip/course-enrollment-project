import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";
import type { UploadApiOptions, UploadApiResponse } from "cloudinary";
import config from "../config";

export type CloudinaryResourceType = "image" | "video";

export interface CloudinaryAsset {
  assetId: string;
  publicId: string;
  secureUrl: string;
  resourceType: CloudinaryResourceType;
  format: string | null;
  duration: number | null;
  bytes: number;
  width: number;
  height: number;
  version: number;
}

function configureCloudinary(): void {
  const cloudName = config.CLOUDINARY.CLOUD_NAME;
  const apiKey = config.CLOUDINARY.API_KEY;
  const apiSecret = config.CLOUDINARY.API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are required",
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

function mapAsset(
  result: UploadApiResponse,
  resourceType: CloudinaryResourceType,
): CloudinaryAsset {
  if (!result.asset_id || !result.public_id || !result.secure_url) {
    throw new Error("Cloudinary returned incomplete asset metadata");
  }

  return {
    assetId: result.asset_id,
    publicId: result.public_id,
    secureUrl: result.secure_url,
    resourceType,
    format: result.format ?? null,
    duration: result.duration ?? null,
    bytes: result.bytes,
    width: result.width,
    height: result.height,
    version: result.version,
  };
}

export async function uploadImageAsset(
  filePath: string,
  folder: string,
): Promise<CloudinaryAsset> {
  configureCloudinary();
  const result = await cloudinary.uploader.upload(filePath, {
    folder,
    resource_type: "image",
    unique_filename: true,
    overwrite: false,
  });
  return mapAsset(result, "image");
}

export async function uploadVideoAsset(
  filePath: string,
  folder: string,
): Promise<CloudinaryAsset> {
  configureCloudinary();
  const options: UploadApiOptions = {
    folder,
    resource_type: "video",
    unique_filename: true,
    overwrite: false,
  };

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    cloudinary.uploader.upload_large(filePath, options, (error, response) => {
      if (error) {
        reject(error);
      } else if (response) {
        resolve(response);
      } else {
        reject(new Error("Cloudinary returned no video upload result"));
      }
    });
  });

  return mapAsset(result, "video");
}

export async function deleteCloudinaryAsset(
  publicId: string,
  resourceType: CloudinaryResourceType,
): Promise<void> {
  configureCloudinary();
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
  });

  if (result.result !== "ok" && result.result !== "not found") {
    throw new Error(`Cloudinary failed to delete asset "${publicId}"`);
  }
}
