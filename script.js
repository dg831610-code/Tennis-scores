(function () {
  "use strict";

  // Scoring and stats live in match.js (window.TennisMatch); this file is the page.
  const M = window.TennisMatch;
  const GAME_POINT_LABELS = ["0", "15", "30", "40"];
  const HISTORY_KEY = "tennis.matches";
  const HISTORY_MAX = 100;

  /** @type {any} */
  let state = null;
  let undoStack = [];
  let savedThisMatch = false;

  const $ = (id) => document.getElementById(id);
  const setupScreen = $("setup-screen");
  const matchScreen = $("match-screen");
  const historyScreen = $("history-screen");
  const setupForm = $("setup-form");
  const player1NameInput = $("player1-name");
  const player2NameInput = $("player2-name");

  const scoreTable = $("score-table");
  const player1Row = $("player1-row");
  const player2Row = $("player2-row");

  const statusBanner = $("status-banner");
  const pads = Array.from(document.querySelectorAll(".player-pad"));
  const undoBtn = $("undo-btn");
  const shareBtn = $("share-btn");
  const shareNote = $("share-note");
  const newMatchBtn = $("new-match-btn");
  const statsBody = $("stats-body");
  const historyList = $("history-list");
  const historyEmpty = $("history-empty");

  // ---- Match history (this device only) ----

  function loadHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistoryList(list) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX)));
    } catch (e) {
      // Storage full or blocked (private mode): the match still shows, it just isn't kept.
    }
  }

  function recordFinishedMatch() {
    if (savedThisMatch || !state || state.matchWinner === null) return;
    savedThisMatch = true;
    const list = loadHistory();
    list.unshift(M.summarize(state));
    saveHistoryList(list);
  }

  // ---- Scoring ----

  function play(player, kind) {
    if (!state || state.matchWinner !== null) return;
    undoStack.push(state);
    state = M.playPoint(state, player, kind);
    if (state.matchWinner !== null) recordFinishedMatch();
    render();
  }

  function undo() {
    if (undoStack.length === 0) return;
    const wasOver = state.matchWinner !== null;
    state = undoStack.pop();
    // Undoing the last point of a finished match takes it back out of the history.
    if (wasOver && savedThisMatch) {
      const list = loadHistory();
      if (list.length && list[0].startedAt === state.startedAt) list.shift();
      saveHistoryList(list);
      savedThisMatch = false;
    }
    render();
  }

  function pointsDisplay(player) {
    if (state.tiebreak) return String(state.points[player]);
    const mine = state.points[player];
    const theirs = state.points[1 - player];
    if (mine >= 3 && theirs >= 3) {
      if (mine === theirs) return "40";
      return mine > theirs ? "Ad" : "40";
    }
    return GAME_POINT_LABELS[mine];
  }

  function el(tag, opts) {
    const node = document.createElement(tag);
    if (opts) {
      if (opts.className) node.className = opts.className;
      if (opts.text !== undefined) node.textContent = opts.text;
    }
    return node;
  }

  // ---- Stats table ----

  function pct(won, of) {
    return of ? Math.round((won / of) * 100) + "%" : "–";
  }

  function frac(won, of) {
    return won + "/" + of + (of ? " (" + pct(won, of) + ")" : "");
  }

  function statsTable(players, stats) {
    const rows = [
      ["Points won", (s) => String(s.pointsWon)],
      ["Aces", (s) => String(s.aces)],
      ["Double faults", (s) => String(s.doubleFaults)],
      ["Winners", (s) => String(s.winners)],
      ["Unforced errors", (s) => String(s.unforcedErrors)],
      ["Points won on serve", (s) => frac(s.servePointsWon, s.servePoints)],
      ["Points won returning", (s) => frac(s.returnPointsWon, s.returnPoints)],
      ["Break points won", (s) => s.breakPointsWon + "/" + s.breakPoints],
      ["Service games held", (s) => s.serviceGamesHeld + "/" + s.serviceGames],
      ["Most points in a row", (s) => String(s.longestRun)],
    ];
    const table = el("table", { className: "stats-table" });
    const head = el("tr");
    head.appendChild(el("th"));
    players.forEach((p) => head.appendChild(el("th", { text: p })));
    table.appendChild(head);
    rows.forEach(([label, fmt]) => {
      const tr = el("tr");
      tr.appendChild(el("td", { className: "stat-label", text: label }));
      stats.forEach((s) => tr.appendChild(el("td", { text: fmt(s) })));
      table.appendChild(tr);
    });
    return table;
  }

  function renderStats() {
    statsBody.innerHTML = "";
    if (!state.log.length) {
      statsBody.appendChild(el("p", { className: "muted", text: "Stats fill in as you score points." }));
      return;
    }
    statsBody.appendChild(statsTable(state.players, M.computeStats(state)));
    if (state.log.some((p) => p.kind === "point")) {
      statsBody.appendChild(
        el("p", {
          className: "muted small",
          text: "Points scored with plain Point aren't counted as aces, winners or errors.",
        })
      );
    }
  }

  // ---- Render ----

  function render() {
    if (!state) return;

    const matchOver = state.matchWinner !== null;
    const setColumns = state.sets.length + (matchOver ? 0 : 1);

    const thead = scoreTable.querySelector("thead tr");
    thead.innerHTML = "";
    thead.appendChild(el("th", { className: "name-col" }));
    for (let i = 0; i < setColumns; i++) thead.appendChild(el("th", { text: "Set " + (i + 1) }));
    thead.appendChild(el("th", { text: matchOver ? "Final Game" : "Current Game" }));

    [player1Row, player2Row].forEach((row, player) => {
      row.innerHTML = "";
      row.classList.toggle("serving", !matchOver && state.server === player);
      row.classList.toggle("winner", matchOver && state.matchWinner === player);
      row.appendChild(el("td", { className: "name-col", text: state.players[player] }));

      state.sets.forEach((setScore, i) => {
        const cell = el("td", { className: "set-score completed", text: String(setScore[player]) });
        const tb = state.tiebreaks[i];
        if (tb && tb[player] < tb[1 - player]) {
          cell.appendChild(el("sup", { text: String(tb[player]) }));
        }
        row.appendChild(cell);
      });

      if (!matchOver) {
        row.appendChild(el("td", { className: "set-score", text: String(state.games[player]) }));
      }
      row.appendChild(el("td", { className: "current-game-score", text: matchOver ? "—" : pointsDisplay(player) }));
    });

    statusBanner.classList.remove("hidden", "match-over");
    if (matchOver) {
      statusBanner.textContent = "🏆 " + M.resultText(state);
      statusBanner.classList.add("match-over");
    } else if (state.tiebreak) {
      statusBanner.textContent = "Tiebreak!";
    } else if (M.isBreakPoint(state)) {
      statusBanner.textContent = "Break point";
    } else {
      statusBanner.classList.add("hidden");
    }

    pads.forEach((pad) => {
      const player = Number(pad.dataset.player);
      pad.querySelector(".pad-name").textContent = state.players[player];
      pad.querySelectorAll("button").forEach((b) => {
        const serveOnly = b.dataset.kind === "ace" || b.dataset.kind === "double";
        b.disabled = matchOver || (serveOnly && state.server !== player);
      });
    });
    undoBtn.disabled = undoStack.length === 0;
    shareBtn.textContent = matchOver ? "Share result" : "Share score";
    renderStats();
  }

  // ---- Share ----

  function showShareNote(text) {
    shareNote.textContent = text;
    shareNote.classList.remove("hidden");
    clearTimeout(showShareNote.t);
    showShareNote.t = setTimeout(() => shareNote.classList.add("hidden"), 4000);
  }

  async function shareText(text) {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Tennis result", text: text });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return; // they closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showShareNote("Copied: " + text);
    } catch (e) {
      window.prompt("Copy this result:", text);
    }
  }

  // ---- History screen ----

  function formatDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function renderHistory() {
    const list = loadHistory();
    historyList.innerHTML = "";
    historyEmpty.classList.toggle("hidden", list.length > 0);
    list.forEach((m) => {
      const li = el("li", { className: "history-item" });
      const details = el("details");
      const summary = el("summary");
      summary.appendChild(el("span", { className: "history-result", text: m.result }));
      summary.appendChild(el("span", { className: "muted small", text: formatDate(m.finishedAt) }));
      details.appendChild(summary);
      if (Array.isArray(m.stats) && m.stats.length === 2) details.appendChild(statsTable(m.players, m.stats));
      const actions = el("div", { className: "history-actions" });
      const share = el("button", { className: "secondary", text: "Share" });
      share.addEventListener("click", () => shareText(m.result));
      const del = el("button", { className: "secondary danger", text: "Delete" });
      del.addEventListener("click", () => {
        if (!window.confirm("Delete this match from your history?")) return;
        saveHistoryList(loadHistory().filter((x) => x.id !== m.id));
        renderHistory();
      });
      actions.appendChild(share);
      actions.appendChild(del);
      details.appendChild(actions);
      li.appendChild(details);
      historyList.appendChild(li);
    });
  }

  function showScreen(screen) {
    [setupScreen, matchScreen, historyScreen].forEach((s) => s.classList.toggle("hidden", s !== screen));
  }

  // ---- Setup ----

  function startMatch(player1, player2, format) {
    const setsToWin = format === "5" ? 3 : 2;
    state = M.createMatch(player1 || "Player 1", player2 || "Player 2", setsToWin);
    undoStack = [];
    savedThisMatch = false;
    showScreen(matchScreen);
    render();
  }

  function backToSetup() {
    state = null;
    undoStack = [];
    setupForm.reset();
    showScreen(setupScreen);
  }

  setupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const format = setupForm.querySelector('input[name="format"]:checked').value;
    startMatch(player1NameInput.value.trim(), player2NameInput.value.trim(), format);
  });

  pads.forEach((pad) => {
    const player = Number(pad.dataset.player);
    pad.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => play(player, b.dataset.kind));
    });
  });
  undoBtn.addEventListener("click", undo);
  shareBtn.addEventListener("click", () => state && shareText(M.resultText(state)));
  newMatchBtn.addEventListener("click", () => {
    if (state && state.matchWinner === null && state.log.length) {
      if (!window.confirm("End the current match and start a new one? An unfinished match isn't saved.")) return;
    }
    backToSetup();
  });
  $("history-btn").addEventListener("click", () => {
    renderHistory();
    showScreen(historyScreen);
  });
  $("history-back").addEventListener("click", () => showScreen(setupScreen));
})();
