# Clio

A desktop reader for PDF and EPUB. The document fills the window, a thin black line sits under it, and a small sheet of commands grows out of that line when you ask. It should feel like a good instrument: exact, quiet, quick.

![The command palette over a page](images/clio-palette.jpg)

**Taken from:** [TodScissorhands/clio](https://github.com/TodScissorhands/clio), `master` at `80950e1`, 24 December 2026. **State:** in use, before version 0.1. The full specification is saved as [source/interface-specification.md](source/interface-specification.md); where this page is shorter, that one decides.

## Rules

1. **The document comes first**, the status line second, commands only on demand.
2. **No permanent controls.** No toolbar, tab bar, side panel or settings page. A new feature becomes a command first.
3. **Everything grows from the bottom left.** The palette sits on the footer and its input is in the footer. Nothing opens in the middle of the page.
4. **Flat and square.** No rounded corners, shadows, dimming, cards or visible scrollbars.
5. **The interface never animates.** Lists, tabs and highlights change at once. Only the idle art moves.
6. **One font, one size**, for everything Clio draws around the book.
7. **Two separate colour layers.** The metal colours the interface; the document theme colours the page. Neither changes the other.
8. **One marker for "current"**: `*` straight after the name. No ticks, dots or underlines.

## Colours

### Metals

One metal colours the idle art, the palette and the tab names together. Each has four stops, light to dark. Steel is the default.

| Metal | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Graphite | `#D3D5D8` | `#8A8E93` | `#3A3E43` | `#040507` |
| **Steel** | `#D6DEE6` | `#8E9CAB` | `#4D5A68` | `#18202A` |
| Titanium | `#E3E1DD` | `#ABA7A1` | `#686863` | `#282926` |
| Bronze | `#EBCFA8` | `#BD8A55` | `#7A4F2A` | `#2C190B` |
| Aluminum | `#E6EDF4` | `#AFBDCB` | `#6E7E8F` | `#2A3441` |
| Silver | `#FAFAFA` | `#CDCDCE` | `#8B8B8E` | `#2F2F32` |
| Platinum | `#F5F1E9` | `#D8CDBD` | `#A69884` | `#5C5040` |
| Gold | `#F6E7B8` | `#DDB866` | `#A87B2C` | `#4A3210` |
| Brass | `#ECE2B6` | `#C9B26A` | `#8C7535` | `#3B3014` |
| Copper | `#F4CDB6` | `#D98B62` | `#9C4F2E` | `#3E1A0D` |

How the stops are used in the palette:

| Part | Colour |
|---|---|
| Sheet | Stop 4 at 30%, mixed into black |
| Text | Stop 1 at 85% |
| Matched letters, numbers, the input | Stop 1 |
| `*`, the breadcrumb, the focused row's key | Stop 2 |
| Keys and disabled rows | Stop 3, lightened only until it reads at 3:1 (`quietTone`) |
| Top and right edges | Stop 3 at 55% |
| Focused row | Stop 3 at 45% |

### Interface, light and dark

| | Dark | Light |
|---|---|---|
| Background | `#000000` | `#F7F7F7` |
| Behind the page | `#292B30` | `#E8E9EC` |
| Text | `#F5F5F5` | `#303640` |
| Quiet text | `#999999` | `#6F7782` |
| Accent (focus) | `#86A9D2` | `#496A96` |
| Error background, text | `#432E30`, `#FFC1BD` | `#FCE8E6`, `#8A1C13` |

The footer is black in both.

### Page themes

| Theme | Page | Text |
|---|---|---|
| Original | The book's own | The book's own |
| Light | `#FFFFFF` | `#202124` |
| Dark | `#1E1E1E` | `#E6E6E6` |
| Sepia | `#FBF0D9` | `#3C3836` |
| Zathura Dark | `#14161B` | `#DCD7BA` |
| Gruvbox Dark | `#282828` | `#EBDBB2` |
| Solarized Dark | `#002B36` | `#839496` |
| Rose Pine Dawn | `#FAF4ED` | `#575279` |

Saved highlights are amber, `#E5B94A` at 24%.

## Type and sizes

Font: the system monospace, `ui-monospace, "DejaVu Sans Mono", "Liberation Mono", monospace`. No font file. The default size is 11 px, and people can step it through 11, 12, 13, 14 and 16. **Every size below multiplies by `--clio-chrome-scale`**, which is the chosen size divided by 11.

| Part | At 11 px |
|---|---|
| Footer | 24 px high, 12 px side padding |
| Palette row | 22 px high, text 12 px in from the edge |
| Palette, one column | 189 px wide |
| Palette, two columns | 187 px each, 374 px in all |
| Palette, list of long text | 189 to 560 px, never over 60% of the window |
| Most rows at once | 7 |
| Tab picture | 247 × 154 px, 18 px apart |
| Spacing | 4, 8, 12, 16 px |

## Building blocks

### Footer

Short title on the left; page number and `:` on the right. The word "Commands" shows on hover, and until the palette has been opened once.

![A page with the footer at rest](images/clio-page.jpg)

### Palette

`:` opens it, and typing filters at once. Commands and short choices use a grid of up to 2 × 7. Lists of text use one wide column. Past 7 rows it slides; a 1 px line shows where you are.

![The contents list, one wide column](images/clio-contents.jpg)

While you type, the best match sits right above the input and the others stack upwards. If an alias matched, the real name shows with the alias dim beside it.

![Typing toc finds Contents](images/clio-palette-filter.jpg)

Choices apply at once and the list stays open, so you can compare.

![The theme list, with the page in Zathura Dark](images/clio-theme.jpg)

### Tabs, with no tab bar

Hold `Alt` and the footer becomes a list, like tmux: `5:ulysses*`. The current tab has `*` and the previous one `-`. Sleeping tabs are darker.

![The tab list in the footer](images/clio-tabs-list.jpg)

`b` lists the tabs in the palette, with an optional picture. `Ctrl+Tab` shows pictures along the bottom.

![The tab switcher with a page picture](images/clio-tabs-switcher.jpg)

![Page pictures while Ctrl+Tab is held](images/clio-tabs-tiles.jpg)

### Idle art

Shown when no book is open. Four styles, any metal.

| Living contours, steel | Streaks, bronze |
|---|---|
| ![](images/clio-idle.jpg) | ![](images/clio-idle-streaks-bronze.jpg) |

| Hair, copper | Dense flow, silver (still) |
|---|---|
| ![](images/clio-idle-hair-copper.jpg) | ![](images/clio-idle-dense-silver.jpg) |

The palette opens over it in the same metal.

![Choosing the art](images/clio-idle-styles.jpg)

## Motion and accessibility

- The art runs at 30 frames a second at most, eases to a stop after 3 minutes without input, and wakes on any movement. When the window loses focus, it stops after 30 seconds.
- A new art style or metal crossfades in 400 ms. Opening a book fades the art out in 250 ms. These are the only fades.
- With reduced motion on, the art is a still picture and changes are instant.
- Contrast target: 4.5:1 for text, 3:1 for focus, keys and edges.
- Everything works from the keyboard. Escape always closes the thing on top and gives the keyboard back to the page.

## Adding something new

1. Open [starter/index.html](starter/index.html). It has the footer, a working palette, the ten metals and the art.
2. Make the feature a command: one or two words, its direct key on the right.
3. If it needs choices, give it a sub-list. Short choices are a grid; long text is a column. Mark the current one with `*`.
4. If it needs typing, use the footer as the input.
5. Take colours from the stops above, and multiply every size by `--clio-chrome-scale`.
6. Check it at 420 × 600 and 1440 × 800, in light and dark, and at 16 px.

The starter simplifies the palette: it has no aliases, prefixes, recent tabs or sliding lists. Those are in `source/reader/`.

## Turned down

- A palette in the top centre with rounded corners, a shadow and gold accents. It covered the text and matched no theme.
- A strip of single-letter keys above the footer, and picking rows with 1 to 9. Both were in the first agreed design, then dropped for plain typing.
- A tab bar, dots in the margin, counters such as 2/5, and anything over the middle of the page.
- Scrolling, fading edges or initials in the footer's tab list.
- Growing every list to 14 rows, and a fixed panel with a details pane.
- Notes toolbar and colour chooser for highlights.

## Reuse

- Clio is AGPL-3.0-only ([source/LICENSE](source/LICENSE)). You can reuse your own code under other terms, but anyone else who copies it has to follow the AGPL.
- The art adapts [webgl-wind](https://github.com/mapbox/webgl-wind) (ISC), [webgl-noise](https://github.com/ashima/webgl-noise) (MIT) and a hash function by David Hoskins (MIT). Keep the notices in `source/ambient/idle/`.
- Clio is built for Linux and has not been tested on Windows or macOS. The pictures here come from its real interface code running in Chromium with sample PDFs, so the EPUB view is not pictured, and letter shapes depend on your system's monospace font.
