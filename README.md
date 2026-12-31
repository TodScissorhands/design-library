# Design Library

A collection of complete interface designs, open for anyone to study, copy and adapt. Each entry explains the vision behind the design, what inspired it and why each decision was made, and provides the rules, colours, components, screenshots, source code and a page that runs without a build step.

| Clio | The Ball Game |
|---|---|
| [![Clio's command palette over a page](designs/clio/images/clio-palette.jpg)](designs/clio/DESIGN.md) | [![The Ball Game's main menu](designs/the-ball-game/images/tbg-home.jpg)](designs/the-ball-game/DESIGN.md) |
| A document reader where the page is the interface | A football game built around one responsive 3D ball |

[![Streaks, one of the idle motion styles](designs/idle-motion/images/streaks-bronze.jpg)](designs/idle-motion/README.md)

[Idle motion](designs/idle-motion/README.md): fifteen styles of slow generative art for an empty screen.

To see everything at once, download the repository and open `index.html` in a browser.

The library is intended for:

- **designers** looking for a documented direction, with its reasoning;
- **developers** who need working components, tokens and scenes;
- **teams and AI coding agents** adding pages to an existing product, or starting a new one in the same style.

## Designs

| Design | Description | Suited to | Stack | Status |
|---|---|---|---|---|
| [Clio](designs/clio/DESIGN.md) | Document-first desktop interface: a 24 px status line, a keyboard command palette and ten metal colour ramps | Readers, editors, keyboard-driven tools | React, CSS, WebGL | Complete |
| [The Ball Game](designs/the-ball-game/DESIGN.md) | Interactive 3D football over a hexagonal Game of Life background, with text set directly on the scene | Games, interactive products | TypeScript, CSS, WebGL | Complete |
| [Idle motion](designs/idle-motion/README.md) | Fifteen styles of generative art in ten metal colours, with the lab they were made in | Idle and empty screens, backgrounds | TypeScript, WebGL | Complete |

## Where to start

| Goal | Read or open |
|---|---|
| Understand the idea and its inspirations | `VISION.md` |
| Apply the design correctly | `DESIGN.md` |
| Try it | `starter/index.html` |
| Change the colours or typeface | "Changing the look" in `DESIGN.md` |
| Build a new page or feature | "Adding" in `DESIGN.md` |
| Integrate the code in a project | `source/` |

## Repository structure

```
.
├── README.md
├── TEMPLATE.md              Template for a new design
├── index.html               Visual overview of all designs
└── designs/
    └── <name>/
        ├── VISION.md        Vision, inspirations and reasons
        ├── DESIGN.md        Specification: rules, tokens, components, screens
        ├── images/          Reference screenshots with sample data
        ├── starter/         Runnable page with the design applied
        └── source/          Source files
```

`designs/the-ball-game/` also has `COMPONENTS.md` (every building block) and `PAGES.md` (every page). It contains two archives of alternative pitch designs, each with its own README, and a second starter page, `starter/match.html`, for the match screen.

`designs/idle-motion/` is art rather than an interface. It has a `README.md` on how to run and reuse it, and `archive/` and `research/` folders. Its `source/` is a small project of its own.

## Usage

### Starting a project

1. Copy `designs/<name>/starter/` into the project.
2. Open `starter/index.html` in a browser. No build step or dependencies are required. WebGL is needed for the animated backgrounds, and WebGL 2 for the match screen.
3. Adjust the colours and typeface with "Changing the look", or keep the originals.
4. Follow the "Adding" section of the design's `DESIGN.md` to build new pages.

The starters are bundled from the files in `source/`. Use `source/` when integrating with an existing build, or for features the starter omits.

### Working with an AI coding agent

Provide the Markdown files of the design, `images/` and `starter/` as context. Example prompt:

```
Read every .md file in designs/<name>/ and review the screenshots in images/.
Follow VISION.md for the character and DESIGN.md for the rules.
Build a settings page that follows this specification, starting from starter/.
Use the documented tokens and components. Do not introduce new colours or fonts.
```

Compare the result with the reference screenshots at the same window size.

## Shared principles

Clio and The Ball Game follow these conventions:

- **Dark base:** black or near-black backgrounds, with colour applied as thin lines and small glows rather than filled areas.
- **Single focal point:** the document in Clio, the ball in The Ball Game. Other elements have lower contrast.
- **No containers:** no cards, panels behind body text or decorative icons.
- **Generative backgrounds:** rendered in code, eased to a stop when idle, and static under `prefers-reduced-motion`.
- **Semantic colour:** each accent colour has one meaning.
- **One interface typeface** per design, with a limited set of sizes.
- **Keyboard access** to every function.

Motion differs between them. Clio's interface does not animate, while The Ball Game uses short transitions between pages. Avoid combining the two approaches.

## Adding a design

1. Create `designs/<name>/` with `images/`, `starter/` and `source/`.
2. Copy `TEMPLATE.md` to `designs/<name>/DESIGN.md`, move its first part to `VISION.md`, and complete each section from the implemented product.
3. Add a screenshot of every screen, using sample data only.
4. Record the source repository, branch and commit.
5. Add a row to the table above and a section to `index.html`.

## Licensing

The designs have different licences. Check the row for the files in use.

| Files | Licence | In short |
|---|---|---|
| `designs/the-ball-game/` | [MIT](designs/the-ball-game/LICENSE) | Use and change freely, including commercially. Keep the licence notice |
| `designs/clio/` | [AGPL-3.0-only](designs/clio/source/LICENSE) | Use and change freely. A product that is distributed or offered over a network with this code must provide its complete source under the same licence |
| `designs/idle-motion/` | [AGPL-3.0-only](designs/idle-motion/LICENSE) | As for Clio |
| Third-party code in the idle art | ISC and MIT | Notices are in `designs/clio/source/ambient/idle/` and [idle-motion](designs/idle-motion/THIRD-PARTY-NOTICES.md), and must be kept |
| Chakra Petch font files | [SIL Open Font License](designs/the-ball-game/starter/fonts/OFL.txt) | Free to use and bundle. Not to be sold on its own |

The "In short" column is a summary, and the licence texts take precedence. The MIT License covers the files in this library, not the rest of [The Ball Game](https://github.com/kapa11/The-Ball-Game).

Films, games and products named in the documentation belong to their owners. They are cited as inspiration only, and none of their images, assets or code are included.
