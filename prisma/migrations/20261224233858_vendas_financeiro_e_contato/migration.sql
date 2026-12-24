-- AlterTable
ALTER TABLE "ItemVenda" ADD COLUMN     "custoUnitario" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Negocio" ADD COLUMN     "contatoCatalogo" TEXT;

-- AlterTable
ALTER TABLE "Venda" ADD COLUMN     "formaPagamento" TEXT;
