# The Ball Game

A browser football game. A black 3D football, lit along its seams in cyan, sits in front of a near-black wall of hexagon tiles playing the Game of Life. Words sit straight on the wall, and thin lines of light join them to the ball. It should feel quiet and comfortable, like a PlayStation 2 menu, but alive when you touch it.

![The main menu](images/tbg-home.jpg)

**Taken from:** [kapa11/The-Ball-Game](https://github.com/kapa11/The-Ball-Game), branch `ui` at `224f4af`, 24 December 2026. **State:** every page is finished except the match screen ([below](#the-match-screen)).

## Rules

1. **One ball, always the brightest thing.** Words come next, then the wall.
2. **The ball answers what you do.** It turns to the chosen menu item, closes as you type, and lifts a panel for each player or goal. If a page can't use it that way, let it sit still.
3. **Words never touch the ball.** Each page leaves an empty square for it.
4. **Words sit straight on the wall.** No cards, no panels behind text, no icons. The wall dims itself behind words.
5. **Lines join things to the ball.** A field or menu item has a thin line to the circle around it, and the line lights up when it is in use.
6. **A colour means one thing** (see below).
7. **Nothing marks the active item except brightness.** No underline, no dot.
8. **Everything fits in the window**, at modest sizes, and browser zoom works.

## Colours

| Name | Value | Used for |
|---|---|---|
| `--accent` | `#78DCEE` | Cyan: the ball's seams, lit lines, the timeline |
| `--pick` | `#5DFF7A` | What the player picked or switched on, in bold |
| `--win` | `#5DFF7A` | A win |
| `--loss` | `#F0CC34` | A loss |
| `--wrong` | `#FF7088` | Something went wrong, and nothing else |
| `--orange` | `#FFAB73` | Orange team, words. Lines `#8A5130`, lit `#FF8F45`, glow `#FF6D1F` |
| `--blue` | `#93C4FF` | Blue team, words. Lines `#3D6187`, lit `#74B2FF`, glow `#4A94F5` |
| `--text` | `#F2FBFF` | Main words |
| `--soft` | `#D5E2E8` | Labels and notes |
| `--dim` | `#AFC0C9` | Menu items that aren't chosen |
| `--off` | `#8B9CA6` | Options not picked, buttons that can't be pressed yet |
| `--rule` | `#526873` | Field lines where there is no ball line |
| Page | `#06080A` | Behind everything, and the page without WebGL |

The ball can also be orange `#F0781E`, green `#52E05A` or yellow `#F0CC34` through one setting, but never several at once. The wall's lights blend between orange, yellow, pale blue, cyan and green, all very dark. They are set in `C.neon` in `source/BallScene.ts`.

In the game's own code the orange team is still called `RED`.

## Type and sizes

Font: **Chakra Petch**, weight 500. Titles are 400, picked options 700. Sentence case. Sizes are in rem, so they follow the browser's text size.

| Use | Size |
|---|---|
| Score on the results page | 6 to 10 rem, by window height |
| Game title | 3 rem |
| Page title | 2.4 rem |
| Menu item | 2 rem |
| Main button | 1.5 rem |
| Field text, team name | 1.3 rem |
| Options, list rows | 1.2 to 1.25 rem |
| Notes | 1.15 rem |
| Body, quiet buttons | 1.1 rem |
| Field label | 1.05 rem |

## Building blocks

### The ball

`background.show(view, root, more)` sets what it does.

| `view` | What the ball does |
|---|---|
| `closed` | Whole and calm |
| `loose` | Panels float apart, and close as you type |
| `home` | Turns to the menu item in `choice`, and fills that panel with light |
| `create` | Lifts orange and blue panels for the `teamSize` |
| `join` | Lifts a panel for each letter typed |
| `history` | Turns to the match in the list |
| `lobby` | A panel for every place; brighter when that player is ready |
| `score` | A panel for every goal |

The player can drag it to spin it. Loose panels move away from the pointer.

### The wall

A 128 × 64 grid of hexagons. Six neighbours need their own rules: a tile is born with 2 lit neighbours and stays lit with 3 or 4. It steps 6 times a second and every tile fades, so nothing blinks. Sasmit locked it as it is, so leave it alone.

### Layouts

Both come from `source/page.ts` and leave the ball's square empty.

- `frame({ top, left, right, low, ... })`: the ball in the middle, with words around it.
- `beside("left" | "right" | "above", words)`: the ball on that side of the words.

Attributes on your markup do the rest: `data-dim` darkens the wall behind words, `data-line="left"` or `"right"` draws a line to the ball, `data-on` lights it, and `data-team` colours it.

### Fields and buttons

`pageField(...)` makes a label, an input and, for passwords, a Show button. Buttons are plain words: `.tbg-page-main` for the main one, `.tbg-page-quiet` for the others, `.tbg-page-item` for something to go to, `.tbg-page-pick` for an option.

## Screens

| Sign in: ball left | Create an account: ball middle |
|---|---|
| ![](images/tbg-signin.jpg) | ![](images/tbg-signup.jpg) |

| Set up your player: ball middle | Forgot password: ball right |
|---|---|
| ![](images/tbg-setup.jpg) | ![](images/tbg-forgot-password.jpg) |

| Check your email: ball above | Create a room: ball right |
|---|---|
| ![](images/tbg-verify-email.jpg) | ![](images/tbg-create.jpg) |

| Join a room: ball left | Lobby: ball middle, a team each side |
|---|---|
| ![](images/tbg-join.jpg) | ![](images/tbg-lobby.jpg) |

| Match history: the list bends round the ball | Match details: ball stays where it was |
|---|---|
| ![](images/tbg-history.jpg) | ![](images/tbg-details.jpg) |

| Results: ball middle | |
|---|---|
| ![](images/tbg-results.jpg) | The new-password page uses the same layout as creating an account. |

## The match screen

**Not finished. Replace this section when it is.** What is settled:

- The pitch is **Lit glass**: dark frosted slabs, small grip dots that catch the light, cyan markings inside a white boundary.
- It is flat, seen from above, and must read as football at a glance.
- Order of brightness: ball, players, lines, floor. Matte, never glossy. No green. Nothing flashes, because flashing pitches in other games have hurt people's eyes.
- Players are rings with a mark for the way they face.

The live crowd is still being chosen. All three run on the Game of Life:

| Living crowd | Light bars | Territory |
|---|---|---|
| ![](images/tbg-crowd-1.jpg) | ![](images/tbg-crowd-2.jpg) | ![](images/tbg-crowd-3.jpg) |

The draft is in [match-crowd-draft/](match-crowd-draft/index.html). Two other pitches Sasmit wants as options later, Turntable and Night mown, are in [flat-floors-archive/](flat-floors-archive/README.md). A tilted 3D pitch, liked but parked, is in [tilted-field-archive/](tilted-field-archive/README.md).

## Motion and accessibility

- The ball takes about a second to reach its place on a new page. Lines fade out in 0.13 s and come back in 0.35 s once it has arrived.
- The scene eases to a stop after 60 seconds without input. With reduced motion on, it is a still picture.
- Without WebGL, every form still works on a plain dark page.
- Arrow keys move in menus and lists, Escape goes back, and keyboard users get a visible outline.
- Under 45 rem wide, pages become one column with the ball above the words and no lines.

## Adding a new page

1. Open [starter/index.html](starter/index.html). It has a menu and a form.
2. Choose the ball's place: middle for a hub or a comparison, left or right for a form or a list, above for a short message.
3. Build the markup with `frame` or `beside`, and mark the words with `data-dim`.
4. Choose a `view` that says something about the page.
5. Use the colours above by meaning, not by looks.
6. Check it at 1280 × 720, at phone width, at 200% zoom, and with only the keyboard.

In the game itself, use the original files in `client/src/scene` and `client/src/ui`. The starter is those same files joined into one script.

## Turned down

- A 3D Tron city behind the ball: too much going on.
- Purple, soft and bohemian colours, and bright retro ones.
- A plain flat background: too basic.
- A dark slab behind the ball, a ball in several colours at once, and ball panels circling the form.
- Everything on the left, words over the ball, and the first login page, which was too big.
- The Jost font: hard to read over the wall.
- A help line under the menu that changed with each item.
- On the pitch: gloss and reflections, light grass, a turbine pattern, green light.

## Reuse

- The game belongs to kapa11's repository, which has no licence file. Sasmit designed and built this look, but agree with Vihaan before using the code in another public project.
- Chakra Petch is free under the SIL Open Font License ([starter/fonts/OFL.txt](starter/fonts/OFL.txt)).
- Not tested in Safari or on a real phone. The pictures here are the real pages with sample players and matches.
