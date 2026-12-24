-- AlterTable
ALTER TABLE "User" ADD COLUMN     "googleId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

-- New accounts have stored their address in small letters for a while. The older ones follow,
-- so that somebody who comes back through Google finds the account and does not get a second one.
UPDATE "User" SET "email" = lower("email")
WHERE "email" <> lower("email")
  AND NOT EXISTS (SELECT 1 FROM "User" AS "other" WHERE "other"."email" = lower("User"."email"));
