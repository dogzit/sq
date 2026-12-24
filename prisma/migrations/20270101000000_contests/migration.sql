-- CreateTable
CREATE TABLE "Contest" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "first" TEXT NOT NULL,
    "last" TEXT NOT NULL,
    "result" JSONB,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ContestToLobby" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ContestToLobby_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ContestToLobby_B_index" ON "_ContestToLobby"("B");

-- AddForeignKey
ALTER TABLE "_ContestToLobby" ADD CONSTRAINT "_ContestToLobby_A_fkey" FOREIGN KEY ("A") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ContestToLobby" ADD CONSTRAINT "_ContestToLobby_B_fkey" FOREIGN KEY ("B") REFERENCES "Lobby"("id") ON DELETE CASCADE ON UPDATE CASCADE;

