// Scoring, stats and the result line (match.js). Run: npm test (Node 18+, no install).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const M = require("../match.js");

const play = (s, seq) => seq.reduce((st, [by, kind]) => M.playPoint(st, by, kind || "point"), s);
const game = (p) => [[p], [p], [p], [p]];

test("a love game, then aces and double faults count for the right player", () => {
  let s = M.createMatch("Ann", "Bob", 2);
  s = play(s, game(0)); // Ann serves and holds
  assert.deepEqual(s.games, [1, 0]);
  assert.equal(s.server, 1);
  s = play(s, [[1, "ace"], [1, "double"], [0, "ace"]]); // Ann can't ace on Bob's serve: it becomes a winner
  const [ann, bob] = M.computeStats(s);
  assert.equal(bob.aces, 1);
  assert.equal(bob.doubleFaults, 1);
  assert.equal(ann.winners, 1);
  assert.equal(ann.aces, 0);
  assert.deepEqual(s.points, [2, 1]);
});

test("break points and holds", () => {
  let s = M.createMatch("Ann", "Bob", 2);
  // Ann serves; Bob gets to 0-40 and breaks on the first break point.
  s = play(s, [[1], [1]]);
  assert.equal(M.isBreakPoint(s), false);
  s = play(s, [[1]]);
  assert.equal(M.isBreakPoint(s), true);
  s = play(s, [[1, "winner"]]);
  const [ann, bob] = M.computeStats(s);
  assert.deepEqual([bob.breakPointsWon, bob.breakPoints], [1, 1]);
  assert.deepEqual([ann.serviceGamesHeld, ann.serviceGames], [0, 1]);
  assert.equal(bob.longestRun, 4);
});

test("a tiebreak set shows its points, and the result reads from the winner's side", () => {
  let s = M.createMatch("Ann", "Bob", 2);
  for (let i = 0; i < 6; i++) s = play(s, [...game(0), ...game(1)]); // 6-6
  assert.equal(s.tiebreak, true);
  s = play(s, [[1], [1], [1], [1], [1], [0], [0], [0], [0], [0], [0], [0]]); // Ann 7-5
  assert.deepEqual(s.sets[0], [7, 6]);
  assert.deepEqual(s.tiebreaks[0], [7, 5]);
  for (let i = 0; i < 6; i++) s = play(s, game(1)); // Bob 6-0
  for (let i = 0; i < 6; i++) s = play(s, game(0)); // Ann 6-0
  assert.equal(s.matchWinner, 0);
  assert.equal(M.resultText(s), "Ann def. Bob 7-6(5) 0-6 6-0");
  assert.equal(M.scoreLine(s, 1), "6-7(5) 6-0 0-6");
  const h = M.summarize(s);
  assert.equal(h.result, "Ann def. Bob 7-6(5) 0-6 6-0");
  assert.equal(h.stats[0].pointsWon + h.stats[1].pointsWon, s.log.length);
});

test("an unfinished match says so, and a finished one takes no more points", () => {
  let s = M.createMatch("Ann", "Bob", 1);
  s = play(s, [...game(0), [1]]);
  assert.equal(M.resultText(s), "Ann vs Bob, in progress: 1-0");
  for (let i = 0; i < 5; i++) s = play(s, game(0));
  s = play(s, [[0], [0], [0], [0]]);
  assert.equal(s.matchWinner, 0);
  assert.equal(M.playPoint(s, 1, "point"), s);
});
