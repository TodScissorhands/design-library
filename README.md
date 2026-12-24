# Design Library

A collection of reusable interface designs. Each entry documents a design's rules, tokens, components and screens, and includes reference images, source code and a runnable starter page.

Open `index.html` in a browser for a visual overview.

## Designs

| Design | Description | Suited to | Stack | Status |
|---|---|---|---|---|
| [Clio](designs/clio/DESIGN.md) | Document-first desktop interface: a 24 px status line, a keyboard command palette and ten metal colour ramps | Readers, editors, keyboard-driven tools | React, CSS, WebGL | Complete |
| [The Ball Game](designs/the-ball-game/DESIGN.md) | Interactive 3D football over a hexagonal Game of Life background, with text set directly on the scene | Games, interactive products | TypeScript, CSS, WebGL | Match screen in progress |

## Repository structure

```
.
├── README.md
├── TEMPLATE.md              Template for a new DESIGN.md
├── index.html               Visual overview of all designs
└── designs/
    └── <name>/
        ├── DESIGN.md        Specification: rules, tokens, components, screens
        ├── images/          Reference screenshots with sample data
        ├── starter/         Runnable page with the design applied
        └── source/          Original source files
```

`designs/the-ball-game/` also contains match-screen drafts and two archives of alternative pitch designs, each archive with its own README.

## Usage

### Starting a project

1. Copy `designs/<name>/starter/` into the project.
2. Open `starter/index.html` in a browser. No build step or dependencies are required. WebGL is needed for the animated backgrounds.
3. Follow the "Adding" section of the design's `DESIGN.md` to build new pages.

The starters are bundled from the files in `source/`. Use `source/` when integrating with an existing build, or for features the starter omits.

### Working with an AI coding agent

Provide `DESIGN.md`, `images/` and `starter/` as context. Example prompt:

```
Read designs/<name>/DESIGN.md and review the screenshots in images/.
Build a settings page that follows this specification, starting from starter/.
Use the documented tokens and components. Do not introduce new colours or fonts.
```

Compare the result with the reference screenshots at the same window size.

## Shared principles

Both designs follow these conventions:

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
2. Copy `TEMPLATE.md` to `designs/<name>/DESIGN.md` and complete each section from the implemented product.
3. Add a screenshot of every screen, using sample data only.
4. Record the source repository, branch and commit.
5. Add a row to the table above and a section to `index.html`.

## Licensing

No single licence covers this repository. Each design keeps the terms of its source project:

| Component | Licence |
|---|---|
| Clio source and starter | [AGPL-3.0-only](designs/clio/source/LICENSE) |
| Third-party code in Clio's idle art | ISC and MIT; notices are in `designs/clio/source/ambient/idle/` |
| The Ball Game source and starter | No licence specified by the [source repository](https://github.com/kapa11/The-Ball-Game); obtain permission before reuse |
| Chakra Petch typeface | [SIL Open Font License](designs/the-ball-game/starter/fonts/OFL.txt) |
