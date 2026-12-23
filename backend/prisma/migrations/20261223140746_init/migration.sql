/*
  Warnings:

  - You are about to drop the column `superAdminProfileId` on the `job_experiences` table. All the data in the column will be lost.
  - You are about to drop the `super_admin_profiles` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "job_experiences" DROP CONSTRAINT "job_experiences_superAdminProfileId_fkey";

-- DropForeignKey
ALTER TABLE "super_admin_profiles" DROP CONSTRAINT "super_admin_profiles_addressId_fkey";

-- DropForeignKey
ALTER TABLE "super_admin_profiles" DROP CONSTRAINT "super_admin_profiles_userId_fkey";

-- AlterTable
ALTER TABLE "job_experiences" DROP COLUMN "superAdminProfileId";

-- DropTable
DROP TABLE "super_admin_profiles";
