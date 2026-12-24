# The Ball Game

A browser football game. A black 3D football, lit along its seams in cyan, sits in front of a near-black wall of hexagon tiles playing the Game of Life. Words sit straight on the wall, and thin lines of light join them to the ball. The character is calm and understated, comparable to PlayStation 2 system menus, with the ball responding to input.

![The main menu](images/tbg-home.jpg)

**Source:** [kapa11/The-Ball-Game](https://github.com/kapa11/The-Ball-Game), branch `ui` at `218a1cc`, 24 December 2026. **Status:** complete, except that the create account and player setup pages are being revised.

| Document | Contents |
|---|---|
| [VISION.md](VISION.md) | The vision, the inspirations with links, the reason for each decision, and how the design developed |
| This file | Rules, colours, type, motion, adding a page, changing the look, saved and rejected designs |
| [COMPONENTS.md](COMPONENTS.md) | Every building block, with an image, its behaviour and its source |
| [PAGES.md](PAGES.md) | Every page, with a screenshot, its layout and its states |
| [starter/](starter/) | Two runnable pages: [menu and form](starter/index.html), and [match](starter/match.html) |
| [source/](source/) | Source files for the ball, wall, layouts and match scene. The stylesheet is [starter/ball-game.css](starter/ball-game.css) |

## Rules

1. **One ball, always the brightest thing.** Words come next, then the wall.
2. **The ball reflects user input.** It turns to the selected menu item, closes during typing, and raises a panel for each player or goal. On pages with no such mapping it stays still.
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

## Match rules

- Order of brightness: ball, players, lines, crowd and floor.
- Surfaces are matte, never glossy. The pitch is never green.
- Nothing flashes, to avoid eye strain and photosensitivity risks. Every change of light is eased.
- The view must read as football at a glance.

## Motion and accessibility

- The ball takes about a second to reach its place on a new page. Lines fade out in 0.13 s and come back in 0.35 s once it has arrived.
- The scene eases to a stop after 60 seconds without input. With reduced motion on, it is a still picture, and the match crowd does not move.
- Without WebGL, every form still works on a plain dark page.
- Arrow keys move in menus and lists, Escape goes back, and keyboard users get a visible outline.
- Under 45 rem wide, pages become one column with the ball above the words and no lines.

## Adding a new page

### In the game

1. Choose the ball's place: middle for a hub or a comparison, left or right for a form or a list, above for a short message.
2. Choose the `view` that matches the page's function, from the table in [COMPONENTS.md](COMPONENTS.md#ball). Use `closed` when none fits.
3. Create a class in `client/src/<area>/` with `mount()` and `destroy()`. In `mount`, add `<main class="tbg-page tbg-page--<name>">` with markup from `frame` or `beside`, then call `background.show(view, root)`.
4. Mark elements that need a line with `data-line`. The layout functions already add `data-dim` to their text areas.
5. In `destroy`, remove the element and every listener added to `document`.
6. Open the page from `main.ts`: call `closeScreen()`, mount the page, then set `closeScreen` to its `destroy`.
7. Place page-specific styles under `.tbg-page--<name>` in the stylesheet. Use the existing colour tokens and rem sizes.

A minimal page:

```ts
import { background } from "../scene/background";
import { beside, pageField } from "../ui/page";

export class RenameUI {
    private readonly container: HTMLElement;
    private readonly onBack: () => void;
    private root: HTMLElement | null = null;

    constructor(container: HTMLElement, onBack: () => void) {
        this.container = container;
        this.onBack = onBack;
    }

    mount(): void {
        const root = document.createElement("main");
        root.className = "tbg-page tbg-page--rename";
        root.innerHTML = `<form class="tbg-page-form">${beside("left", `
            <h1>Change your name</h1>
            ${pageField({ id: "name", name: "name", label: "Display name", type: "text", autocomplete: "off", line: "right" })}
            <button type="submit" class="tbg-page-main">Save</button>
            <div class="tbg-page-links"><button type="button" class="tbg-page-quiet" data-back>Back</button></div>
        `)}</form>`;
        this.container.append(root);
        this.root = root;
        background.show("loose", root);
        root.querySelector("[data-back]")?.addEventListener("click", this.onBack);
        root.querySelector("form")?.addEventListener("submit", (event) => {
            event.preventDefault();
            // Send the form here.
        });
        root.querySelector("input")?.focus({ preventScroll: true });
    }

    destroy(): void {
        this.root?.remove();
        this.root = null;
    }
}
```

### In another project

Start from [starter/index.html](starter/index.html), which has a menu and a form, or [starter/match.html](starter/match.html) for the match. They run without a build step: `ball-game.js` and `match.js` are the files in `source/` bundled into plain scripts, with the globals `BallGame` and `BallGameMatch`.

To use `source/` in a TypeScript project, copy it with `starter/ball-game.css` and `starter/fonts/`. It has no dependencies. The `.glsl` files are imported with `?raw`, which Vite supports directly; other bundlers need a raw text loader.

The match files are adapted from the game so that they build on their own. Sizes, team names and the snapshot format are in [sizes.ts](source/match/sizes.ts). The names of the teams in code are `RED` (shown as orange) and `BLUE`.

### Changing the look

| To change | Edit in `source/` | Edit in the starter |
|---|---|---|
| Ball colour | `DEFAULT_COLOUR`, or a `seam` value in `BALL_COLOURS`, in `BallScene.ts` | The first `seam` in `ball-game.js`, which is cyan |
| Lines and accents | | `--accent` at the top of `ball-game.css`, to match the ball |
| Wall lights | `C.neon` in `BallScene.ts`: five colours, each close to its neighbours | `neon` in `ball-game.js` |
| Wall speed | `C.rate`, generations a second | `rate` in `ball-game.js` |
| Meaning colours | | `--pick`, `--win`, `--loss`, `--wrong` in `ball-game.css` |
| Team colours | `C.orange`, `C.blue` and their lines in `BallScene.ts`; `ORANGE` and `BLUE` in `match/shaders/head.glsl` | `--orange*` and `--blue*` in `ball-game.css` |
| Typeface | | `@font-face` and `font-family` in `ball-game.css`, and the files in `fonts/` |
| Pitch lines | `CYAN` and `WHITE` in `match/MatchScene.ts` | The same names in `match.js` |
| Crowd | `match/crowdSettings.ts` | The same names in `match.js` |

Scene colours are red, green and blue from 0 to 1. Change the ball and `--accent` together. Keep the wall lights dark and adjacent colours similar, or the wall begins to compete with the text.

### Checklist

- [ ] The words do not touch the ball or its circle at 1280 × 720.
- [ ] Nothing is cut off at 200% zoom, or at a width of 390 px.
- [ ] Every action works with the keyboard alone, focus is visible, and Escape goes back.
- [ ] Colours are used only for their documented meaning, and no new colours or fonts are added.
- [ ] There are no cards, icons, underlines or panels behind text.
- [ ] Loading, empty and error states are designed, and the ball does not move between them.
- [ ] With reduced motion the scene is still, and without WebGL the page still works.
- [ ] A screenshot matches the character of the pages in [PAGES.md](PAGES.md).

## Designs saved for later

- Turntable and Night mown, planned as in-game options: [flat-floors-archive/](flat-floors-archive/README.md).
- A tilted 3D pitch, deferred to a later version: [tilted-field-archive/](tilted-field-archive/README.md).

## Rejected alternatives

- A 3D Tron-style city behind the ball: too visually busy.
- Purple, pastel, bohemian and bright retro palettes.
- A plain flat background: insufficient visual interest.
- A dark slab behind the ball, a ball in several colours at once, and ball panels circling the form.
- Everything on the left, words over the ball, and an earlier login page with oversized elements.
- The Jost font: hard to read over the wall.
- A help line under the menu that changed with each item.
- On the pitch: gloss and reflections, light grass, a turbine pattern, green light.

## Licensing and limitations

- The contents of this folder are available under the [MIT License](LICENSE): use, change and redistribute them, including commercially, and keep the licence notice. The licence does not cover the rest of the game, whose [repository](https://github.com/kapa11/The-Ball-Game) does not specify one.
- The Chakra Petch font files are not covered by the MIT License. They are free under the SIL Open Font License ([starter/fonts/OFL.txt](starter/fonts/OFL.txt)).
- Not tested in Safari or on a real phone. The screenshots show the production pages with sample players and matches.
