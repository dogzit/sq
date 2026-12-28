# SideQuest design

## World

Night over Ulaanbaatar. The city is the game board, the hills stand behind it, and a phone-shaped monster floats above the roofs feeding on scrolling. The players are the lights on the ground. Everything the player can act on glows volt; everything that belongs to the boss glows hot pink.

Use scene: a phone in one hand, often outside or in bed in the evening. Dark is the default theme. A light theme exists for bright sun.

## Colour

| Token | Dark | Role |
|---|---|---|
| `--background` | `#0B0A12` | ink, violet-tinted |
| `--card` | `#161422` | surfaces |
| `--volt` | `#C8FF3D` | action, progress, the player. Text on it is `--ink` |
| `--neon-pink` | `#FF3D8B` | the boss, danger, votes waiting |
| `--neon-blue` | `#3DD9FF` | CONNECT, information |
| `--neon-gold` | `#FFC83D` | coins, KIND, legendary |
| `--neon-violet` | `#9B7BFF` | EXPLORE, epic |
| `--neon-green` | `#3DFFA2` | success |

`text-volt` resolves to a darker green in the light theme, so it stays readable; `bg-volt` stays the same in both.

Pillars: MOVE volt, CREATE pink, CONNECT blue, KIND gold, EXPLORE violet.

## Type

- **Tektur** for display: titles, numbers that matter, boss names. Square, arcade-like shapes. Weights 700 to 900.
- **Onest** for everything else.
- **JetBrains Mono** for codes and timers only.

All three carry the full Mongolian alphabet (Ө, Ү need the `cyrillic-ext` subset). A font without them must not be used. Unbounded, Russo One and Dela Gothic One were tested and lack them.

## Components

- **Arcade button** (`.btn-game`): volt cap on a darker edge. It physically presses down 3px.
- **Card** (`.game-card`): one flat surface with a hairline border. No nested cards.
- **Quest card**: tinted by its pillar with a full border, never a side stripe.
- **Icons**: lucide, 2px stroke. Emoji appear only as content (quest titles, shop items, achievements), not as interface icons.
- **Boss** (`components/boss/Boss.tsx`): authored SVG, four weekly variants.
- **Day and night** (`ThemeToggle`): a switch that works with one press, never a menu. It shows a piece of the city's sky: the moon slides over the sun, the stars come out and the ger puts its light on. The light of the day runs out of the switch along the ground, under the cards and buttons, or goes back into it (550 to 650ms). A thing turns while the light passes under it, words on the ground turn exactly at its edge (`lib/turn-page.ts`). A bar that content slides under needs `data-floor`. Where the browser cannot do that, or the person wants less motion, the page changes at once.
- **Back arrow** (`BackButton`): goes to the page from which the person came, and home where nothing lies behind, for example after a link from a chat.
- **The clock of an iPhone**: an installed app also fills the strip behind the clock. `body::before` lays a dark strip there, bars stick right below it (`top-[env(safe-area-inset-top)]`), and a page that fills the screen uses `min-h-app` instead of `min-h-dvh`. A browser on a computer shows none of this, so the insets have to be emulated.

## Wide screens

Below 1024 px the app is a phone app: one column and the bar at the bottom. From 1024 px (`lg`) it is a page of a computer and never a phone column in the middle of the screen.

- **Frame** (`AppFrame`): the menu at the left with every place (`lib/places.ts`, the same list as the phone's «+»), and from 1280 px (`xl`) a common right column with today's quests, the event, the ranking and the city (`SideColumn`). The content is at most 82rem wide.
- **Pages with columns of their own** (home, team, quest, profile, shop, map, match) are listed in `OWN_COLUMNS` and get no common right column.
- **Scenes** that fill the top of a phone become a rounded panel (`lg:mx-8 lg:rounded-[2rem]`).
- **Width of the column, not of the screen**: parts that stand in both narrow and wide columns use container queries (`@container`, `@2xl:`).
- **CSS first.** `useWide()` is only for what may exist once (the chat, the map) or asks the server.
- A list that runs sideways or under a finger on the phone lies open on a wide screen: tabs become sections, the deck of quests becomes a hand of cards, the feed gets two columns.
- What comes from below on a phone (`Sheet`) is a window in the middle of a wide screen. Steps that follow each other on a phone stand side by side in one window, with a picture of the result (`ProfileCompleteModal`).

## Holidays

On twelve holidays and on the birthday of a player the whole app dresses up by itself. `lib/holidays.ts` knows the days and the words. A dress has five parts, and a new holiday needs all of them:

1. **A tint** (`--day` and `--night` in `globals.css`). Only the ground, the cards and the borders take a little of the colour of the day. Volt stays the colour of action, and words keep a contrast of 4.5.
2. **What is in the air** (`FALLS` in `lib/holiday-shapes.ts`). Small drawings without outlines. Most of them pass behind the cards, some before them, and none of them ever takes a press away from the page.
3. **The string** under the top bar and over the city (`HANGS`).
4. **A friend** (`components/holiday/Friend.tsx`): one face with ink outlines that says short, funny things. It stands on its card, in the city and on greetings, and it visits a page that has been quiet for some seconds. It leaves when the page moves or when a button would be under it.
5. **Words**: a wish, what the friend says, something to do with people away from the screen, and three sentences for a greeting.

New Year is the only one with snow. It stays on the upper edges of cards and buttons, the longer the page lies still the more of it, and scrolling shakes it off (`lib/holiday-sky.ts`). Its friend is a snowman that the player builds with four presses.

- The map, the camera and the games stay clean (`NO_SKY`).
- With `prefers-reduced-motion` nothing falls, and the snow lies there already.
- The person can switch all of it off or try any day on at `/holidays`. What they choose stays on their device.
- Soldiers' Day has a medal and paper planes, never weapons.
- The moon moves Tsagaan Sar. Its days stand in `SEASONS` and `MOON_DAYS`, and somebody has to look at them every January.

## Secret friend

The box (`components/secret/GiftBox.tsx`) is the only thing that tells a secret. It is shut at every visit, with two eyes in it, and only a press opens it. No other part of the page, no message and no card on the home page names the friend, because somebody may look over the shoulder. On its evening the box is opened once more, this time for the person who cared, and that moment is the only one with confetti.

Players never type anything here. What they can do and send stands in `lib/secret-content.ts`: small and free, never about looks, and never a reason for two people to meet alone.

## Help page

«Мэргэн», a marmot, lives at the top of `/help`. In the story of Эрхий мэргэн an archer missed one arrow and became a marmot, and «ичих» means both to be shy and to sleep through the winter: so it is him who asks nobody to be shy. A press, and he comes out of another burrow with the next thing to say (`lib/help-talk.ts`). His box has room for two lines. Some of them belong to an hour, a season or a holiday. He never says that a real marmot may be touched: they can carry the plague.

- **Stickers** (`components/help/Sticker.tsx`): one drawing for every chapter, cut out with a white edge.
- **Toys** (`components/help/Toys.tsx`): one for every chapter. A small stage, some words and at most three buttons show what the chapter tells: vote on a photo of the marmot, lift the fog, throw quests at the boss. Nothing is won, stored or sent. Their quests, rewards and days are copies, and `guide.test.ts` compares them with the rules.
- **Шагай** (`components/help/Shagai.tsx`): four ankle bones pick a question for somebody who does not know what to ask.
- **Search** understands Latin letters and whole sentences (`lib/guide-search.ts`). Where nothing is found the marmot digs up something else, and there is a button to write to a person.

## Teams for the admin

`/admin/lobbies` says in one word how each team is doing (`lib/team-health.ts`), and the numbers that decide the word stand next to it: how many members, how many of them did something in seven days, quests now and before. Every word has an icon and a colour of its own (`components/admin/teams.tsx`). The fills were checked for colour blindness in the order of `HEALTHS`, so a new word needs a new check. Of a chat an admin sees the number of messages and never a word, because the privacy page promises that.

## Nothing here yet

An empty page is never one grey sentence. `EmptyState` says what will stand here and gives the first step, and under it comes something to do now: open quests (`QuestsNext`), people (`PeopleToMeet`) or how it works (`EarnList`). An example is marked as one («Жишээ»). Numbers are never invented.

A photo or a card that loads later has its room kept free, so nothing jumps under the finger.

## Motion

The one big moment is **the hit**: when friends approve a quest, the player's strike flies into the boss, the boss recoils, and the health bar drains. It plays once per approval.

Supporting motion explains state only: button press, deck swipe, tab indicator, number count-up. Ease `cubic-bezier(0.16, 1, 0.3, 1)`, 150 to 300ms. Loops (boss float, snow) stop when off screen, and every effect has a calmer version under `prefers-reduced-motion`.
