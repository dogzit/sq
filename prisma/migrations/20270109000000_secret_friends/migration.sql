-- CreateTable
CREATE TABLE "SecretGame" (
    "id" TEXT NOT NULL,
    "lobbyId" TEXT NOT NULL,
    "hostId" TEXT,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "drawnAt" TIMESTAMP(3),
    "shownAt" TIMESTAMP(3),

    CONSTRAINT "SecretGame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecretPlayer" (
    "gameId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "friendId" TEXT,
    "deeds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "parcels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "parcelOn" DATE,
    "guessId" TEXT,
    "thanked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SecretPlayer_pkey" PRIMARY KEY ("gameId","userId")
);

-- CreateIndex
CREATE INDEX "SecretGame_lobbyId_day_idx" ON "SecretGame"("lobbyId", "day");

-- CreateIndex
CREATE INDEX "SecretGame_day_idx" ON "SecretGame"("day");

-- CreateIndex
CREATE INDEX "SecretPlayer_userId_idx" ON "SecretPlayer"("userId");

-- AddForeignKey
ALTER TABLE "SecretGame" ADD CONSTRAINT "SecretGame_lobbyId_fkey" FOREIGN KEY ("lobbyId") REFERENCES "Lobby"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecretGame" ADD CONSTRAINT "SecretGame_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecretPlayer" ADD CONSTRAINT "SecretPlayer_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "SecretGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecretPlayer" ADD CONSTRAINT "SecretPlayer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecretPlayer" ADD CONSTRAINT "SecretPlayer_friendId_fkey" FOREIGN KEY ("friendId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecretPlayer" ADD CONSTRAINT "SecretPlayer_guessId_fkey" FOREIGN KEY ("guessId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

