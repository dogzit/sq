-- AlterTable
ALTER TABLE "User" ADD COLUMN     "salyutId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_salyutId_key" ON "User"("salyutId");
