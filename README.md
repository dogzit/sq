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
- **Events.** Now and then a week has its own boss, five quests, a frame and a title that never come back.
- **A city with 1,000 dark windows.** Every approved quest of the pillar *kind* lights one, and all players share the city.
- **Classes.** A teacher opens a class, an admin checks it, and classes can beat one boss together in a contest. A class has no chat and no map, and a contest shows only names of classes and schools.
- **Family.** A parent and a child can share a team. It shows nothing of the child's other teams.
- **Couples.** Two friends close in age share date ideas, a pet and one question a day. An adult and a minor cannot become a couple.
- **Holidays.** On twelve holidays and on a birthday the whole app dresses up: snow and a snowman to build at New Year, a string of flags at Naadam, greetings to send. It works from the calendar, without a network.
- **Secret friend.** A team draws names, and everybody does small kind things for one other person until the evening on which it all comes out. Nobody types anything, nothing costs money, and an adult and a minor never get each other unless they are close in age or one family.
- **Something to keep.** From five approved quests of a season on, a player can make a certificate that anybody can check with its QR code.
- **Fair play.** XP and coins are never sold.
- **Safe for teenagers.** Players are 13 or older. An adult and a minor who do not know each other cannot find each other. Everybody can report and block. The consent of a parent by email is built but switched off (`PARENT_CONSENT` in `src/lib/legal.ts`).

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

GitHub runs the linter, the type check, the tests and the build for every push (`.github/workflows/ci.yml`). The branch `main` is protected: push to another branch first, wait for the green check, then push the same commit to `main`. Vercel builds zugazuni.vercel.app from `main`.

## Cloudflare

https://quest.salyut.space is the same app as the Worker `sidequest`, on the same database. `npm run cf:deploy` builds and publishes it; a push to `main` does not. Its settings are in `wrangler.jsonc`, its secrets are set with `npx wrangler secret put`. The build reads the same variables as `next build`, so set the `NEXT_PUBLIC_` ones first.

- The daily jobs run only there (`triggers` in `wrangler.jsonc`). Do not add `crons` to `vercel.json` as well: every reminder would go out twice.
- Mail goes through Cloudflare Email Service from `hello@quest.salyut.space`. Vercel still sends through Gmail.
- Every request has its own Prisma client there, see `src/lib/db.ts`.

## Database changes

Add a migration under `prisma/migrations` and run `npx prisma migrate deploy`. Do not use `prisma db push` on the live database: it leaves no history, and the next migration then fails.

## Where things are

| Path | What |
|---|---|
| `src/app/(app)` | the app behind sign-in |
| `src/app/api` | route handlers |
| `src/lib/ai-quest.ts`, `quest-pool.ts` | who writes the quests, and the safety filter |
| `src/lib/boss.ts`, `submissions.ts`, `economy.ts` | game rules: every reward goes through these |
| `src/lib/events.ts`, `event-quests.ts` | the weeks with their own boss, quests and prizes |
| `src/lib/quest-context.ts`, `towns.ts`, `weather.ts` | what day it is where somebody lives |
| `src/lib/school-days.ts` | school breaks for the reminders: add the next school year every August |
| `src/lib/classroom.ts`, `contest.ts` and their `-rules.ts` | classes and their contest |
| `src/lib/family.ts`, `pair.ts`, `pair-content.ts` | the family team, and couples |
| `src/lib/secret.ts`, `secret-content.ts` | the secret friend: who gets whom, and everything a player can do or send |
| `src/lib/holidays.ts`, `holiday-*.ts`, `snowman.ts` | days, words and drawings of the holidays. The moon moves Tsagaan Sar: check its days every January |
| `src/lib/city.ts`, `invites.ts`, `certificate.ts` and their `-rules.ts` | the city, the bracelet for bringing a friend, the certificate |
| `src/lib/story.ts`, `canvas.ts` | pictures to share. `SITE` in `canvas.ts` is the address printed on them |
| `src/lib/google.ts`, `signup.ts` | sign-in with Google, hidden until its keys are set, and how an account is made |
| `src/lib/reminders.ts`, `src/app/api/cron`, `cloudflare/worker.mjs` | the daily jobs |
| `src/lib/salyut.ts`, `src/app/salyut` | people who come over from Salyut |
| `src/lib/plus.ts`, `qpay.ts`, `plans.ts` | paid extras |
| `src/lib/impact.ts`, `impact-export.ts` | public totals and the weekly CSV for admins |
| `src/lib/legal.ts`, `legal-text.ts`, `consent.ts` | age rules, the terms and privacy texts, consent of a parent |
| `src/lib/reports.ts`, `blocks.ts` | reporting and blocking |
| `src/lib/rate-limit.ts`, `mail-budget.ts` | limits shared by all servers (in Postgres), and who may get an email |
| `PRODUCT.md`, `DESIGN.md` | why it exists and how it looks |
