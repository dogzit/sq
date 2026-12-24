-- CreateTable
CREATE TABLE "Certificate" (
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "quests" INTEGER NOT NULL,
    "minutes" INTEGER NOT NULL,
    "days" INTEGER NOT NULL,
    "approvals" INTEGER NOT NULL,
    "pillars" JSONB NOT NULL,
    "rough" BOOLEAN NOT NULL,
    "firstAt" TIMESTAMP(3) NOT NULL,
    "lastAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Certificate_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "Certificate_userId_season_idx" ON "Certificate"("userId", "season");

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

