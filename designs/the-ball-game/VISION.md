# The Ball Game: vision and inspiration

Why the design exists, what informed it, and the reason behind each decision. The specification is in [DESIGN.md](DESIGN.md).

![The main menu](images/tbg-home.jpg)

## Vision

**A calm game with one responsive object.** Many game interfaces compete for attention with bright panels, badges and constant movement. The Ball Game takes the opposite position: a dark, quiet space, one football, and words.

The design has three aims:

- **Atmosphere without noise.** The background is a place rather than a flat colour, but it never asks to be looked at.
- **An interface that responds.** The ball is not decoration. It turns to the menu item, closes as a password is typed, and raises a panel for each player or goal. It shows the state of the page.
- **The ball comes first, on every screen.** It is the brightest object in the menus and in the match, so the menus and the game feel like one product.

The balance to keep is between two failures: loud, and basic. A plain dark page is quiet but empty. A detailed scene is impressive but tiring. Most of the decisions below settle a point between those two.

## Character

Dark, comfortable and slightly mysterious, in the manner of early 2000s console menus. The light is cool and thin. Movement is slow, eased and tied to input. The language is short and plain.

## Inspirations

No images, assets or code from these works are included. They informed mood, light and structure only.

### Menus

| Reference | What was taken | What was left out |
|---|---|---|
| PlayStation 2 system menus and startup, and other console menus of the original Xbox and PS2 to PS3 period ([essay on the PS2's look](https://scanlines.substack.com/p/the-ps2s-foreboding-aesthetic)) | A dark, open space, few words, and abstract objects that carry the mood | Boot sequences and other delays |
| Tron: Legacy ([colour analysis](https://www.pushing-pixels.org/2010/12/28/the-colors-of-tron-legacy.html), [vehicle design by Daniel Simon](https://danielsimon.com/film-design/tron-legacy/)) | Black as the dominant colour, thin lines of light, and a palette of cyan, orange, yellow, bluish white and green | The city and the scale. A full scene was tested and removed |
| Conway's Game of Life, on [hexagons](https://conwaylife.njohnston.ca/wiki/Hexagonal_neighbourhood) | A background that is alive and never repeats, from a few simple rules | High contrast and fast steps |
| Stanley Kubrick's films | Restraint and geometry: one strong, centred image, and patterns that reward a second look | Direct references to any film |
| The lobby of Halo: Combat Evolved | The idea of a menu as an environment, with light moving slowly through it | The water and glass effect, which was tested and replaced |
| [Clio](../clio/VISION.md) | Restraint: no cards, few sizes, plain words | Its footer, palette and metals |
| The football itself | Hexagon wall tiles that repeat the ball's panels, and curved lists that follow its outline | Grass, stadium photography and club-style graphics |

### Match

| Reference | What was taken |
|---|---|
| [ASB GlassFloor](https://www.core77.com/posts/24217/Presenting-the-Tron-Basketball-Court-ASB-GlassFloor-Pushes-Boundaries-of-Glass-for-Athletic-Applications) sports floors | The Lit glass pitch: matte, etched glass slabs, grip dots, and markings lit from below |
| Light-cycle bodywork, and black floors with thin circuit lines | Dark surfaces defined by their edges, with cyan markings inside a white boundary |
| [Patterned football pitches](https://pitchcare.com/blogs/news/leicester-city-fc-champions-in-pitch-design-too) and [how mowing stripes reflect light](https://turf.umn.edu/light-reflection-and-mowing-patterns) | The Night mown floor, where bands change tone with the direction to the ball |
| Haxball and Rocket League | Legibility from above, and a ball that can always be found |
| [Player complaints about Rocket League's Neon Fields](https://www.theloadout.com/rocket-league/neon-fields-dislike-button-complaints) | A rule against flashing. Players reported eye strain, headaches and seizures |
| Conway's Game of Life, on squares | The crowd: every seat is a cell, and the attacking side gradually takes seats |

## Design decisions and reasons

### Menus

| Decision | Reason |
|---|---|
| A 3D ball instead of a logo or illustration | It is the subject of the game, and it can respond to input |
| A flat wall behind a 3D ball | The difference in depth separates the ball without needing brightness |
| Hexagon tiles | They repeat the ball's own panels, so the two belong together |
| The wall blends five dark colours, the ball uses one | The background gains variety and the ball stays recognisable |
| Words directly on the wall | Cards made the pages look like a generic web application and hid the scene |
| The wall dims behind words | Text stays readable without a visible panel |
| The ball changes place between pages | Each page has its own composition, and the movement connects one page to the next |
| Words never overlap the ball | Overlap harmed both the text and the object |
| The circle around the ball is constant | It is the ball's identity, and the anchor for every line |
| Lines from fields to the ball | They show that the input affects the ball, and which field is active |
| Brightness marks the active item | Underlines, dots and arrows added clutter to a page with few elements |
| Each colour has one meaning | Red means only an error, so a team or a button can never be mistaken for one |
| Chakra Petch | Squared, technical letters that stay readable over a pattern. The previous font, Jost, was hard to read there |

### Match

| Decision | Reason |
|---|---|
| Seen from directly above | The whole pitch is visible and distances are easy to judge |
| A dark, matte floor that is not pure black | Gloss and reflections compete with the ball. Pure black looks empty |
| No green on the pitch | Green already means a win or a selected option |
| Players are rings with a direction mark | Team and facing direction can be read without looking away from the ball |
| A very faint trail behind the ball | It shows direction without drawing a second object |
| The crowd shows who is attacking | The state of the match is visible at the edge of vision |
| Square seats in the crowd, hexagons on the wall | The match and the menus stay related but distinct |
| Two full tiers, and a third that fades | The stands feel large, and the edges of the window stay calm |
| Excitement follows the score and the clock | A late equaliser should feel different from a fourth goal |
| A five-second ending before the results | The result registers before the numbers appear. It can be skipped |

![The match](images/tbg-match.jpg)

## Development of the design

1. **Flat dark base.** Quiet, but too plain to have a character.
2. **Backgrounds as places.** Slow light on glass and the Game of Life were compared. The Game of Life was chosen in two dimensions with a soft glow.
3. **Palette.** A soft, warm, bohemian palette was tested and replaced by black with thin neon light.
4. **A full 3D city.** Striking, but too busy behind text. Only its light and palette were kept.
5. **The ball.** A dark football lit along its seams became the centre of every page, first as an object and then as part of the interface.
6. **Reduction.** Panels circling the forms, explanatory subtitles, underlines and markers were removed one at a time.
7. **Readability.** The typeface changed to Chakra Petch, and each colour received one meaning.
8. **The pitch.** Tilted 3D fields were built first, glossy and then matte. The match moved to a flat view, with three floors compared and Lit glass selected.
9. **The crowd.** Several crowds were compared. The Game of Life version was selected, then reduced: the first version drew too much attention from the ball.

Floors and fields that were not selected are documented, with working source: [flat-floors-archive](flat-floors-archive/README.md) and [tilted-field-archive](tilted-field-archive/README.md).

## Applying the approach elsewhere

The approach is a method, not only a theme: **choose one object that represents the product, make it respond to every page, and keep everything else quiet.** A music application could use a record, a chess application a piece, a travel application a globe.

Keep these, because the character depends on them:

- one object, always the brightest thing on the page;
- a mapping between the object and what the page does;
- words directly on a dark, living background;
- one meaning for each colour;
- movement that is slow, eased and caused by input.

These can change freely: the object, its accent colour, the background pattern and the typeface. [Changing the look](DESIGN.md#changing-the-look) lists the values to edit.
