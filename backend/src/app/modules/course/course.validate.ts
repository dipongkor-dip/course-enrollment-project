import { z } from "zod";

const titleSchema = z.string().trim().min(1, "Title is required");
const descriptionSchema = z.string().trim().nullable().optional();
const relatedIdSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() !== "" ? Number(value) : value,
  z.number().int().positive("A valid related ID is required"),
);
const instructorIdsSchema = z
  .array(relatedIdSchema)
  .min(1, "At least one instructor is required")
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Instructor IDs must be unique",
  });

function requireAtLeastOneField<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
) {
  return schema.partial().refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });
}

export const createCourseSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
});
export const updateCourseSchema = requireAtLeastOneField(createCourseSchema);

export const createSubCourseSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  courseId: relatedIdSchema,
});
export const updateSubCourseSchema = requireAtLeastOneField(
  createSubCourseSchema,
);

export const createMilestoneSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  subCourseId: relatedIdSchema,
  instructorIds: instructorIdsSchema,
});
export const updateMilestoneSchema = requireAtLeastOneField(
  createMilestoneSchema,
);

export const createModuleSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  milestoneId: relatedIdSchema,
});
export const updateModuleSchema = requireAtLeastOneField(createModuleSchema);

export type createCourseDTO = z.infer<typeof createCourseSchema>;
export type updateCourseDTO = z.infer<typeof updateCourseSchema>;
export type createSubCourseDTO = z.infer<typeof createSubCourseSchema>;
export type updateSubCourseDTO = z.infer<typeof updateSubCourseSchema>;
export type createMilestoneDTO = z.infer<typeof createMilestoneSchema>;
export type updateMilestoneDTO = z.infer<typeof updateMilestoneSchema>;
export type createModuleDTO = z.infer<typeof createModuleSchema>;
export type updateModuleDTO = z.infer<typeof updateModuleSchema>;
