# Tennis Score Tracker

A simple, dependency-free web app for tracking a tennis match's score live — points, games, sets, deuce/advantage, and tiebreaks.

## Usage

Open `index.html` in a browser (or serve the folder with any static file server). No build step or install required.

1. Enter the two players' names and pick best of 3 or best of 5 sets, then **Start Match**.
2. Tap **Point** under a player's name each time they win a point. The scoreboard updates automatically:
   - Game score follows standard tennis rules (0, 15, 30, 40, Deuce, Advantage).
   - A set is won at 6 games with a 2-game lead, or via a tiebreak at 6-6 (first to 7 points, win by 2).
   - The match ends once a player wins enough sets for the chosen format.
3. Use **Undo** to revert the last point if you tap the wrong button.
4. Use **New Match** to start over with new players/format.

## Files

- `index.html` — page structure
- `style.css` — styling
- `script.js` — scoring logic and rendering
