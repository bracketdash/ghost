// Run with: npm test, or node tests/ghost.test.js
"use strict";
const G = require("../ghost.js");
const MinnieMax = require("minnie-max");
const Words = require("anna-gram");
const { check, eq, done } = require("./check.js").suite();

const all = Words.list("enable");
const at = (s, more = {}) => ({ ...G.initialState(), s, ...more });

/* ---------- the letters that can come next, against a plain look through the list ---------- */
for (const n of [4, 3]) {
  G.shortest = n;
  const words = all.filter((w) => w.length >= n && !Words.isRude(w));
  const plain = (s) => [...new Set(words.filter((w) => w.startsWith(s) && w.length > s.length).map((w) => w[s.length]))].sort().join("");
  const starts = ["", "q", "gh", "zy", "hous", "house", "xy", "syzyg", "qq", ...Array.from({ length: 60 }, (_, i) => words[(i * 2741) % words.length].slice(0, 1 + (i % 6)))];
  const bad = starts.filter((s) => G.lettersAfter(s).join("") !== plain(s));
  check(`the next letters match the list, counting words of ${n}`, !bad.length, bad);
}
G.shortest = 4;
check("the shorter lists only have words from the full one", ["everyday", "common"].every((x) => G.load()[x].words.every((w) => G.load().known.has(w))));
check("no rude word is in the list", !G.load().all.words.some(Words.isRude));
check("the words shown are never rude", G.LETTERS.every((c) => !G.couldBe(c, 50).words.some(Words.isRude)));
eq("what the letters could be", G.couldBe("ghos").words.slice(0, 2), ["ghost", "ghosts"]);

/* ---------- the rules ---------- */
eq("a word of 3 letters doesn't count", G.getNextState(at("ca"), 1, "t").state, at("cat"));
eq("finishing a word loses the round and takes a letter", G.getNextState(at("hous", { g: [2, 1] }), 1, "e"), { state: at("house", { g: [3, 1], w: 2 }), player: 2 });
eq("nothing more can be added", G.getMoves(at("house", { w: 2 })), []);
eq("the other player starts the next round", G.nextRound(at("house", { g: [1, 0], w: 2 })), { state: at("", { f: 2, g: [1, 0] }), player: 2 });
eq("five letters and the other player wins the game", [[5, 2], [0, 5], [4, 4]].map((g) => G.champion(at("", { g }))), [2, 1, 0]);
G.shortest = 3;
eq("3 letters can count too", G.getNextState(at("ca"), 1, "t").state.w, 2);
G.shortest = 4;
check("a good save", G.isValid(at("gho")) && G.isValid(at("house", { w: 1, g: [0, 1] })));
check("bad ones", ![null, {}, at("qq"), at("house"), at("gho", { w: 1 }), at("G"), at("gh", { g: [6, 0] }), at("gh", { f: 0 })].some(G.isValid));

/* ---------- MinnieMax against a full search ---------- */
const memo = new Map();
/** Can the player to move win the round? */
function wins(s) {
  if (!memo.has(s)) memo.set(s, G.lettersAfter(s).some((c) => !G.isWord(s + c) && !wins(s + c)));
  return memo.get(s);
}
const rules = {
  initialState: G.initialState(), efforts: { low: 400 }, effort: "low",
  getMoves: ({ state }) => G.getMoves(state),
  getNextState: ({ state, player, move }) => G.getNextState(state, player, move),
  getStateScore: ({ state, player, movesRemaining }) => G.getStateScore(state, player, movesRemaining),
  isGameOver: ({ state }) => G.isRoundOver(state),
  getStateKey: ({ state, player }) => state.s + player,
};
(async () => {
  for (const n of [4, 3]) {
    G.shortest = n;
    memo.clear();
    const engine = new MinnieMax(rules);
    const starts = ["", ...G.LETTERS, "gh", "pre", "ove", "syz", "comp", "unde", "str"].filter((s) => !G.isWord(s));
    let bad = [];
    for (const s of starts) {
      const player = 1 + (s.length % 2), moves = await engine.getScoredMoves(at(s), player);
      const wrong = moves.filter((m) => {
        const { outcome } = MinnieMax.readScore(m, G.WIN);
        return outcome !== (!G.isWord(s + m.move) && !wins(s + m.move) ? "win" : "lose");
      });
      if (wrong.length) bad.push(s);
    }
    check(`counting words of ${n}, MinnieMax knows who wins after every letter, from ${starts.length} starts`, !bad.length, bad);
  }
  done();
})();
