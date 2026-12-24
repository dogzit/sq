# SideQuest

**Put the feed down, do something real with your friends, and beat the boss that wants you to keep scrolling.**

SideQuest is a mobile web app for high-school friends in Mongolia. Every morning a group gets short real-world quests written for that day's weather and weekday. You do one, take a photo, and your friends vote on whether it counts. Every approved quest damages the group's weekly boss, a phone-shaped monster that lives on endless scrolling. Beat it together before Sunday night.

The public pages `/` and `/impact` explain the project in Mongolian and English. `/impact` shows totals counted from the database.

## How it works

- **Quests** belong to one of five pillars: move, create, connect, kind, explore.
- **Friends verify, not algorithms.** A group quest needs votes from people you know.
- **The weekly boss** has 300 HP per member (600 at least). Damage is the base XP of approved group quests.
- **Personal quests** are written for your mood and free time. They pay no XP, and only you see the photo.
- **The feed ends.** It shows one week of friends and then stops.
- **Honest numbers.** Weekly survey averages are published only when at least five people answered.
- **Fair play.** XP and coins are never sold.
- **Safe for teenagers.** Players are 13 or older. Under 18 a parent agrees by email first and can take it back. Everybody can report and block.

## Stack

Next.js 16 (App Router), React 19, Tailwind 4, Framer Motion, Prisma 7 with Neon Postgres, Pusher, Web Push, Cloudinary, Leaflet. Claude Haiku 5.5 writes the quests, Gemini is the backup, and a hand-written pool fills any gap.

## Run it

```bash
npm install
cp .env.example .env          # fill in at least DATABASE_URL and JWT_SECRET
npx prisma migrate deploy
npm run seed                  # shop items and achievements
npm run dev
```

`.env.example` explains every variable and says which ones are optional.

When a feature starts to store something new, or sends data to another company, update `src/lib/legal-text.ts` and raise `LEGAL_VERSION`. Everybody is then asked again.

## Test it

```bash
npm test
```

The route tests need a throwaway Postgres on this machine and are skipped without it:

```bash
docker run -d --name sq-test-db -e POSTGRES_PASSWORD=test -p 127.0.0.1:55439:5432 postgres:17-alpine
export TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:55439/postgres
DATABASE_URL=$TEST_DATABASE_URL npx prisma migrate deploy
npm test
```

GitHub runs the linter, the type check, the tests and the build for every push (`.github/workflows/ci.yml`). The branch `main` is protected: push to another branch first, wait for the green check, then push the same commit to `main`. Vercel builds the live site from `main`.

## Database changes

Add a migration under `prisma/migrations` and run `npx prisma migrate deploy`. Do not use `prisma db push` on the live database: it leaves no history, and the next migration then fails.

## Where things are

| Path | What |
|---|---|
| `src/app/(app)` | the app behind sign-in |
| `src/app/api` | route handlers |
| `src/lib/ai-quest.ts`, `quest-pool.ts` | who writes the quests, and the safety filter |
| `src/lib/boss.ts`, `submissions.ts`, `economy.ts` | game rules: every reward goes through these |
| `src/lib/plus.ts`, `qpay.ts`, `plans.ts` | paid extras |
| `src/lib/impact.ts`, `impact-export.ts` | public totals and the weekly CSV for admins |
| `src/lib/legal.ts`, `legal-text.ts`, `consent.ts` | age rules, the terms and privacy texts, consent of a parent |
| `src/lib/reports.ts`, `blocks.ts` | reporting and blocking |
| `src/lib/rate-limit.ts`, `mail-budget.ts` | limits shared by all servers (in Postgres), and who may get an email |
| `PRODUCT.md`, `DESIGN.md` | why it exists and how it looks |
