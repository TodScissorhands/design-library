# The Ball Game: components

Every building block, with an image, its behaviour and its source. The rules, colours and type sizes are in [DESIGN.md](DESIGN.md), and the pages that use these blocks are in [PAGES.md](PAGES.md).

Source paths are relative to `client/src/` in the game at commit `3f89984`. Files marked † are also in [source/](source/). Styles marked ‡ are in [starter/ball-game.css](starter/ball-game.css). The match files are adapted to build without the rest of the game.

| Component | Source in the game | Main interface |
|---|---|---|
| [Ball](#ball) | `scene/BallScene.ts` †, `scene/background.ts` † | `background.show(view, root, more)` |
| [Wall](#wall) | `scene/BallScene.ts` † | Drawn with the ball |
| [Circle and lines](#circle-and-lines) | `scene/background.ts` † | `data-line`, `data-on`, `data-lit`, `data-team` |
| [Layouts](#layouts) | `ui/page.ts` † | `frame()`, `beside()` |
| [Fields](#fields) | `ui/page.ts` †, `ui/form.ts` † | `pageField()`, `bindPasswordToggles()`, `FieldLock` |
| [Buttons and options](#buttons-and-options) | `style.css` ‡ | `.tbg-page-main`, `-quiet`, `-item`, `-pick` |
| [Messages](#messages) | `style.css` ‡ | `role="alert"`, `role="status"`, `data-calm` |
| [Team lists](#team-lists) | `lobby/RoomLobbyUI.ts`, `style.css` ‡ | `.tbg-page-seats` |
| [Curved list](#curved-list) | `matches/MatchHistoryPanel.ts`, `ui/list.ts` † | `data-bend`, `background.setReach()` |
| [Score and timeline](#score-and-timeline) | `matches/MatchDetailUI.ts`, `style.css` ‡ | `.tbg-page-score`, `.tbg-page-time` |
| [Pitch and players](#pitch-and-players) | `render/match/MatchScene.ts` †, `shaders/floor.glsl` † | `new MatchScene(element)` |
| [Crowd](#crowd) | `render/match/Crowd.ts` †, `shaders/crowd.glsl` † | `scene.goal()`, `scene.finish()` |
| [Score bar and end of the match](#score-bar-and-end-of-the-match) | `main.ts`, `matches/matchEnd.ts` † | `showMatchEnd()` |

## Page components

### Ball

![The ball in each view](images/comp-ball.jpg)

`background.show(view, root, more)` selects the ball's behaviour for a page. `background.set(change)` updates it while the page is open. The page never draws the ball itself.

| `view` | Behaviour | Extra settings |
|---|---|---|
| `closed` | Whole and calm. The default when nothing on the page maps to the ball | |
| `loose` | Panels float apart, and close as letters are typed | `busy`: a light runs round the ball while a request is in progress |
| `home` | Turns to the selected menu item and fills that panel with light | `choice`: 0 to 3 |
| `create` | Raises orange and blue panels for the players | `teamSize`: 1 to 3 |
| `join` | Raises a panel for each letter typed | |
| `history` | Turns to the match selected in the list | `match`: row, `team`: 1 orange, 2 blue |
| `lobby` | One panel per place: dark when open, raised when taken, highest and brightest when ready | `seats` |
| `score` | One panel per goal, brighter for the winning team | `seats` |

- Dragging spins the ball, and loose panels move away from the pointer.
- One canvas is shared by every page, so the ball moves between pages instead of being redrawn. The move takes about one second.
- The colour can be cyan, orange, green or yellow. It is set by `DEFAULT_COLOUR`, and cyan is the design's colour.
- Without WebGL, `ok` is false and pages show the circle and lines on a plain dark background.

### Wall

![The hexagon wall](images/comp-wall.jpg)

A 128 × 64 grid of hexagons running a Game of Life. Six neighbours need their own rules: a tile is born with 2 lit neighbours and stays lit with 3 or 4. It steps 6 times a second and every tile fades, so nothing blinks. The lights blend between orange, yellow, pale blue, cyan and green, all very dark.

The wall darkens behind any element marked `data-dim`. It handles eight such areas per page. These parameters are final for the game. Another project can change them as described in [Changing the look](DESIGN.md#changing-the-look).

### Circle and lines

![Lines from fields to the circle](images/comp-form.jpg)

A thin circle, 1.5 times the ball's size, surrounds the ball and moves with it. Lines are drawn from the page's elements to this circle.

| Attribute | Effect |
|---|---|
| `data-line="left"` or `"right"` | Draws a line. The value is the side of the ball the element is on |
| `data-line="short"` | A list row, with a line only while it is selected |
| `data-line="level"` | Leads into the row's own horizontal line, marked `data-level` |
| `data-on`, `data-lit` | Lights the line. Fields light themselves when focused or filled |
| `data-team="red"` or `"blue"` | Colours the line orange or blue |

Unlit lines are 1 px, `#40545E`. Lit lines are 1.5 px in `--accent` with a 5 px glow. They fade out in 0.13 s when a page closes, and return in 0.35 s after the ball has arrived.

### Layouts

Both functions return markup with an empty square, marked `data-ball`, that reserves the ball's place. The scene measures the square and moves the ball there.

| Function | Result | Used for |
|---|---|---|
| `frame({ leave, corner, top, left, right, low, lowLeft, lowRight })` | Ball in the middle, words on every side | Menus, two-sided forms, team comparisons |
| `beside("left", words)` | Ball to the left of the words | Forms and details |
| `beside("right", words)` | Ball to the right of the words | Forms |
| `beside("above", words)` | Ball above centred words | Short messages |

The ball's square is `min(53vh, 34vw, 29.75rem)` by default. Pages with more fields use a smaller one, and `beside` pages a larger one. Below 45 rem every layout becomes one column.

### Fields

`pageField({ id, name, label, type, autocomplete, maxLength, value, line })` returns a label above an input. The field has no box: it sits on its line to the ball.

- `type: "password"` and `type: "secret"` add a Show button. A secret is hidden like a password, but browsers do not offer to save it. It is used for room passwords.
- Call `bindPasswordToggles(root)` once after adding the markup.
- `FieldLock` disables a form during a request and then restores the keyboard focus.
- `value` must already be escaped, with `escapeHtml` from `ui/list.ts`.

### Buttons and options

![Options and buttons in the lobby](images/comp-options.jpg)

| Class | Use | Size | Look |
|---|---|---|---|
| `.tbg-page-main` | The page's main action | 1.5 rem | `--text`. `--off` when unavailable |
| `.tbg-page-quiet` | Secondary actions | 1.1 rem | `--soft` |
| `.tbg-page-item` | A destination: menu item or list row | 1.25 to 2 rem | `--dim`, and `--text` when selected |
| `.tbg-page-pick` | One of several options | 1.2 rem | `--off`, weight 400. Bold `--pick` green when `aria-pressed="true"` |

- Buttons are plain words with no border, background or icon. Hover makes the text white.
- `data-bold` repeats the label so that the button reserves its bold width and nothing shifts.
- In the lobby, unavailable buttons use `aria-disabled` rather than `disabled`, so keyboard users can still reach them.
- Focus from the keyboard is a 1 px `--soft` outline, 6 px outside the text.

### Messages

- Errors: `role="alert"`, in `--wrong`. With `data-calm` the text keeps its normal colour, for instructions that are not failures.
- Progress and success: `role="status"`, in the normal text colour.
- Buttons show progress in their own label, such as "Signing in...".
- Messages are one or two short sentences: what happened, then what to do.

### Team lists

![Two teams in the lobby](images/comp-teams.jpg)

`.tbg-page-seats` shows a team on each side of the ball, orange on the left and blue on the right. Each player has a line to the ball, lit when that player is ready. Open places stay in the list as "Open", so the layout does not change when someone joins. Long names shorten before the status does.

### Curved list

![Match history rows](images/comp-list.jpg)

A list marked `data-bend` follows the ball's circle. It shows seven rows and scrolls by wheel, swipe or arrow keys. `background.setReach([from, to])` marks the visible part of a longer list on the circle. Results use `--win` and `--loss`, softened on rows that are not selected. `markChosen` and `bindPointing` in `ui/list.ts` keep pointer and keyboard selection identical.

### Score and timeline

![A finished match](images/comp-timeline.jpg)

`.tbg-page-score` is a large numeral at weight 400. The losing score has `data-lost` and is dimmer. `.tbg-page-time` is a cyan line from the start to the end of the match, with a mark where a player left. Labels that would overlap are combined.

## Match components

These are drawn by one WebGL 2 scene, except the score bar and the result, which are HTML.

### Pitch and players

![The pitch](images/comp-pitch.jpg)

![Players, ball and goal](images/comp-players.jpg)

Units are the game's own: 10 units are one metre, and the pitch is 1050 × 680.

| Element | Specification |
|---|---|
| Floor (Lit glass) | Dark frosted slabs of 75 × 85 units, with grip dots every 7.5 units that pick up light from the lines, ball and players |
| Markings | Cyan `.10, .80, 1` inside a white boundary `.66, .82, .88` (shader values) |
| Goals | Outline and net in the defending team's colour |
| Players | Rings of radius 15 with a mark for the direction they face. The user's own player has a white centre and an outer ring |
| Ball | Radius 10, white with dark patches. It rolls as it moves and leaves a faint trail |
| View | At least 1560 × 980 units, scaled to fit the window |

### Crowd

![Seats in the three tiers](images/comp-crowd.jpg)

Square seats run Conway's Game of Life, one cell per seat. The attacking side gradually takes seats from the other.

| Setting | Value |
|---|---|
| Seats around the ground | 284 |
| Rows | 4, then 5, then a third tier with 6 lit rows and 9 that fade to black |
| Colours | Mostly orange and cyan. About one seat in six uses white, amber, blue or deep orange |
| Time between generations | 0.23 s |
| Goal reaction | At least 6.5 s, longer for a more important goal |
| Other side's seats in the scorers' colour | 2 s, then a return over 2.1 s |

Excitement follows the score, the goal target and the clock. It is highest when scores are level, in the last minutes, and at match point. An equaliser causes the largest reaction, and extending a safe lead the smallest. Shots, near misses and quiet spells have their own reactions.

All values are in [crowdSettings.ts](source/match/crowdSettings.ts) and [crowdMood.ts](source/match/crowdMood.ts).

### Score bar and end of the match

![The score bar](images/comp-scorebar.jpg)

- The score bar is plain text over the crowd, with a soft dark shade behind the letters. It has the room name on the left, the score, clock and goal target in the centre, and the exits on the right. The room name is hidden under 60 rem wide.
- The clock turns bold white for the last 30 seconds.
- At the end, "Orange wins", "Blue wins" or "Draw" appears over the half of the pitch without the ball. The pitch dims and the winners' colour spreads around the stands.
- This lasts 5 seconds for a win and 3.5 for a draw, and the results page follows. Space, Enter or a click skips it after the first second. No hint is shown.

### Using the scene

```ts
const scene = new MatchScene(viewport);   // adds its canvas to this element
scene.ok;                                 // false when WebGL 2 is not available
scene.update(dt, snapshot, playerId);     // once per frame
scene.goal("RED", snapshot);              // the snapshot already includes the goal
scene.finish("RED", true);                // the winner or null, and whether a goal decided it
scene.destroy();
```

A snapshot holds the positions, score, clock and phase. The format is `MatchSnapshot` in [sizes.ts](source/match/sizes.ts), and `snapshotOf` in [starter/match.html](starter/match.html) builds one. The scene smooths movement between snapshots, supports up to six players, and lowers its resolution when frames take longer than about 26 ms. The pitch sizes are in `sizes.ts` and are also written into the shaders, so change both together. When `ok` is false, the game uses a simpler PixiJS drawing, which this library does not include.

To replace the floor, edit `glass()` in [floor.glsl](source/match/shaders/floor.glsl). To replace the crowd, edit `stands()` in [crowd.glsl](source/match/shaders/crowd.glsl).
