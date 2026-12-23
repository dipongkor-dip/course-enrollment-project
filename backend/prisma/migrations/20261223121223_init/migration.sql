/*
  Warnings:

  - You are about to drop the column `photoPublicId` on the `student_profiles` table. All the data in the column will be lost.
  - You are about to drop the column `photoUrl` on the `student_profiles` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "student_profiles" DROP CONSTRAINT "student_profiles_addressId_fkey";

-- AlterTable
ALTER TABLE "student_profiles" DROP COLUMN "photoPublicId",
DROP COLUMN "photoUrl",
ALTER COLUMN "addressId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
