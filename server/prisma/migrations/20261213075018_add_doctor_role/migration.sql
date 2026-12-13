-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PATIENT', 'DOCTOR');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "doctorId" INTEGER,
ADD COLUMN     "role" "Role" NOT NULL DEFAULT 'PATIENT';

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
