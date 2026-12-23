const D = window.DotsBoxes;
const STORAGE_KEY = "dotsandboxeshelper";
const SIZE = 2 * D.W + 1; // the board's grid: 7 × 7 dots, lines and boxes
const COLOR_CLASS = { r: "ps-dot--red", b: "ps-dot--blue" };

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const tallyEl = document.getElementById("tally");
const hintEl = document.getElementById("hint");
const undoEl = document.getElementById("undo");
const turnEl = document.getElementById("switch-turn");
const editEl = document.getElementById("edit");
const clearEl = document.getElementById("clear");

let scores = null;   // every move with its score, best first, for the position shown
let cells = [];      // the grid, row by row: { el, kind: "dot" | "line" | "box", n }

/* ---------- the position ---------- */

const current = (minnie) => {
  const { state, player } = minnie.getState();
  return { state: D.normalize(state), player: player === 2 ? 2 : 1 };
};

/** What the board shows: the game, or the board being edited. */
const shown = (minnie) => (minnie.editing ? { state: D.stateFor(minnie.editing.state.l, minnie.editing.state.o), player: minnie.editing.player } : current(minnie));

/* ---------- the keyboard ---------- */

// Arrow keys go to the next place that can be used, and the keyboard keeps its place when one turns off.
const keys = Playset.grid.keys(boardEl, { cells: () => cells.map((cell) => cell.el), cols: SIZE });

/* ---------- drawing ---------- */

/** The grid square at row r, column c: a dot, a line (and which), or a box (and which). */
function cellAt(r, c) {
  if (r % 2 === 0 && c % 2 === 0) return { kind: "dot" };
  if (r % 2 === 0) return { kind: "line", n: D.across(r / 2, (c - 1) / 2), dir: "across" };
  if (c % 2 === 0) return { kind: "line", n: D.down((r - 1) / 2, c / 2), dir: "down" };
  return { kind: "box", n: ((r - 1) / 2) * D.W + (c - 1) / 2 };
}

function buildBoard() {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cell = cellAt(r, c);
      let el;
      if (cell.kind === "dot") {
        el = document.createElement("span");
        el.className = "dot";
      } else {
        el = document.createElement("button");
        el.type = "button";
        el.className = "ps-plain " + cell.kind + (cell.dir ? " " + cell.dir : "");
        el.dataset.n = cell.n;
        el.dataset.kind = cell.kind;
      }
      boardEl.appendChild(el);
      cells.push({ ...cell, el });
    }
  }
}

/** Where a line runs, for people who can't see it: "Line across, dot row 1, from dot 1 to dot 2". */
function lineName(n) {
  if (n < D.ACROSS) {
    const r = Math.floor(n / D.W), c = n % D.W;
    return `Line across, dot row ${r + 1}, from dot ${c + 1} to dot ${c + 2}`;
  }
  const k = n - D.ACROSS, r = Math.floor(k / (D.W + 1)), c = k % (D.W + 1);
  return `Line down, dot column ${c + 1}, from dot ${r + 1} to dot ${r + 2}`;
}

function render(minnie) {
  const { state, player } = shown(minnie);
  const s = D.symbolOf(player);
  const over = D.isOver(state);
  const winner = D.winner(state);
  const aiTurn = minnie.isAiTurn(); // MinnieMax is choosing its own move
  const best = !minnie.editing && !over && scores ? scores[0].move : -1;

  const last = new Set(minnie.editing ? [] : D.lastMoves(minnie.history));

  for (const cell of cells) {
    const { el, kind, n } = cell;
    if (kind === "line") {
      const drawn = state.l[n] === "1";
      el.classList.toggle("drawn", drawn);
      el.classList.toggle("last", last.has(n));
      el.classList.toggle("is-suggested", n === best);
      const playable = !over && !aiTurn && !drawn;
      el.disabled = !minnie.editing && (over || aiTurn);
      el.tabIndex = minnie.editing || playable ? 0 : -1;
      el.setAttribute("aria-disabled", String(!minnie.editing && !playable));
      el.setAttribute("aria-label", lineName(n) + (drawn ? ", drawn" : "") + (last.has(n) ? ", last turn" : "") + (n === best ? ", best move" : "") + (minnie.editing ? ", tap to " + (drawn ? "erase" : "draw") : ""));
    } else if (kind === "box") {
      const owner = state.o[n];
      el.className = "ps-plain box" + (owner !== "." ? " " + owner : "") + (over && owner !== winner ? " dim" : "");
      el.innerHTML = owner !== "." ? `<span class="ps-dot ${COLOR_CLASS[owner]}"></span>` : "";
      // Only a finished box can be changed, and only while editing.
      const changeable = !!minnie.editing && owner !== ".";
      el.disabled = !changeable;
      el.tabIndex = changeable ? 0 : -1;
      const r = Math.floor(n / D.W) + 1, c = (n % D.W) + 1;
      el.setAttribute("aria-label", `Box, row ${r}, column ${c}: ` + (owner === "." ? "not finished" : D.NAMES[owner] + "'s") + (changeable ? ", tap to change" : ""));
    }
  }

  boardEl.classList.toggle("over", over);
  boardEl.classList.toggle("editing", !!minnie.editing);

  const red = D.count(state.o, "r"), blue = D.count(state.o, "b");
  tallyEl.textContent = `Red ${red} · Blue ${blue}`;
  statusEl.classList.toggle("is-over", over);
  if (over) statusEl.textContent = `${D.NAMES[winner]} wins, ${Math.max(red, blue)} to ${Math.min(red, blue)}!`;
  else statusEl.innerHTML = `<span class="ps-dot ${COLOR_CLASS[s]}"></span>${D.NAMES[s]} to move`;

  hintEl.textContent = hintText(minnie, state, player, over, !minnie.shouldShowBestMove(), aiTurn);
  undoEl.disabled = !minnie.canUndo();
  turnEl.textContent = D.NAMES[D.symbolOf(D.other(player))] + "'s turn instead";
  turnEl.disabled = aiTurn;
  editEl.textContent = minnie.editing ? "Done" : "Edit board";
  editEl.disabled = aiTurn;
  editEl.classList.toggle("ps-btn--primary", !!minnie.editing);
  clearEl.hidden = !minnie.editing;
  keys.keep();
}

function hintText(minnie, state, player, over, playing, aiTurn) {
  if (minnie.editing) return "Tap a line to draw or erase it, and tap a finished box to change whose it is. Tap Done when the board matches yours.";
  if (over) return "Undo a move, edit the board or start a new game.";
  const me = D.NAMES[D.symbolOf(player)];
  const them = D.NAMES[D.symbolOf(D.other(player))];
  if (aiTurn) return `MinnieMax is choosing ${me}'s move…`;
  if (playing) return "Your move: tap the gap between two dots to draw a line. Finish a box to take it and go again.";
  if (!scores) return "Thinking…";
  const { move, depth } = scores[0];
  // Finishing a box earns another turn, unless that was the last line.
  const boxes = D.finishes(state.l, move);
  const last = D.isOver(D.getNextState(state, player, move).state);
  const again = boxes && !last ? ` It finishes ${boxes === 2 ? "two boxes" : "a box"}, so ${me} goes again.` : "";
  const { outcome } = MinnieMax.readScore(scores[0], D.WIN);
  if (outcome === "win") return `${me} can force a win: draw the highlighted line.` + again;
  if (outcome === "lose") return `${them} can force a win from here. The highlighted line holds out longest.` + again;
  return `Best move, looking ${depth === 1 ? "1 move" : `${depth} moves`} ahead: the highlighted line.` + again;
}

/* ---------- thinking ---------- */

function think(minnie) {
  scores = null;
  render(minnie);
  minnie.getSuggestions().then((moves) => {
    if (!moves) return; // nothing to show, or the board has changed since
    scores = moves;
    render(minnie);
  });
}

/* ---------- moves and tools ---------- */

function play(minnie, line) {
  if (minnie.editing || minnie.isAiTurn()) return;
  const { state, player } = current(minnie);
  if (D.isOver(state) || state.l[line] !== "0") return;
  const next = D.getNextState(state, player, line);
  minnie.pushState(next.state, next.player); // onChange thinks about the new board
}

/** Editing: a line is drawn or erased; a finished box changes hands. */
function editCell(minnie, kind, n) {
  if (kind === "line") {
    minnie.editing.state.l = minnie.editing.state.l.slice(0, n) + (minnie.editing.state.l[n] === "1" ? "0" : "1") + minnie.editing.state.l.slice(n + 1);
  } else if (minnie.editing.state.o[n] !== ".") {
    minnie.editing.state.o = minnie.editing.state.o.slice(0, n) + (minnie.editing.state.o[n] === "r" ? "b" : "r") + minnie.editing.state.o.slice(n + 1);
  }
  ({ o: minnie.editing.state.o } = D.stateFor(minnie.editing.state.l, minnie.editing.state.o)); // a newly finished box is red's until changed
  render(minnie);
}

/** Keep the edited board as a new step, so Undo brings back the old one. */
function stopEditing(minnie) {
  const { l, o } = minnie.editing.state;
  minnie.stopEditing(D.stateFor(l, o));
}

buildBoard();

new MinnieMax({
  el: document.querySelector(".minniemax"),
  localStorageKey: STORAGE_KEY,
  initialState: D.initialState(),
  getMoves: ({ state }) => D.getMoves(state),
  getNextState: ({ state, player, move }) => D.getNextState(state, player, move),
  getStateScore: ({ state, player, movesRemaining }) => D.getStateScore(state, player, movesRemaining),
  isGameOver: ({ state }) => D.isOver(state),
  getStateKey: ({ state, player }) => state.l + state.o + player,
  isValidState: ({ state }) => {
    const fixed = D.normalize(state);
    return !!state && fixed.l === state.l && fixed.o === state.o;
  },
  onChange: ({ minnie }) => think(minnie),
  onReady: ({ minnie }) => {
    boardEl.addEventListener("click", (e) => {
      const el = e.target.closest(".line, .box");
      if (!el) return;
      const n = Number(el.dataset.n);
      if (minnie.editing) editCell(minnie, el.dataset.kind, n);
      else if (el.dataset.kind === "line") play(minnie, n);
    });
    undoEl.addEventListener("click", () => minnie.undo());
    turnEl.addEventListener("click", () => minnie.switchTurn());
    editEl.addEventListener("click", () => (minnie.editing ? stopEditing(minnie) : minnie.startEditing()));
    clearEl.addEventListener("click", () => {
      if (!minnie.editing) return;
      minnie.editing.state.l = "0".repeat(D.LINES);
      minnie.editing.state.o = ".".repeat(D.BOXES);
      render(minnie);
    });
    window.DotsBoxesApp = {
      minnie, play,
      get scores() { return scores; },
      get editing() { return !!minnie.editing; },
    };
  },
});
