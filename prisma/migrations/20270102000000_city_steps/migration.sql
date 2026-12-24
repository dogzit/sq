-- CreateTable
CREATE TABLE "CityStep" (
    "at" INTEGER NOT NULL,
    "reachedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CityStep_pkey" PRIMARY KEY ("at")
);

