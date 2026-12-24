-- AlterTable
ALTER TABLE "Quest" ADD COLUMN     "eventId" TEXT;

-- CreateIndex
CREATE INDEX "Quest_eventId_lobbyId_idx" ON "Quest"("eventId", "lobbyId");

