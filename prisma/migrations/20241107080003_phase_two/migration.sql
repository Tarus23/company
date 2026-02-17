-- AlterEnum
ALTER TYPE "employee_types" ADD VALUE 'Student';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "marital_status" ADD VALUE 'Separated';
ALTER TYPE "marital_status" ADD VALUE 'Divorced';

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "Company_name" VARCHAR(255),
ADD COLUMN     "Office_Address" VARCHAR(255),
ADD COLUMN     "aadhar_link_mobile" VARCHAR(20),
ADD COLUMN     "alternate_mobile" VARCHAR(20),
ADD COLUMN     "clid" VARCHAR(255),
ADD COLUMN     "designation" VARCHAR(255),
ADD COLUMN     "education_qualification" VARCHAR(255),
ADD COLUMN     "income_Received_In" VARCHAR(255),
ADD COLUMN     "is_running_loan" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "kyc_terms_And_Conditions" JSON,
ADD COLUMN     "lead_source" VARCHAR(255),
ADD COLUMN     "medium" VARCHAR(255),
ADD COLUMN     "ppc_Campaign" VARCHAR(255),
ADD COLUMN     "ppc_Source" VARCHAR(255),
ADD COLUMN     "residence_type" VARCHAR(255),
ADD COLUMN     "steps" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "terms_And_Conditions" VARCHAR(255),
ADD COLUMN     "third_party" VARCHAR(255),
ADD COLUMN     "work_experience" VARCHAR(255);

-- CreateTable
CREATE TABLE "credit_inquiry" (
    "inquiry_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "report_id" TEXT,
    "inquiry_unique_ref_no" TEXT,
    "aadhar_number" VARCHAR(100),
    "pan_number" VARCHAR(20),
    "inquiry_date" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    "credit_score" INTEGER,
    "data" JSON,
    "url" VARCHAR(255),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "client_id" UUID NOT NULL,

    CONSTRAINT "credit_inquiry_pkey" PRIMARY KEY ("inquiry_id")
);

-- AddForeignKey
ALTER TABLE "credit_inquiry" ADD CONSTRAINT "credit_inquiry_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "credit_inquiry" ADD CONSTRAINT "credit_inquiry_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("customer_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "credit_inquiry" ADD CONSTRAINT "credit_inquiry_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("lead_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
