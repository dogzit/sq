-- AlterTable
ALTER TABLE "PendingSignup" ADD COLUMN     "joinCode" TEXT;

-- AlterTable
ALTER TABLE "QuestSubmission" ADD COLUMN     "retried" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "joinCode" TEXT,
ADD COLUMN     "reminders" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "LobbyRemoval" (
    "lobbyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LobbyRemoval_pkey" PRIMARY KEY ("lobbyId","userId")
);

-- CreateIndex
CREATE INDEX "LobbyRemoval_userId_idx" ON "LobbyRemoval"("userId");

-- AddForeignKey
ALTER TABLE "LobbyRemoval" ADD CONSTRAINT "LobbyRemoval_lobbyId_fkey" FOREIGN KEY ("lobbyId") REFERENCES "Lobby"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LobbyRemoval" ADD CONSTRAINT "LobbyRemoval_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

