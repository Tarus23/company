/*
  Warnings:

  - Added the required column `customer_id` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `customer_name` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `emi_count` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `freq` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `int_due` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `int_paid` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `interest_waiver` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `loan_amount` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `loan_disburse_date` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `mode_payment` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `opening_principal` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `paid_date` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `penal_due` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `penal_paid` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `penal_waiver` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `principal_balance` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `principal_due` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `principal_outstanding` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `principal_paid` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `principal_waiver` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `roi_percent` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tenure` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `total_due` to the `emis` table without a default value. This is not possible if the table is not empty.
  - Added the required column `total_paid` to the `emis` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('created', 'attempted', 'paid', 'failed', 'expired');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('created', 'authorized', 'captured', 'refunded', 'failed');

-- AlterTable
ALTER TABLE "emis" ADD COLUMN     "branch" TEXT,
ADD COLUMN     "customer_id" VARCHAR(255) NOT NULL,
ADD COLUMN     "customer_name" TEXT NOT NULL,
ADD COLUMN     "emi_count" INTEGER NOT NULL,
ADD COLUMN     "freq" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "int_balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "int_due" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "int_paid" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "interest_waiver" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "loan_amount" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "loan_disburse_date" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "mode_payment" VARCHAR(255) NOT NULL,
ADD COLUMN     "opening_principal" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "paid_date" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "penal_balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "penal_due" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "penal_paid" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "penal_waiver" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "principal_balance" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "principal_due" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "principal_outstanding" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "principal_paid" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "principal_waiver" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "ref_no" VARCHAR(255),
ADD COLUMN     "roi_percent" INTEGER NOT NULL,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "tenure" INTEGER NOT NULL,
ADD COLUMN     "total_balance" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "total_due" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "total_paid" DOUBLE PRECISION NOT NULL,
ALTER COLUMN "client_id" DROP NOT NULL,
ALTER COLUMN "client_id" SET DATA TYPE VARCHAR(255);

-- CreateTable
CREATE TABLE "razorpay_orders" (
    "order_id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "razorpay_order_id" VARCHAR(255) NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "OrderStatus" NOT NULL DEFAULT 'created',
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lead_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "client_id" UUID,
    "receipt" VARCHAR(255),
    "notes" JSON,

    CONSTRAINT "razorpay_orders_pkey" PRIMARY KEY ("order_id")
);

-- CreateTable
CREATE TABLE "razorpay_payments" (
    "payment_id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "razorpay_payment_id" VARCHAR(255) NOT NULL,
    "razorpay_order_id" VARCHAR(255) NOT NULL,
    "razorpay_signature" VARCHAR(255),
    "amount" DOUBLE PRECISION NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'authorized',
    "payment_method" VARCHAR(50),
    "error_code" VARCHAR(100),
    "error_description" VARCHAR(255),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "razorpay_payments_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "bank_statement" (
    "bankstatement_id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "customer_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "url" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMP(6) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    "message" VARCHAR(255) NOT NULL,
    "gen_request_id" VARCHAR(50) NOT NULL,
    "transaction_id" VARCHAR(50),
    "data" JSON,
    "mobile" VARCHAR(20),
    "excel" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "client_id" UUID NOT NULL,

    CONSTRAINT "bank_statement_pkey" PRIMARY KEY ("bankstatement_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "razorpay_orders_razorpay_order_id_key" ON "razorpay_orders"("razorpay_order_id");

-- CreateIndex
CREATE INDEX "razorpay_orders_customer_id_idx" ON "razorpay_orders"("customer_id");

-- CreateIndex
CREATE INDEX "razorpay_orders_lead_id_idx" ON "razorpay_orders"("lead_id");

-- CreateIndex
CREATE INDEX "razorpay_orders_razorpay_order_id_idx" ON "razorpay_orders"("razorpay_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "razorpay_payments_razorpay_payment_id_key" ON "razorpay_payments"("razorpay_payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "razorpay_payments_razorpay_order_id_key" ON "razorpay_payments"("razorpay_order_id");

-- CreateIndex
CREATE INDEX "razorpay_payments_razorpay_order_id_idx" ON "razorpay_payments"("razorpay_order_id");

-- CreateIndex
CREATE INDEX "razorpay_payments_razorpay_payment_id_idx" ON "razorpay_payments"("razorpay_payment_id");

-- AddForeignKey
ALTER TABLE "razorpay_orders" ADD CONSTRAINT "razorpay_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("customer_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "razorpay_orders" ADD CONSTRAINT "razorpay_orders_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("lead_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "razorpay_payments" ADD CONSTRAINT "razorpay_payments_razorpay_order_id_fkey" FOREIGN KEY ("razorpay_order_id") REFERENCES "razorpay_orders"("razorpay_order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_statement" ADD CONSTRAINT "bank_statement_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("customer_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "bank_statement" ADD CONSTRAINT "bank_statement_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("lead_id") ON DELETE NO ACTION ON UPDATE NO ACTION;
