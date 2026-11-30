-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDENTE', 'ACEITO', 'CONCLUIDO', 'CANCELADO');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "location_at" TIMESTAMP(3),
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "online" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "historico" ADD COLUMN     "company_id" UUID,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "status" "OrderStatus" NOT NULL DEFAULT 'PENDENTE';

-- CreateIndex
CREATE INDEX "historico_company_id_idx" ON "historico"("company_id");

-- CreateIndex
CREATE INDEX "historico_status_idx" ON "historico"("status");

-- AddForeignKey
ALTER TABLE "historico" ADD CONSTRAINT "historico_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
