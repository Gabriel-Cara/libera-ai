-- AlterTable
ALTER TABLE "credit_requests" ADD COLUMN     "assignee_id" UUID;

-- CreateTable
CREATE TABLE "proposals" (
    "request_id" UUID NOT NULL,
    "amount_cents" BIGINT NOT NULL,
    "monthly_rate_bps" INTEGER NOT NULL,
    "months" INTEGER NOT NULL,
    "installment_cents" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proposals_pkey" PRIMARY KEY ("request_id")
);

-- AddForeignKey
ALTER TABLE "credit_requests" ADD CONSTRAINT "credit_requests_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "credit_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
