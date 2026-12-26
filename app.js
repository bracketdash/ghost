const G = window.Ghost;
const STORAGE_KEY = "ghost";
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const $ = (id) => document.getElementById(id);
const boardEl = $("board");
const statusEl = $("status");
const ghostsEl = $("ghosts");
const hintEl = $("hint");
const wordsEl = $("words");
const lettersEl = $("letters");
const undoEl = $("undo");
const turnEl = $("switch-turn");
const editEl = $("edit");
const clearEl = $("clear");

G.shortest = Playset.store.read(STORAGE_KEY + "-shortest") === 3 ? 3 : 4;

let scores = null; // every letter with its score, best first, for the round shown
let refused = "";  // the letter just tried that no word goes on with
let onward = 0;    // the timer that starts the next round when MinnieMax plays both sides
let keys = [];

/** The game, or the letters being put in. */
const shown = (minnie) => minnie.editing || minnie.getState();
const name = (player) => `Player ${player}`;
const plural = (n, one) => `${n.toLocaleString()} ${one}${n === 1 ? "" : "s"}`;

/* ---------- drawing ---------- */

function build() {
  for (const row of ROWS) {
    const line = document.createElement("div");
    line.className = "letter-row";
    for (const c of row) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ps-key";
      b.dataset.c = c;
      b.textContent = c.toUpperCase();
      line.appendChild(b);
      keys.push(b);
    }
    lettersEl.appendChild(line);
  }
  const back = document.createElement("button");
  back.type = "button";
  back.className = "ps-key back";
  back.id = "back";
  back.hidden = true;
  back.setAttribute("aria-label", "Take off the last letter");
  back.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 6h11v12H9l-6-6zM12 9.5l5 5M17 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>';
  lettersEl.lastElementChild.appendChild(back);
}

function render(minnie) {
  const { state, player } = shown(minnie);
  const editing = !!minnie.editing, over = !editing && G.isRoundOver(state), champion = G.champion(state);
  const aiTurn = minnie.isAiTurn(); // MinnieMax is choosing its own letter
  const helping = minnie.shouldShowBestMove() && !editing && !over && !aiTurn;
  const best = helping && scores ? scores[0] : null;

  // The letters so far, and a gap for the next. Long words get smaller tiles, so they stay on one line.
  const tiles = [...state.s].map((c, i) => `<span class="ps-tile ${over ? "is-lost" : i === state.s.length - 1 ? "is-filled" : ""}">${c.toUpperCase()}</span>`);
  if (!over) tiles.push('<span class="ps-tile is-gap"></span>');
  boardEl.innerHTML = tiles.join("");
  boardEl.style.setProperty("--ps-tile", `${Math.min(52, Math.floor((344 - (tiles.length - 1) * 5) / tiles.length))}px`);
  boardEl.setAttribute("aria-label", state.s ? `The letters so far: ${[...state.s].join(" ").toUpperCase()}` : "No letters yet");

  ghostsEl.innerHTML = state.g.map((n, i) => `<p class="ghost${!over && player === i + 1 ? " is-turn" : ""}" aria-label="${name(i + 1)} has ${n ? [...G.GHOST.slice(0, n)].join(" ") : "no letters"}"><span>${name(i + 1)}</span><b aria-hidden="true">${[...G.GHOST].map((c, k) => `<i class="${k < n ? "is-got" : ""}">${c}</i>`).join("")}</b></p>`).join("");

  statusEl.classList.toggle("is-over", over);
  statusEl.textContent = champion ? `${name(champion)} wins the game!` : over ? `${name(state.w)} wins the round` : `${name(player)} to add a letter`;
  hintEl.textContent = hintText(minnie, state, player, { editing, over, champion, aiTurn, helping, best });
  const could = helping && state.s ? G.couldBe(state.s) : null;
  wordsEl.textContent = could ? `Could still be ${could.count > could.words.length ? `any of ${plural(could.count, "word")}, such as ` : ""}${could.words.join(", ").toUpperCase()}.` : "";

  keys.forEach((b) => {
    const suggested = !!best && best.move === b.dataset.c;
    b.disabled = over || aiTurn;
    b.classList.toggle("is-suggested", suggested);
    b.setAttribute("aria-label", b.dataset.c.toUpperCase() + (suggested ? ", the best letter" : ""));
  });
  $("back").hidden = !editing;
  $("back").disabled = !state.s;
  lettersEl.hidden = over;
  $("after").hidden = !over || !!champion;

  undoEl.disabled = !minnie.canUndo();
  turnEl.textContent = `${name(G.other(player))}'s turn instead`;
  turnEl.disabled = aiTurn || over;
  editEl.textContent = editing ? "Done" : "Edit letters";
  editEl.disabled = aiTurn || over;
  editEl.classList.toggle("ps-btn--primary", editing);
  clearEl.hidden = !editing;
  $("three").checked = G.shortest === 3;
}

function hintText(minnie, state, player, { editing, over, champion, aiTurn, helping, best }) {
  const them = name(G.other(player));
  if (refused) return `No word starts that way with ${refused.toUpperCase()}.${editing ? "" : " Try another letter."}`;
  if (editing) return "Put in the letters so far, then tap Done.";
  if (champion) return `${state.s.toUpperCase()} is a word, and that's all five letters: ${name(G.other(champion))} is a ghost.`;
  if (over) return `${state.s.toUpperCase()} is a word, so ${name(G.other(state.w))} takes ${G.GHOST[state.g[2 - state.w] - 1] === "H" || G.GHOST[state.g[2 - state.w] - 1] === "O" || G.GHOST[state.g[2 - state.w] - 1] === "S" ? "an" : "a"} ${G.GHOST[state.g[2 - state.w] - 1]}.`;
  if (aiTurn) return `MinnieMax is choosing ${name(player)}'s letter…`;
  if (!helping) return state.s ? `Add a letter, but don't finish a word of ${G.shortest} or more.` : "Start with any letter.";
  if (!best) return "Thinking…";
  const { outcome } = MinnieMax.readScore(best, G.WIN), letter = best.move.toUpperCase();
  if (outcome === "win") return `${name(player)} can force a win: add ${letter}.`;
  if (outcome === "lose") {
    return G.isWord(state.s + best.move) ? `Every letter finishes a word, so ${name(player)} loses this round.` : `${them} can force a win from here. ${letter} holds out longest.`;
  }
  return `Best letter: ${letter}.`;
}

/* ---------- showing a letter arrive ---------- */

/** How many times normal speed to play: the switch in the header (speed.js, shared by all the apps). */
const rate = () => window.AnimationSpeed?.rate() ?? 1;
let seen = null; // the last step drawn, so only a new letter is animated

/** The new letter drops in; a finished word gives a little shiver. Only for a new move, not for Undo, editing or a reload. */
function animate(minnie) {
  const { history } = minnie;
  const now = history[history.length - 1], before = history[history.length - 2];
  minnie.minMoveTime = 900 / rate(); // time to see each letter
  if (now === seen) return; // only a setting changed
  const isNew = !!before && before === seen && now.state.s.length === before.state.s.length + 1;
  seen = now;
  if (!isNew || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const tiles = [...boardEl.children], last = tiles[now.state.s.length - 1];
  last.animate([{ transform: "translateY(-14px)", opacity: 0 }, { transform: "none" }], { duration: 220, easing: "ease-out", fill: "backwards" }).playbackRate = rate();
  if (now.state.w) {
    tiles.forEach((el, i) => {
      el.animate([{ transform: "none" }, { transform: "translateY(-5px)" }, { transform: "translateY(3px)" }, { transform: "none" }], { delay: 260 + i * 45, duration: 380, easing: "ease-in-out" }).playbackRate = rate();
    });
  }
}

/* ---------- playing ---------- */

function think(minnie) {
  scores = null;
  refused = "";
  clearTimeout(onward);
  render(minnie);
  const { state } = minnie.getState();
  // With MinnieMax on both sides, one round follows another.
  if (state.w && !minnie.editing && !G.champion(state) && minnie.p1 !== "manual" && minnie.p2 !== "manual") {
    onward = setTimeout(() => nextRound(minnie), 2600 / rate());
  }
  minnie.getSuggestions().then((moves) => {
    if (!moves) return; // nothing to show, or the letters have changed since
    scores = moves;
    render(minnie);
  });
}

function play(minnie, letter) {
  const { state, player } = shown(minnie);
  if (minnie.isAiTurn() || (!minnie.editing && state.w)) return;
  if (!G.lettersAfter(state.s).includes(letter) || (minnie.editing && G.isWord(state.s + letter))) {
    refused = letter;
    render(minnie);
    return;
  }
  refused = "";
  if (minnie.editing) {
    state.s += letter;
    render(minnie);
    return;
  }
  const next = G.getNextState(state, player, letter);
  minnie.pushState(next.state, next.player); // onChange thinks about the new letters
}

function backspace(minnie) {
  if (!minnie.editing) return;
  minnie.editing.state.s = minnie.editing.state.s.slice(0, -1);
  refused = "";
  render(minnie);
}

function nextRound(minnie) {
  const { state } = minnie.getState();
  if (!state.w || G.champion(state)) return;
  const next = G.nextRound(state);
  minnie.pushState(next.state, next.player);
}

/** The words MinnieMax has in mind when it plays: more of them the harder it tries. */
const KNOWS = { low: ["everyday", "common"], medium: ["common"], high: [] };

function movesFor(minnie, state) {
  // (Not minnie.isAiTurn(), which needs the moves to answer.)
  const side = minnie && !minnie.editing ? minnie[minnie.getState().player === 1 ? "p1" : "p2"] : "manual";
  if (side === "manual") return G.getMoves(state);
  const list = KNOWS[side].find((x) => G.getMoves(state, x).length);
  return Playset.random.shuffle(G.getMoves(state, list).slice()); // so it doesn't start every round the same way
}

build();

new MinnieMax({
  el: document.querySelector(".minniemax"),
  localStorageKey: STORAGE_KEY,
  initialState: G.initialState(),
  getMoves: ({ minnie, state }) => movesFor(minnie, state),
  getNextState: ({ state, player, move }) => G.getNextState(state, player, move),
  getStateScore: ({ state, player, movesRemaining }) => G.getStateScore(state, player, movesRemaining),
  isGameOver: ({ state }) => G.isRoundOver(state),
  getStateKey: ({ state, player }) => state.s + player,
  isValidState: ({ state }) => G.isValid(state),
  onChange: ({ minnie }) => {
    think(minnie);
    animate(minnie);
  },
  onReady: ({ minnie }) => {
    seen = minnie.getState();
    lettersEl.addEventListener("click", (e) => {
      const b = e.target.closest(".ps-key");
      if (!b) return;
      if (b.dataset.c) play(minnie, b.dataset.c); else backspace(minnie);
    });
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea, dialog")) return;
      if (/^[a-z]$/i.test(e.key)) play(minnie, e.key.toLowerCase());
      else if (e.key === "Backspace") backspace(minnie);
    });
    $("next").addEventListener("click", () => nextRound(minnie));
    undoEl.addEventListener("click", () => minnie.undo());
    turnEl.addEventListener("click", () => minnie.switchTurn());
    editEl.addEventListener("click", () => (minnie.editing ? minnie.stopEditing({ ...minnie.editing.state }) : minnie.startEditing()));
    clearEl.addEventListener("click", () => {
      if (!minnie.editing) return;
      minnie.editing.state.s = "";
      refused = "";
      render(minnie);
    });
    $("three").addEventListener("change", (e) => {
      G.shortest = e.target.checked ? 3 : 4;
      Playset.store.write(STORAGE_KEY + "-shortest", G.shortest);
      minnie.newGame(); // the letters so far may be a word now, or not be one any more
    });
    window.GhostApp = {
      minnie, play: (c) => play(minnie, c),
      get scores() { return scores; },
    };
  },
});
