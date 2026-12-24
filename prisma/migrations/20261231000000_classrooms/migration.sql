-- CreateEnum
CREATE TYPE "LobbyKind" AS ENUM ('TEAM', 'CLASSROOM');

-- AlterTable
ALTER TABLE "Lobby" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "checkNote" TEXT,
ADD COLUMN     "kind" "LobbyKind" NOT NULL DEFAULT 'TEAM',
ADD COLUMN     "school" TEXT;

