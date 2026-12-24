-- A new season starts from zero. These tables keep what players had and did before.
CREATE TABLE "SeasonResult" (
    "id" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "xp" INTEGER NOT NULL,
    "coins" INTEGER NOT NULL,
    "level" INTEGER NOT NULL,
    "streak" INTEGER NOT NULL,
    "quests" INTEGER NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeasonResult_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PastQuest" (
    "id" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "pillar" "QuestPillar",
    "minutes" INTEGER NOT NULL,
    "teamName" TEXT,
    "caption" TEXT,
    "status" "VetoStatus" NOT NULL,
    "mediaType" "MediaType" NOT NULL,
    "mediaUrl" TEXT NOT NULL,
    "extraMediaUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "approveCount" INTEGER NOT NULL,
    "rejectCount" INTEGER NOT NULL,
    "xpAwarded" INTEGER NOT NULL,
    "doneAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PastQuest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SeasonResult_userId_season_key" ON "SeasonResult"("userId", "season");
CREATE INDEX "PastQuest_userId_doneAt_idx" ON "PastQuest"("userId", "doneAt");
CREATE INDEX "PastQuest_status_doneAt_idx" ON "PastQuest"("status", "doneAt");

ALTER TABLE "SeasonResult" ADD CONSTRAINT "SeasonResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PastQuest" ADD CONSTRAINT "PastQuest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "User" ADD COLUMN "equippedTitle" TEXT;
ALTER TABLE "Lobby" ADD COLUMN "bossBeatenWeek" TEXT;
ALTER TABLE "GameMatch" ADD COLUMN "lastMoveAt" TIMESTAMP(3);
ALTER TABLE "ShopItem" ADD COLUMN "durationHours" INTEGER NOT NULL DEFAULT 24;

-- Questions of SIDEQUEST itself have no author
ALTER TABLE "TriviaQuestion" ALTER COLUMN "creatorId" DROP NOT NULL;

-- A title is worn in every team now, not in one
UPDATE "User" u SET "equippedTitle" = m."customTitle"
FROM (SELECT DISTINCT ON ("userId") "userId", "customTitle" FROM "LobbyMember" WHERE "customTitle" IS NOT NULL ORDER BY "userId", "joinedAt" DESC) m
WHERE m."userId" = u."id";

-- Shop items get Mongolian names. The rest of each item comes from `npx prisma db seed`.
CREATE TEMPORARY TABLE "renamed" ("old" TEXT, "new" TEXT);
INSERT INTO "renamed" VALUES
  ('Night Owl', 'Шөнийн шувуу'),
  ('Social Butterfly', 'Бүгдийн найз'),
  ('Pixel Warrior', 'Пиксел баатар'),
  ('Meme Lord', 'Мемийн хаан'),
  ('Speed Demon', 'Салхи'),
  ('Shadow Walker', 'Сүүдэр'),
  ('Lone Wolf', 'Ганц чоно'),
  ('Puzzle Master', 'Оюуны аварга'),
  ('Trailblazer', 'Анхдагч'),
  ('Quest Master', 'Quest-ийн эзэн'),
  ('Iron Will', 'Төмөр зориг'),
  ('Neon God', 'Скролл ялагч'),
  ('Focus Mode', 'Сүүтэй цай'),
  ('Power Surge', 'Бууз'),
  ('Ascension', 'Хорхог'),
  ('Ивээх (Bless)', 'Тав!'),
  ('Double Blessing', 'Далавч'),
  ('Squad Boost', 'Пуужин'),
  ('Slow Down', 'Цасан бөмбөг'),
  ('Хараах (Curse)', 'Банана хальс'),
  ('Heavy Curse', 'Бор үүл'),
  ('Quest Reroll', 'Шоо'),
  ('Golden Reroll', 'Алтан шоо'),
  ('Neon Ring', 'Неон цагираг'),
  ('Fire Frame', 'Галан дөл'),
  ('Ice Crown', 'Мөсөн титэм'),
  ('Galaxy Border', 'Галактик'),
  ('Void Pulse', 'Хар нүх'),
  ('Phoenix Pulse', 'Галт шувуу'),
  ('Lightning Flicker', 'Аянга'),
  ('Dragon Frame', 'Алтан луу'),
  ('Diamond Sparkle', 'Очир алмаз'),
  ('Eclipse Spin', 'Нар хиртэлт'),
  ('Aurora Spin', 'Туйлын туяа'),
  ('Rainbow Pulse', 'Солонго'),
  ('Cosmic Rainbow', 'Нарны аймаг');
UPDATE "User" u SET "equippedTitle" = r."new" FROM "renamed" r WHERE u."equippedTitle" = r."old";
UPDATE "ShopItem" s SET "name" = r."new", "value" = CASE WHEN s."itemType" = 'TITLE' THEN r."new" ELSE s."value" END
FROM "renamed" r WHERE s."name" = r."old";
DROP TABLE "renamed";
