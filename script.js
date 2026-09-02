(function () {
  "use strict";

  const GAME_POINT_LABELS = ["0", "15", "30", "40"];

  /** @type {any} */
  let state = null;

  const setupScreen = document.getElementById("setup-screen");
  const matchScreen = document.getElementById("match-screen");
  const setupForm = document.getElementById("setup-form");
  const player1NameInput = document.getElementById("player1-name");
  const player2NameInput = document.getElementById("player2-name");

  const scoreTable = document.getElementById("score-table");
  const player1Row = document.getElementById("player1-row");
  const player2Row = document.getElementById("player2-row");

  const statusBanner = document.getElementById("status-banner");
  const pointBtn1 = document.getElementById("point-player1");
  const pointBtn2 = document.getElementById("point-player2");
  const pointBtn1Name = document.getElementById("point-player1-name");
  const pointBtn2Name = document.getElementById("point-player2-name");
  const undoBtn = document.getElementById("undo-btn");
  const newMatchBtn = document.getElementById("new-match-btn");

  function createInitialState(player1, player2, setsToWin) {
    return {
      players: [player1, player2],
      setsToWin: setsToWin,
      sets: [], // completed sets: [[games1, games2], ...]
      games: [0, 0], // games in the current set
      points: [0, 0], // points in the current game (or points in the current tiebreak)
      tiebreak: false,
      server: 0,
      setsWon: [0, 0],
      matchWinner: null,
    };
  }

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  let history = [];

  function saveHistory() {
    history.push(cloneState(state));
    undoBtn.disabled = false;
  }

  function undo() {
    if (history.length === 0) return;
    state = history.pop();
    undoBtn.disabled = history.length === 0;
    render();
  }

  function winGame(player) {
    const other = 1 - player;
    state.games[player]++;
    state.points = [0, 0];
    state.server = other;

    if (state.games[player] >= 6 && state.games[player] - state.games[other] >= 2) {
      winSet(player, false);
    } else if (state.games[player] === 6 && state.games[other] === 6) {
      state.tiebreak = true;
      state.points = [0, 0];
    }
  }

  function winSet(player, wasTiebreak) {
    if (wasTiebreak) {
      state.games[player]++;
      state.server = 1 - player;
    }
    state.sets.push([state.games[0], state.games[1]]);
    state.setsWon[player]++;
    state.games = [0, 0];
    state.points = [0, 0];
    state.tiebreak = false;

    if (state.setsWon[player] >= state.setsToWin) {
      state.matchWinner = player;
    }
  }

  function awardPoint(player) {
    if (!state || state.matchWinner !== null) return;
    saveHistory();

    const other = 1 - player;
    state.points[player]++;

    if (state.tiebreak) {
      if (state.points[player] >= 7 && state.points[player] - state.points[other] >= 2) {
        winSet(player, true);
      }
    } else {
      if (state.points[player] >= 4 && state.points[player] - state.points[other] >= 2) {
        winGame(player);
      }
    }

    render();
  }

  function pointsDisplay(player) {
    if (state.tiebreak) {
      return String(state.points[player]);
    }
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

  function render() {
    if (!state) return;

    const matchOver = state.matchWinner !== null;
    const setColumns = state.sets.length + (matchOver ? 0 : 1);

    // Header
    const thead = scoreTable.querySelector("thead tr");
    thead.innerHTML = "";
    thead.appendChild(el("th", { className: "name-col" }));
    for (let i = 0; i < setColumns; i++) {
      thead.appendChild(el("th", { text: "Set " + (i + 1) }));
    }
    thead.appendChild(el("th", { text: matchOver ? "Final Game" : "Current Game" }));

    // Body rows
    [player1Row, player2Row].forEach((row, player) => {
      row.innerHTML = "";
      row.classList.toggle("serving", !matchOver && state.server === player);
      row.classList.toggle("winner", matchOver && state.matchWinner === player);

      const nameCell = el("td", { className: "name-col", text: state.players[player] });
      row.appendChild(nameCell);

      state.sets.forEach((setScore) => {
        row.appendChild(
          el("td", { className: "set-score completed", text: String(setScore[player]) })
        );
      });

      if (!matchOver) {
        row.appendChild(el("td", { className: "set-score", text: String(state.games[player]) }));
      }

      const gameCell = el("td", { className: "current-game-score" });
      gameCell.textContent = matchOver ? "—" : pointsDisplay(player);
      row.appendChild(gameCell);
    });

    // Status banner
    statusBanner.classList.remove("hidden", "match-over");
    if (matchOver) {
      statusBanner.textContent = `🏆 ${state.players[state.matchWinner]} wins the match!`;
      statusBanner.classList.add("match-over");
    } else if (state.tiebreak) {
      statusBanner.textContent = "Tiebreak!";
    } else {
      statusBanner.classList.add("hidden");
    }

    // Controls
    pointBtn1Name.textContent = state.players[0];
    pointBtn2Name.textContent = state.players[1];
    pointBtn1.disabled = matchOver;
    pointBtn2.disabled = matchOver;
    undoBtn.disabled = history.length === 0;
  }

  function startMatch(player1, player2, format) {
    const setsToWin = format === "5" ? 3 : 2;
    state = createInitialState(player1 || "Player 1", player2 || "Player 2", setsToWin);
    history = [];
    setupScreen.classList.add("hidden");
    matchScreen.classList.remove("hidden");
    render();
  }

  function backToSetup() {
    state = null;
    history = [];
    setupForm.reset();
    matchScreen.classList.add("hidden");
    setupScreen.classList.remove("hidden");
  }

  setupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const format = setupForm.querySelector('input[name="format"]:checked').value;
    startMatch(player1NameInput.value.trim(), player2NameInput.value.trim(), format);
  });

  pointBtn1.addEventListener("click", () => awardPoint(0));
  pointBtn2.addEventListener("click", () => awardPoint(1));
  undoBtn.addEventListener("click", undo);
  newMatchBtn.addEventListener("click", () => {
    if (state && state.matchWinner === null) {
      const confirmed = window.confirm("End the current match and start a new one?");
      if (!confirmed) return;
    }
    backToSetup();
  });
})();
