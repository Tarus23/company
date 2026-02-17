-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "roles" ADD VALUE 'Marketing';
ALTER TYPE "roles" ADD VALUE 'Customer Executive';
ALTER TYPE "roles" ADD VALUE 'Disbursal Officer';

-- AlterTable
ALTER TABLE "collection" ADD COLUMN     "interest_paid" DOUBLE PRECISION DEFAULT 0.00,
ADD COLUMN     "penal_paid" DOUBLE PRECISION DEFAULT 0.00,
ADD COLUMN     "post_principal" DOUBLE PRECISION DEFAULT 0.00,
ADD COLUMN     "prev_principal" DOUBLE PRECISION DEFAULT 0.00,
ADD COLUMN     "principal_paid" DOUBLE PRECISION DEFAULT 0.00;

-- AlterTable
ALTER TABLE "customer_otp" ADD COLUMN     "utm_source" VARCHAR(255);
