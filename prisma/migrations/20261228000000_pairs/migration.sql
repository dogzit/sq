-- AlterTable
ALTER TABLE "PastQuest" ADD COLUMN     "pairId" TEXT;

-- AlterTable
ALTER TABLE "Quest" ADD COLUMN     "ideaId" TEXT,
ADD COLUMN     "pairId" TEXT;

-- CreateTable
CREATE TABLE "Pair" (
    "id" TEXT NOT NULL,
    "askerId" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "metOn" DATE,
    "petKind" TEXT NOT NULL DEFAULT 'fox',
    "petName" TEXT,
    "askerShows" BOOLEAN NOT NULL DEFAULT false,
    "partnerShows" BOOLEAN NOT NULL DEFAULT false,
    "askerSpot" TEXT,
    "askerSpotAt" TIMESTAMP(3),
    "partnerSpot" TEXT,
    "partnerSpotAt" TIMESTAMP(3),

    CONSTRAINT "Pair_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PairDay" (
    "pairId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "question" TEXT NOT NULL,
    "askerAnswer" TEXT,
    "partnerAnswer" TEXT,
    "askerNote" TEXT,
    "partnerNote" TEXT,
    "askerSticker" TEXT,
    "partnerSticker" TEXT,
    "askerFed" BOOLEAN NOT NULL DEFAULT false,
    "partnerFed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PairDay_pkey" PRIMARY KEY ("pairId","day")
);

-- CreateTable
CREATE TABLE "PairSwipe" (
    "pairId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ideaId" TEXT NOT NULL,
    "liked" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PairSwipe_pkey" PRIMARY KEY ("pairId","userId","ideaId")
);

-- CreateIndex
CREATE INDEX "Pair_askerId_endedAt_idx" ON "Pair"("askerId", "endedAt");

-- CreateIndex
CREATE INDEX "Pair_partnerId_endedAt_idx" ON "Pair"("partnerId", "endedAt");

-- CreateIndex
CREATE INDEX "Quest_pairId_createdAt_idx" ON "Quest"("pairId", "createdAt");

-- AddForeignKey
ALTER TABLE "Pair" ADD CONSTRAINT "Pair_askerId_fkey" FOREIGN KEY ("askerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pair" ADD CONSTRAINT "Pair_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairDay" ADD CONSTRAINT "PairDay_pairId_fkey" FOREIGN KEY ("pairId") REFERENCES "Pair"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairSwipe" ADD CONSTRAINT "PairSwipe_pairId_fkey" FOREIGN KEY ("pairId") REFERENCES "Pair"("id") ON DELETE CASCADE ON UPDATE CASCADE;

