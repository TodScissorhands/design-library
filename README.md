# Sasmit's design library

Looks worth keeping, each with its rules, pictures, code and a starter page. Open [index.html](index.html) to browse it by eye.

| Design | In one line | Reach for it when | Notes |
|---|---|---|---|
| [Clio](designs/clio/DESIGN.md) | The document fills the window; one 24 px line and a keyboard palette do the rest, in brushed-metal colours | A tool or reader where the content matters most and people use the keyboard | Finished and in use |
| [The Ball Game](designs/the-ball-game/DESIGN.md) | A black 3D football with cyan light, over a glowing hexagon wall that plays the Game of Life | A game or a playful product that needs one memorable object | Pages finished. Match screen still being designed |

Saved 24 December 2026.

## What each design folder holds

| Item | What it is for |
|---|---|
| `DESIGN.md` | The rules, colours, sizes and how to add a new page. **Read this first** |
| `images/` | Pictures of the real app, with sample names and books |
| `starter/` | A small page that already has the look. Open `index.html` in a browser; there is nothing to install |
| `source/` | The original code, for anything the starter leaves out |

## Using a design in a new project

1. Copy the design's `starter/` folder into the project and open it.
2. Give the AI agent the design's `DESIGN.md` and `images/`. For example: *"Read DESIGN.md and look at the images. Build a settings page that belongs in this app. Start from starter/."*
3. Compare the result with the pictures, side by side.

## What both designs share

This is what Sasmit's choices have in common so far. It is a good starting point for a third design.

- **Dark, with colour as light.** The ground is black or close to it. Colour comes in thin lines and small glows, not filled blocks.
- **One thing leads.** In Clio it is the page, in The Ball Game it is the ball. Everything else is quieter.
- **No boxes.** No cards, no panels behind text, no icons used as decoration. Words sit straight on the background.
- **Something alive in the background, made by code.** Clio has drifting contour lines, The Ball Game has the Game of Life. Both ease to a stop when nobody is there, and both respect the reduced-motion setting.
- **Each colour has one meaning.**
- **One font for the whole interface**, at few sizes.
- **Works fully from the keyboard.**
- **Quiet, but not empty.** Loud, glossy and flashy versions were turned down, and so were plain ones.

They differ on purpose too. Clio's interface never animates; The Ball Game moves softly between pages. Don't mix the two.

## Adding a design

Copy [TEMPLATE.md](TEMPLATE.md) to `designs/<name>/DESIGN.md`, fill it in from the finished app, add pictures of every screen, then add a row to the table above and a section to `index.html`. Write down what was turned down as well as what was chosen, because that is the part that gets forgotten.
