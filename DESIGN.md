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

## Motion

The one big moment is **the hit**: when friends approve a quest, the player's strike flies into the boss, the boss recoils, and the health bar drains. It plays once per approval.

Supporting motion explains state only: button press, deck swipe, tab indicator, number count-up. Ease `cubic-bezier(0.16, 1, 0.3, 1)`, 150 to 300ms. Loops (boss float, snow) stop when off screen, and every effect has a calmer version under `prefers-reduced-motion`.
