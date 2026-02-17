-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "lead_status" ADD VALUE 'Sanction Rejected By Customer';
ALTER TYPE "lead_status" ADD VALUE 'Auto Disbursal';
ALTER TYPE "lead_status" ADD VALUE 'Auto Withdrawal';

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "process" VARCHAR(255) DEFAULT 'MANUAL',
ADD COLUMN     "salary_date" VARCHAR(255);
