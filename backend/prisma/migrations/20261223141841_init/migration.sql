/*
  Warnings:

  - Added the required column `contact` to the `admin_profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `fullname` to the `admin_profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `contact` to the `instructor_profiles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `fullname` to the `instructor_profiles` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "admin_profiles" ADD COLUMN     "contact" TEXT NOT NULL,
ADD COLUMN     "fullname" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "instructor_profiles" ADD COLUMN     "contact" TEXT NOT NULL,
ADD COLUMN     "fullname" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "student_profiles" ADD COLUMN     "contact" TEXT;
