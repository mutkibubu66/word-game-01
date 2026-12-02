// WORDMELT rules: melt a word by removing one letter at a time, always leaving a real word.
// Each round hands you a long word; every melt must leave a word in the dictionary.
// A frozen letter cannot be removed until two good melts thaw it; a hot letter scores double when melted.
import { WORDS } from './words.js';

export const ROUND_SECONDS = 75;
export const TIME_BONUS_SECONDS = 5;
export const SPARKS_PER_WORD = 3;
export const HINTS_PER_WORD = 3;
export const HINT_COST = 20;
export const FULL_MELT_BONUS = 100;
export const TOTAL_ROUNDS = 3;

/** Start words verified (by /tmp/melt-solver.mjs) to melt all the way down to 2 letters. */
export const SEVEN_LETTER_WORDS = ['blowing', 'bowling', 'crowing', 'flowing', 'glowing', 'plaster', 'showing', 'snowing', 'staring'];
export const EIGHT_LETTER_WORDS = ['starling', 'starting'];

/** Small seeded random number generator, so screenshots and tests replay exactly. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every index whose removal leaves a real word: [{ index, next }]. */
export function meltOptions(word) {
  const options = [];
  for (let index = 0; index < word.length; index += 1) {
    const next = word.slice(0, index) + word.slice(index + 1);
    if (WORDS.has(next)) options.push({ index, next });
  }
  return options;
}

/** A fresh game: three words, round 1 and 2 from the 7-letter pool, round 3 from the 8-letter pool. */
export function createGame(seed) {
  const rng = makeRng(seed);
  const pick = (pool, used) => {
    const free = pool.filter((word) => !used.includes(word));
    return free[Math.floor(rng() * free.length)];
  };
  const words = [];
  words.push(pick(SEVEN_LETTER_WORDS, words));
  words.push(pick(SEVEN_LETTER_WORDS, words));
  words.push(pick(EIGHT_LETTER_WORDS, words));
  return {
    rng,
    words,
    roundIndex: 0,
    score: 0,
    wordsMelted: 0,
    longestChain: 0,
    wordState: null,
    over: false,
  };
}

/** Begin the game's current round: fresh sparks, timer, one frozen and one hot letter. */
export function startRound(game) {
  const startWord = game.words[game.roundIndex];
  const rng = game.rng;
  // The frozen letter must never be the only meltable one, or the word would be
  // unwinnable before it thaws (it thaws after two good melts): when a word has a
  // single valid melt, freeze any letter but that one.
  const options = meltOptions(startWord);
  const freezable = [...Array(startWord.length).keys()].filter(
    (i) => options.length > 1 || !options.some((o) => o.index === i),
  );
  const frozenIndex = freezable[Math.floor(rng() * freezable.length)];
  let hotIndex = Math.floor(rng() * startWord.length);
  if (hotIndex === frozenIndex) hotIndex = (hotIndex + 1) % startWord.length;
  game.wordState = {
    startWord,
    word: startWord,
    chain: [startWord],
    sparks: SPARKS_PER_WORD,
    hintsLeft: HINTS_PER_WORD,
    secondsLeft: ROUND_SECONDS,
    frozenIndex,
    hotIndex,
    done: null,
    melts: 0,
  };
  return game.wordState;
}

/**
 * Try to melt away the letter at `index`. Returns what happened so the screen can say it:
 * { ok, reason, word, points, hot, done }. A valid melt scores 10 per letter left, doubled
 * when the melted letter was hot; a wrong melt costs a spark; three lost sparks end the word.
 */
export function tryMelt(game, index) {
  const state = game.wordState;
  if (!state || state.done) return { ok: false, reason: 'done' };
  if (index === state.frozenIndex) return { ok: false, reason: 'frozen' };
  const next = state.word.slice(0, index) + state.word.slice(index + 1);
  if (!WORDS.has(next)) {
    state.sparks -= 1;
    if (state.sparks <= 0) state.done = 'sparks';
    return { ok: false, reason: 'notword', word: next.toUpperCase(), sparks: state.sparks };
  }
  const wasHot = index === state.hotIndex;
  let points = 10 * next.length;
  if (wasHot) points *= 2;
  game.score += points;
  state.word = next;
  state.chain.push(next);
  state.melts += 1;
  state.secondsLeft = Math.min(99, state.secondsLeft + TIME_BONUS_SECONDS);
  // The frozen letter keeps its place when a letter before it melts away.
  if (state.frozenIndex >= 0 && index < state.frozenIndex) state.frozenIndex -= 1;
  // It thaws after two good melts — or at once when it is the only letter left
  // that can melt, so the word can never freeze with no move to make. A new hot
  // letter is picked after each melt.
  if (state.frozenIndex >= 0) {
    const options = meltOptions(next);
    if (state.melts >= 2 || options.every((option) => option.index === state.frozenIndex)) state.frozenIndex = -1;
  }
  state.hotIndex = next.length > 0 ? Math.floor(game.rng() * next.length) : -1;
  game.longestChain = Math.max(game.longestChain, state.chain.length);
  if (next.length <= 2 || meltOptions(next).length === 0) {
    state.done = 'melted';
    game.score += FULL_MELT_BONUS;
    game.wordsMelted += 1;
  }
  return { ok: true, reason: 'melt', word: next.toUpperCase(), points, hot: wasHot, done: state.done };
}

/** Spend a hint: points off, one removable letter named. Returns { ok, index, reason }. */
export function useHint(game) {
  const state = game.wordState;
  if (!state || state.done) return { ok: false, reason: 'done' };
  if (state.hintsLeft <= 0) return { ok: false, reason: 'nohints' };
  const options = meltOptions(state.word).filter((option) => option.index !== state.frozenIndex);
  if (options.length === 0) return { ok: false, reason: 'nomelt' };
  state.hintsLeft -= 1;
  game.score = Math.max(0, game.score - HINT_COST);
  const pick = options[Math.floor(game.rng() * options.length)];
  return { ok: true, index: pick.index, word: pick.next.toUpperCase() };
}

/** Tick the drip timer down by `dt` seconds; returns true when time runs out this tick. */
export function tickTimer(game, dt) {
  const state = game.wordState;
  if (!state || state.done) return false;
  state.secondsLeft -= dt;
  if (state.secondsLeft <= 0) {
    state.secondsLeft = 0;
    state.done = 'time';
    return true;
  }
  return false;
}

/** Move to the next word, or end the game when the last word is done. Returns false at game over. */
export function nextRound(game) {
  if (game.roundIndex + 1 >= TOTAL_ROUNDS) {
    game.over = true;
    return false;
  }
  game.roundIndex += 1;
  startRound(game);
  return true;
}
