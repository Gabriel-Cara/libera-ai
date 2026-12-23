-- CreateEnum
CREATE TYPE "Modality" AS ENUM ('PESSOAL', 'CONSIGNADO', 'VEICULO');

-- CreateEnum
CREATE TYPE "Status" AS ENUM ('SOLICITADA', 'EM_ANALISE', 'PENDENTE_DOCUMENTACAO', 'APROVADA', 'REPROVADA', 'CONTRATADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "Risk" AS ENUM ('BAIXO', 'MEDIO', 'ALTO');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('IDENTIDADE', 'COMPROVANTE_RENDA');

-- CreateTable
CREATE TABLE "credit_requests" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "modality" "Modality" NOT NULL,
    "amount_cents" BIGINT NOT NULL,
    "months" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "income_cents" BIGINT NOT NULL,
    "monthly_rate_bps" INTEGER NOT NULL,
    "installment_cents" BIGINT NOT NULL,
    "income_alert" BOOLEAN NOT NULL,
    "risk" "Risk",
    "status" "Status" NOT NULL DEFAULT 'SOLICITADA',
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "type" "DocumentType" NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "status_history" (
    "id" SERIAL NOT NULL,
    "request_id" UUID NOT NULL,
    "from_status" "Status",
    "to_status" "Status" NOT NULL,
    "actor_id" UUID NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "credit_requests_client_id_idx" ON "credit_requests"("client_id");

-- CreateIndex
CREATE INDEX "documents_request_id_idx" ON "documents"("request_id");

-- CreateIndex
CREATE INDEX "comments_request_id_idx" ON "comments"("request_id");

-- CreateIndex
CREATE INDEX "status_history_request_id_idx" ON "status_history"("request_id");

-- AddForeignKey
ALTER TABLE "credit_requests" ADD CONSTRAINT "credit_requests_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "credit_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "credit_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "credit_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- O histórico de status só aceita inclusões.
CREATE FUNCTION status_history_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'status_history é imutável';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER status_history_no_change
  BEFORE UPDATE OR DELETE ON status_history
  FOR EACH ROW EXECUTE FUNCTION status_history_immutable();

CREATE TRIGGER status_history_no_truncate
  BEFORE TRUNCATE ON status_history
  FOR EACH STATEMENT EXECUTE FUNCTION status_history_immutable();
