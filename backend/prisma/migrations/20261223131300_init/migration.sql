-- DropForeignKey
ALTER TABLE "instructor_profiles" DROP CONSTRAINT "instructor_profiles_addressId_fkey";

-- AlterTable
ALTER TABLE "instructor_profiles" ALTER COLUMN "addressId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "instructor_profiles" ADD CONSTRAINT "instructor_profiles_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
