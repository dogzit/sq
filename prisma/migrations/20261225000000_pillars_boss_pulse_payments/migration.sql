-- CreateEnum
CREATE TYPE "QuestPillar" AS ENUM ('MOVE', 'CREATE', 'CONNECT', 'KIND', 'EXPLORE');

-- CreateEnum
CREATE TYPE "PaymentProduct" AS ENUM ('PLUS_30', 'PARTY_PASS_30');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "plusUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Lobby" ADD COLUMN     "passUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Quest" ADD COLUMN     "forUserId" TEXT,
ADD COLUMN     "minutes" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "pillar" "QuestPillar";

-- AlterTable
ALTER TABLE "QuestTemplate" ADD COLUMN     "pillar" "QuestPillar";

-- CreateTable
CREATE TABLE "PulseCheck" (
    "id" TEXT NOT NULL,
    "week" TEXT NOT NULL,
    "connected" INTEGER NOT NULL,
    "outsideDays" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PulseCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BossClaim" (
    "id" TEXT NOT NULL,
    "week" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lobbyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BossClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "product" "PaymentProduct" NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "invoiceId" TEXT,
    "userId" TEXT NOT NULL,
    "lobbyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PulseCheck_week_idx" ON "PulseCheck"("week");

-- CreateIndex
CREATE UNIQUE INDEX "PulseCheck_userId_week_key" ON "PulseCheck"("userId", "week");

-- CreateIndex
CREATE UNIQUE INDEX "BossClaim_userId_lobbyId_week_key" ON "BossClaim"("userId", "lobbyId", "week");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_invoiceId_key" ON "Payment"("invoiceId");

-- CreateIndex
CREATE INDEX "Payment_userId_createdAt_idx" ON "Payment"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Quest_forUserId_expiresAt_idx" ON "Quest"("forUserId", "expiresAt");

-- AddForeignKey
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_forUserId_fkey" FOREIGN KEY ("forUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PulseCheck" ADD CONSTRAINT "PulseCheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BossClaim" ADD CONSTRAINT "BossClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BossClaim" ADD CONSTRAINT "BossClaim_lobbyId_fkey" FOREIGN KEY ("lobbyId") REFERENCES "Lobby"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_lobbyId_fkey" FOREIGN KEY ("lobbyId") REFERENCES "Lobby"("id") ON DELETE SET NULL ON UPDATE CASCADE;

