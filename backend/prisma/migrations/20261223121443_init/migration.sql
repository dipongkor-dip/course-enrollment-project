-- AlterTable
ALTER TABLE "admin_profiles" ADD COLUMN     "addressId" INTEGER;

-- AlterTable
ALTER TABLE "job_experiences" ADD COLUMN     "superAdminProfileId" INTEGER;

-- AlterTable
ALTER TABLE "super_admin_profiles" ADD COLUMN     "addressId" INTEGER;

-- AddForeignKey
ALTER TABLE "admin_profiles" ADD CONSTRAINT "admin_profiles_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "super_admin_profiles" ADD CONSTRAINT "super_admin_profiles_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_experiences" ADD CONSTRAINT "job_experiences_superAdminProfileId_fkey" FOREIGN KEY ("superAdminProfileId") REFERENCES "super_admin_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
