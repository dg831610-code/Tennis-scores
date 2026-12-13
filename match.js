// Tennis scoring, point-by-point stats and the result line. No DOM here, so it runs in the browser
// (as window.TennisMatch) and in Node for the tests (npm test).
(function (root) {
  "use strict";

  // How a point ended. "ace" and "double" only happen on serve; "error" is an unforced error by the
  // player named, so the point goes to the other player.
  const KINDS = ["point", "ace", "winner", "error", "double"];

  function createMatch(player1, player2, setsToWin) {
    return {
      players: [player1, player2],
      setsToWin: setsToWin,
      sets: [], // completed sets: [[games1, games2], ...]
      tiebreaks: [], // per completed set: [points1, points2] when it went to a tiebreak, else null
      games: [0, 0],
      points: [0, 0],
      tiebreak: false,
      server: 0,
      setsWon: [0, 0],
      matchWinner: null,
      log: [], // one entry per point: { won, by, kind, server, bp, tb }
      holds: [0, 0], // service games won by each player as server
      serviceGames: [0, 0],
      startedAt: new Date().toISOString(),
    };
  }

  function clone(s) {
    return JSON.parse(JSON.stringify(s));
  }

  /** Who wins the point when `by` hits this kind of shot. */
  function pointWinner(by, kind) {
    return kind === "error" || kind === "double" ? 1 - by : by;
  }

  function isBreakPoint(s) {
    if (s.tiebreak) return false;
    const r = 1 - s.server;
    return s.points[r] >= 3 && s.points[r] - s.points[s.server] >= 1;
  }

  function winSet(s, player, wasTiebreak) {
    const tb = wasTiebreak ? [s.points[0], s.points[1]] : null;
    if (wasTiebreak) {
      s.games[player]++;
      s.server = 1 - player;
    }
    s.sets.push([s.games[0], s.games[1]]);
    s.tiebreaks.push(tb);
    s.setsWon[player]++;
    s.games = [0, 0];
    s.points = [0, 0];
    s.tiebreak = false;
    if (s.setsWon[player] >= s.setsToWin) s.matchWinner = player;
  }

  function winGame(s, player) {
    const other = 1 - player;
    s.serviceGames[s.server]++;
    if (player === s.server) s.holds[s.server]++;
    s.games[player]++;
    s.points = [0, 0];
    s.server = other;
    if (s.games[player] >= 6 && s.games[player] - s.games[other] >= 2) {
      winSet(s, player, false);
    } else if (s.games[player] === 6 && s.games[other] === 6) {
      s.tiebreak = true;
    }
  }

  /**
   * Plays one point and returns the new state (the old one is left as it was, for Undo).
   * `by` is the player who hit the shot that ended it; for a plain "point" it's the winner.
   */
  function playPoint(prev, by, kind) {
    if (prev.matchWinner !== null) return prev;
    if (!KINDS.includes(kind)) kind = "point";
    // An ace or a double fault can only come from the server.
    if ((kind === "ace" || kind === "double") && by !== prev.server) kind = kind === "ace" ? "winner" : "error";
    const s = clone(prev);
    const won = pointWinner(by, kind);
    s.log.push({ won: won, by: by, kind: kind, server: s.server, bp: isBreakPoint(s), tb: s.tiebreak });
    const other = 1 - won;
    s.points[won]++;
    if (s.tiebreak) {
      if (s.points[won] >= 7 && s.points[won] - s.points[other] >= 2) winSet(s, won, true);
    } else if (s.points[won] >= 4 && s.points[won] - s.points[other] >= 2) {
      winGame(s, won);
    }
    if (s.matchWinner !== null) s.finishedAt = new Date().toISOString();
    return s;
  }

  function longestRun(log, player) {
    let best = 0;
    let run = 0;
    for (const p of log) {
      run = p.won === player ? run + 1 : 0;
      if (run > best) best = run;
    }
    return best;
  }

  /** Per-player numbers for the stats table: [player1, player2]. */
  function computeStats(s) {
    return [0, 1].map((p) => {
      const o = 1 - p;
      const count = (f) => s.log.filter(f).length;
      const servePts = count((x) => x.server === p);
      return {
        pointsWon: count((x) => x.won === p),
        aces: count((x) => x.by === p && x.kind === "ace"),
        doubleFaults: count((x) => x.by === p && x.kind === "double"),
        winners: count((x) => x.by === p && x.kind === "winner"),
        unforcedErrors: count((x) => x.by === p && x.kind === "error"),
        servePointsWon: count((x) => x.server === p && x.won === p),
        servePoints: servePts,
        returnPointsWon: count((x) => x.server === o && x.won === p),
        returnPoints: count((x) => x.server === o),
        breakPointsWon: count((x) => x.bp && x.server === o && x.won === p),
        breakPoints: count((x) => x.bp && x.server === o),
        serviceGamesHeld: s.holds[p],
        serviceGames: s.serviceGames[p],
        longestRun: longestRun(s.log, p),
      };
    });
  }

  /** Set scores from a player's point of view, with tiebreak points in brackets: "7-6(5) 3-6 6-4". */
  function scoreLine(s, from) {
    const p = from === undefined ? 0 : from;
    const parts = s.sets.map((set, i) => {
      const tb = s.tiebreaks[i];
      return set[p] + "-" + set[1 - p] + (tb ? "(" + Math.min(tb[0], tb[1]) + ")" : "");
    });
    if (s.matchWinner === null && (s.games[0] || s.games[1] || s.points[0] || s.points[1])) {
      parts.push(s.games[p] + "-" + s.games[1 - p]);
    }
    return parts.join(" ");
  }

  /** The one line people share: "Ann def. Bob 6-4 7-6(5)" or "Ann vs Bob, in progress 6-4 2-1". */
  function resultText(s) {
    if (s.matchWinner === null) {
      return s.players[0] + " vs " + s.players[1] + ", in progress: " + (scoreLine(s, 0) || "0-0");
    }
    const w = s.matchWinner;
    return s.players[w] + " def. " + s.players[1 - w] + " " + scoreLine(s, w);
  }

  /** What a finished match keeps in the history list. */
  function summarize(s) {
    return {
      id: s.startedAt + "-" + Math.random().toString(36).slice(2, 8),
      players: s.players.slice(),
      setsToWin: s.setsToWin,
      sets: clone(s.sets),
      tiebreaks: clone(s.tiebreaks),
      matchWinner: s.matchWinner,
      startedAt: s.startedAt,
      finishedAt: s.finishedAt || new Date().toISOString(),
      stats: computeStats(s),
      result: resultText(s),
    };
  }

  const api = { KINDS, createMatch, playPoint, computeStats, scoreLine, resultText, summarize, isBreakPoint };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TennisMatch = api;
})(typeof window !== "undefined" ? window : globalThis);
