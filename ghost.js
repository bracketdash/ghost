/* Ghost: the rules, and the words. Works in a page (window.Ghost) and in Node.

   Two players take turns adding a letter to the end of the same string. It must always be the
   start of a real word, and whoever finishes one (of 4 letters or more, or 3 if you like) loses
   the round and takes a letter of G-H-O-S-T. Five letters and you're a ghost: you've lost.

   A state is { s, f, g, w }: the letters so far, who started the round, how many letters of GHOST
   each player has, and who won the round (0 while it's going). */
(function (root) {
  "use strict";

  const Words = root.AnnaGram || require("anna-gram");
  const WIN = 1000;
  const GHOST = "GHOST";
  const LONGEST = 28;
  const LETTERS = [..."abcdefghijklmnopqrstuvwxyz"];
  const other = (player) => 3 - player;

  let shortest = 4; // the fewest letters a word needs to count

  /* ---------- the words ----------
     Each list is in alphabetical order, so the words that start with some letters are all together:
     from one place in the list to another. */

  let lists = null;

  /** all: every word. common: the ones people use. everyday: the ones everybody knows. */
  function load() {
    if (lists) return lists;
    const rude = Words.isRude || (() => false); // swearing never counts as a word here
    const all = Words.list("enable").filter((w) => w.length >= 3 && !rude(w)).sort();
    const known = new Set(all);
    const ranked = Words.list("common").filter((w) => known.has(w));
    lists = {
      all: { words: all, seen: new Map() },
      common: { words: ranked.slice().sort(), seen: new Map() },
      everyday: { words: ranked.slice(0, 8000).sort(), seen: new Map() },
      known,
      rank: new Map(ranked.map((w, i) => [w, i])),
    };
    return lists;
  }

  /** The place of the first word that isn't before `text`. */
  function find(words, text, lo = 0, hi = words.length) {
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (words[mid] < text) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  /** The words in a list that start with `s`, as [first place, the place after the last]. */
  function span(words, s) {
    const lo = find(words, s);
    return [lo, find(words, s + "{", lo)]; // ("{" comes just after "z")
  }

  /** The letters that can come next: some word in the list goes on that way. */
  function lettersAfter(s, list = "all") {
    const { words, seen } = load()[list];
    const key = shortest + s;
    let out = seen.get(key);
    if (out) return out;
    out = [];
    let [at, end] = span(words, s);
    while (at < end) {
      const c = words[at][s.length];
      if (c === undefined) { at++; continue; } // the word `s` itself
      const after = find(words, s + c + "{", at, end);
      let counts = s.length + 1 >= shortest;
      for (let i = at; !counts && i < after; i++) counts = words[i].length >= shortest;
      if (counts) out.push(c);
      at = after;
    }
    seen.set(key, out);
    return out;
  }

  /** Is this a word that ends the round? */
  const isWord = (s) => s.length >= shortest && load().known.has(s);

  /** The words these letters could still become: how many, and a few of the best known. */
  function couldBe(s, most = 3) {
    const { all, rank } = load();
    const [lo, hi] = span(all.words, s);
    const list = all.words.slice(lo, hi).filter((w) => w.length >= shortest && w !== s);
    const place = (w) => (rank.has(w) ? rank.get(w) : 1e6 + w.length);
    return { count: list.length, words: list.sort((a, b) => place(a) - place(b)).slice(0, most) };
  }

  /* ---------- the rules ---------- */

  const initialState = () => ({ s: "", f: 1, g: [0, 0], w: 0 });
  const isRoundOver = (state) => state.w !== 0;

  /** Who has won the whole game: 1, 2, or 0 if it's still going. */
  const champion = (state) => (state.g[0] >= GHOST.length ? 2 : state.g[1] >= GHOST.length ? 1 : 0);

  const getMoves = (state, list) => (state.w ? [] : lettersAfter(state.s, list));

  function getNextState(state, player, letter) {
    const s = state.s + letter, w = isWord(s) ? other(player) : 0;
    return { state: { s, f: state.f, g: w ? state.g.map((n, i) => n + (i === player - 1 ? 1 : 0)) : state.g, w }, player: other(player) };
  }

  /** The next round: whoever didn't start the last one starts this one. */
  const nextRound = (state) => ({ state: { s: "", f: other(state.f), g: state.g, w: 0 }, player: other(state.f) });

  const getStateScore = (state, player, movesRemaining) => (state.w === player ? WIN + movesRemaining : 0);

  /** Does a state make sense: letters some word starts with, and scores to match? */
  function isValid(state) {
    return !!state && typeof state.s === "string" && /^[a-z]*$/.test(state.s) && state.s.length <= LONGEST &&
      (state.f === 1 || state.f === 2) && [0, 1, 2].includes(state.w) &&
      Array.isArray(state.g) && state.g.length === 2 && state.g.every((n) => Number.isInteger(n) && n >= 0 && n <= GHOST.length) &&
      (state.w ? isWord(state.s) : (state.s === "" || lettersAfter(state.s).length > 0) && !isWord(state.s));
  }

  const api = {
    WIN, GHOST, LETTERS, other, load, lettersAfter, isWord, couldBe,
    initialState, isRoundOver, champion, getMoves, getNextState, nextRound, getStateScore, isValid,
    get shortest() { return shortest; },
    set shortest(n) { shortest = n === 3 ? 3 : 4; },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Ghost = api;
})(typeof window !== "undefined" ? window : this);
