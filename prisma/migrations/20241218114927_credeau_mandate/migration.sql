/*
  Warnings:

  - The primary key for the `banks` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `bank_id` column on the `banks` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `status` on the `banks` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterTable
ALTER TABLE "approval" ADD COLUMN     "emi_start_date" VARCHAR(255),
ADD COLUMN     "emi_tenure" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "banks" DROP CONSTRAINT "banks_pkey",
DROP COLUMN "bank_id",
ADD COLUMN     "bank_id" UUID NOT NULL DEFAULT uuid_generate_v4(),
DROP COLUMN "status",
ADD COLUMN     "status" BOOLEAN NOT NULL,
ADD CONSTRAINT "banks_pkey" PRIMARY KEY ("bank_id");

-- CreateTable
CREATE TABLE "auto_decision" (
    "decision_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "customer_id" TEXT NOT NULL,
    "inquiry_id" TEXT,
    "reference_id" TEXT,
    "cbs_stpl_v1" TEXT,
    "cbs_monthly_affordability_v1" TEXT,
    "cbs_risk_grade_v1" TEXT,
    "is_risky_customer" BOOLEAN NOT NULL DEFAULT false,
    "score" INTEGER NOT NULL DEFAULT 0,
    "income_calculated" INTEGER NOT NULL DEFAULT 0,
    "data" JSON,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "client_id" UUID NOT NULL,

    CONSTRAINT "auto_decision_pkey" PRIMARY KEY ("decision_id")
);

-- CreateTable
CREATE TABLE "mandate" (
    "mandate_id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "customer_id" UUID NOT NULL,
    "mandate_customer_id" TEXT,
    "min_amount" DECIMAL(10,2) NOT NULL,
    "max_amount" DECIMAL(10,2) NOT NULL,
    "status" VARCHAR(50),
    "order_id" VARCHAR(50),
    "invoice_number" VARCHAR(50),
    "short_url" TEXT,
    "issued_at" TIMESTAMP(3),
    "expire_by" TIMESTAMP(3),
    "valid_until" TIMESTAMP(3) NOT NULL,
    "remarks" VARCHAR(255),
    "token_id" VARCHAR(255),
    "token_status" VARCHAR(50),
    "token_error" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mandate_pkey" PRIMARY KEY ("mandate_id")
);

-- CreateTable
CREATE TABLE "scheduled_job_log" (
    "schedular_id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "user_id" UUID NOT NULL,
    "product" VARCHAR(255),
    "dpd_range" VARCHAR(255),
    "schedule_time" VARCHAR(255),
    "content" VARCHAR(255),
    "frequency" VARCHAR(255),
    "action" VARCHAR(255),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scheduled_job_log_pkey" PRIMARY KEY ("schedular_id")
);

-- CreateIndex
CREATE INDEX "mandate_customer_id_idx" ON "mandate"("customer_id");

-- AddForeignKey
ALTER TABLE "auto_decision" ADD CONSTRAINT "auto_decision_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("lead_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "mandate" ADD CONSTRAINT "mandate_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("customer_id") ON DELETE RESTRICT ON UPDATE CASCADE;
