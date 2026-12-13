# Tennis Score Tracker

A simple, dependency-free web app for tracking a tennis match's score live — points, games, sets, deuce/advantage, and tiebreaks.

## Usage

Open `index.html` in a browser (or serve the folder with any static file server). No build step or install required.

1. Enter the two players' names and pick best of 3 or best of 5 sets, then **Start Match**.
2. Tap **Point** under a player's name each time they win a point. The scoreboard updates automatically:
   - Game score follows standard tennis rules (0, 15, 30, 40, Deuce, Advantage).
   - A set is won at 6 games with a 2-game lead, or via a tiebreak at 6-6 (first to 7 points, win by 2).
   - The match ends once a player wins enough sets for the chosen format.
3. To keep stats, tap how the point ended instead of plain **Point**: **Ace** or **Winner** under the player who hit it, **Error** (unforced error) or **Double fault** under the player who made it. Ace and Double fault only work for the server.
4. Open **Match stats** for points won, aces, double faults, winners, unforced errors, serve and return points won, break points, holds and the longest run of points.
5. **Share score** / **Share result** opens your phone's share sheet with a line like "Ann def. Bob 6-4 7-6(5)", or copies it where sharing isn't available.
6. Finished matches are saved on this device. **Past matches** on the start screen lists them with their stats, and you can share or delete each one.
7. Use **Undo** to revert the last point if you tap the wrong button (undoing the winning point takes the match back out of the history).
8. Use **New Match** to start over with new players/format.

## Files

- `index.html` — page structure
- `style.css` — styling
- `match.js` — scoring rules, point-by-point stats and the result line (no page code, so it's tested in Node)
- `script.js` — rendering, buttons, share and match history (saved in `localStorage` under `tennis.matches`)
- `test/` — `npm test` runs the scoring and stats tests with Node's built-in runner; nothing to install
