# Clio: vision and inspiration

Why the design exists, what informed it, and the reason behind each decision. The specification is in [DESIGN.md](DESIGN.md).

![A page with the footer at rest](images/clio-page.jpg)

## Vision

**The document is the interface.** A reader is open for hours and operated for seconds, so the window belongs to the page. Clio keeps one 24 px line on screen at all times. Everything else appears on request, does its job and leaves.

The design has three aims:

- **Quiet.** Nothing competes with the text. There is no toolbar, sidebar, library view or notification.
- **Fast.** Every function is reachable from the keyboard, and the interface responds at once, with no transitions.
- **Private and offline.** There is no account, cloud or sync, so there is no interface for them either.

The product stays small on purpose. Collection management, persistent panels and decorative controls are stated non-goals, which keeps the interface from growing with each feature.

## Character

Precise, dark and mechanical, closer to a terminal than to a typical document viewer. The warmth comes from material: the colours are taken from metals, and the idle screen shows fine lines that read as brushed or engraved surfaces.

When a book is open, nothing moves. When no book is open, the window becomes a slow, generative picture. That contrast separates working from resting.

![The idle screen: living contours in steel](images/clio-idle.jpg)

## Inspirations

### References recorded in the source and specification

| Reference | What it contributed |
|---|---|
| [fzf](https://github.com/junegunn/fzf) | Typing filters immediately. The best match sits next to the input and the others stack upwards |
| The Unix `ls` command | Short choices fill a grid top to bottom, then continue in the next column |
| [Zathura](https://github.com/pwmt/zathura) | The recolouring calculation for PDF pages, and the Zathura Dark page theme |
| [Gruvbox](https://github.com/morhetz/gruvbox), [Solarized](https://github.com/altercation/solarized), [Rosé Pine](https://github.com/rose-pine/rose-pine-theme) | Page themes already familiar to people who read and write in terminals |
| Browser tab hover cards | The page picture beside the tab list |
| Brushed metal | Ten colour ramps, each running from a light glint to a near-black ground |
| [webgl-wind](https://github.com/mapbox/webgl-wind) | The particle method behind Streaks and Hair. The wind data is replaced by a drifting noise field |
| [Domain warping, Inigo Quilez](https://iquilezles.org/articles/warp/) | The field behind Living contours |
| [OKLab, Björn Ottosson](https://bottosson.github.io/posts/oklab/) | Interpolation between metal stops with even lightness and hue |

### Comparable tools

These share conventions with Clio and help to explain it. The source does not name them as origins.

- **[tmux](https://github.com/tmux/tmux):** a status line that lists windows as `5:name*`, with `*` for the current one and `-` for the previous one.
- **Vim:** `:` for commands, `/` for search, `j` and `k` to move, and `n` and `N` between matches.

## Design decisions and reasons

| Decision | Reason |
|---|---|
| One status line and no toolbar | A toolbar takes space permanently for actions used occasionally |
| The palette opens at the bottom left, on the footer | The page's text stays visible, and the input is always in the same place |
| No list is taller than seven rows | The sheet keeps a predictable size and never covers most of the page |
| Grid for short choices, one column for text | Commands are compared at a glance. Chapter titles need width |
| The best match is next to the input | The eye does not have to travel between typing and the result |
| Choices apply at once and the list stays open | Themes and sizes can be compared on the real page, with no Apply button |
| No animation in the interface | Repeated actions should not wait. A fade is noticeable when it runs hundreds of times a day |
| One monospace font at one size | Hierarchy comes from tone and position. Keys and numbers align without a layout system |
| `*` as the only marker for "current" | One convention works in the footer, the palette and the tab list |
| The metal and the page theme are separate | A reading preference should not alter the application, and the reverse |
| Tabs are hidden until `Alt` or `b` | Tabs matter when switching, not when reading |
| The idle art stops after 3 minutes | The window should not use power when nobody is using it |

## Development of the design

1. **Earlier palette.** The first command sheet had a strip of single-letter keys and rows picked with 1 to 9. It was replaced by direct filtering, which has nothing to memorise.
2. **Centred palette, rejected.** A rounded sheet with a shadow in the top centre was evaluated. It covered the text and ignored the active theme.
3. **Attached sheet.** The palette moved to the footer and lost its frame, shadow and padding. The rows themselves carry the spacing.
4. **Metals.** The idle art, the palette and the tab names were joined under one colour ramp, so changing the metal changes everything Clio draws except the page.
5. **Tabs.** Tab names appear in the footer while `Alt` is held, instead of in a tab bar.

## Applying the approach elsewhere

The design suits tools with one main object: an editor, a player, an image viewer, a log viewer, a terminal client. It is less suited to products that show many objects at once, such as dashboards, or to an audience that does not use a keyboard.

Keep these, because the character depends on them:

- one permanent line and nothing else;
- commands that grow from that line;
- instant changes;
- one typeface, one size and one marker.

These can change freely: the metals, the idle art, the command names, the page themes and the typeface, provided it is monospaced.
