-- AlterTable
ALTER TABLE "Produto" ADD COLUMN     "descricao" TEXT,
ADD COLUMN     "fotoUrl" TEXT,
ADD COLUMN     "noCatalogo" BOOLEAN NOT NULL DEFAULT true;
