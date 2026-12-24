# The Ball Game: pages

Every page, with its layout and the reason for it. The components named here are described in [COMPONENTS.md](COMPONENTS.md).

Source paths are relative to `client/src/` in the game at commit `218a1cc`. Screenshots are 1280 × 720 windows with sample data. `main.ts` opens the pages: it closes the current one, then mounts the next.

| Page | Ball | Layout | `view` | Source |
|---|---|---|---|---|
| [Sign in](#sign-in) | Left | `beside("left")` | `loose` | `auth/AuthUI.ts` |
| [Create an account](#create-an-account) | Middle | `frame` | `loose` | `auth/AuthUI.ts` |
| [Set up your player](#set-up-your-player) | Middle | `frame` | `loose` | `auth/ProfileSetupUI.ts` |
| [Forgot password](#forgot-password) | Right | `beside("right")` | `loose` | `auth/AuthUI.ts` |
| [Check your email](#check-your-email) | Above | `beside("above")` | `loose` | `auth/AuthUI.ts` |
| [Main menu](#main-menu) | Middle | `frame` | `home` | `dashboard/DashboardUI.ts` |
| [Create a room](#create-a-room) | Right | `beside("right")` | `create` | `rooms/RoomActionsPanel.ts` |
| [Join a room](#join-a-room) | Left | `beside("left")` | `join` | `rooms/RoomActionsPanel.ts` |
| [Lobby](#lobby) | Middle | `frame` | `lobby` | `lobby/RoomLobbyUI.ts` |
| [Match](#match) | None | full window | None | `render/match/`, `main.ts` |
| [Results](#results) | Middle | `frame` | `score` | `matches/MatchResultsUI.ts` |
| [Match history](#match-history) | Left | own grid | `history` | `matches/MatchHistoryPanel.ts` |
| [Match details](#match-details) | Left | `beside("left")` | `score` | `matches/MatchDetailUI.ts` |

The "Set a new password" page has the same layout as creating an account, with one field on each side. It is in `auth/AuthUI.ts`.

## Flow

```
Sign in ─┬─ Create an account ── Check your email ── Sign in ── Set up your player ─┐
         ├─ Forgot password ── Set a new password ── Sign in                        │
         └─ Main menu ◄─────────────────────────────────────────────────────────────┘
              ├─ Create a room ─┐
              ├─ Join a room ───┴─ Lobby ── Match ── Results ── Main menu
              ├─ Match history ── Match details
              └─ Sign out
```

Escape goes back from the account, room, history and details pages. In the lobby, the match and the results, leaving is always a visible button.

## Sign in

![Sign in](images/tbg-signin.jpg)

The ball is on the left and the form on the right, so the page opens with the game's main image and one short task. The title is larger than on other pages (3 rem) because it is the game's name. The two secondary actions share one row under the main button.

**States:** Wrong details, unverified email (calm message with "Send the email again"), signing in.

## Create an account

![Create an account](images/tbg-signup.jpg)

The ball is in the middle, with identity fields on the left and password fields on the right. Splitting the fields keeps five of them within the window. The ball is smaller here to give them room.

**States:** Field errors appear above the main button.

This page is being revised in the game. The screenshot shows it at `218a1cc`.

## Set up your player

![Set up your player](images/tbg-setup.jpg)

One field on each side of the ball, with Save below. The page appears after sign-in when the account has no player yet.

**States:** Username taken, saving.

This page is being revised in the game. The screenshot shows it at `218a1cc`.

## Forgot password

![Forgot password](images/tbg-forgot-password.jpg)

The mirror image of signing in, so that it reads as a side step from it. After sending, the form is replaced by a confirmation in the same place.

**States:** Link sent, link expired.

## Check your email

![Check your email](images/tbg-verify-email.jpg)

There is nothing to compare or fill in, so the ball sits above a short centred message. The text area keeps a fixed height, so the ball does not move when a message appears.

**States:** Link failed (asks for the email address again), email sent again.

## Main menu

![Main menu](images/tbg-home.jpg)

The ball is the hub, with two items on each side. It turns to the selected item and lights that panel. There is no help text and no marker besides brightness.

**States:** Signing out.

## Create a room

![Create a room](images/tbg-create.jpg)

The form is on the left and the ball on the right. The ball shows the chosen team size as raised orange and blue panels, so the option has a visible result.

**States:** Name taken, creating.

## Join a room

![Join a room](images/tbg-join.jpg)

The mirror image of creating a room, which makes the two pages easy to tell apart. A panel rises for each letter typed.

**States:** Wrong room name or password (one message for both), room full, match already started.

## Lobby

![Lobby](images/tbg-lobby.jpg)

A team on each side of the ball, and one ball panel for each place. The match settings are in the lower corners, and the main actions are in the lower centre with one line that states what the match is waiting for. Only the host sees the options and "Start match". Other players see the chosen values.

**States:** Open place, not ready, ready, reconnecting, team full, connection lost.

## Match

![Match](images/tbg-match.jpg)

Seen from directly above, so distances and angles read correctly. The pitch and the crowd fill the window. The score bar is over the crowd above the pitch and never covers play. The score and clock are in the centre, with the exits on the right.

**States:** A goal and the end of the match, shown below. Without WebGL 2, a simpler PixiJS drawing.

| A goal: the crowd and the markings take the scoring team's colour | End of the match |
|---|---|
| ![](images/tbg-match-goal.jpg) | ![](images/tbg-match-end.jpg) |

These pictures come from the demo match in [starter/match.html](starter/match.html), drawn by the game's own scene code.

## Results

![Results](images/tbg-results.jpg)

The same arrangement as the lobby: orange left, blue right. The score is the largest text, and the ball has one panel for each goal. The heading gives the player's own result in the win or loss colour.

**States:** Won, lost, draw, abandoned, result still being saved.

## Match history

![Match history](images/tbg-history.jpg)

The list curves round the ball, which turns to the selected match in the colour of the player's team. Each row has the result, the player's own score first, the opponents and the date.

**States:** Loading, no matches yet, could not load, loading older matches.

## Match details

![Match details](images/tbg-details.jpg)

The ball stays exactly where it was in the history, so opening a match feels like a closer look at the same list. Both teams are side by side, above a timeline of the match.

**States:** Loading, could not load, still being played.
