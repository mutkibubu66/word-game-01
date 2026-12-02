// WORDMELT's screen: draws the title, the word tiles, the drip timer and the end screen
// from the game state, so the rules, controls and twist are always visible while playing.
import { ROUND_SECONDS } from './melt.js';

const $ = (id) => document.getElementById(id);
export { $ };
const SCREENS = ['screen-title', 'screen-play', 'screen-over'];

/** Show exactly one of the three screens. */
export function showScreen(name) {
  for (const screen of SCREENS) $(screen).classList.toggle('hidden', screen !== name);
  $('howto-overlay').classList.add('hidden');
}

/** Best score, kept in the browser so a returning player sees their record. */
export function loadBest() {
  try { return Number(window.localStorage.getItem('wordmelt-best') || 0) || 0; } catch { return 0; }
}
export function saveBest(score) {
  try { window.localStorage.setItem('wordmelt-best', String(score)); } catch { /* private mode: no record kept */ }
}

export function renderBest(best) {
  $('best-score').textContent = String(best);
}

/** The play screen's top bar: round, score, sparks and the drip timer. */
export function renderStats(game) {
  const state = game.wordState;
  $('round-label').innerHTML = `Word <b>${game.roundIndex + 1} of 3</b> &nbsp;·&nbsp; melt <b>${state.startWord.toUpperCase()}</b> down to a 2-letter word`;
  $('score').textContent = String(game.score);
  $('sparks').textContent = '♥'.repeat(Math.max(0, state.sparks)) + '♡'.repeat(Math.max(0, 3 - state.sparks));
  $('hints-left').textContent = String(state.hintsLeft);
  renderTimer(state);
}

export function renderTimer(state) {
  const fraction = Math.max(0, state.secondsLeft / ROUND_SECONDS);
  $('timer-bar').style.width = `${fraction * 100}%`;
  $('timer-text').textContent = `${Math.ceil(state.secondsLeft)}s left — every melt adds 5s`;
  $('timer-wrap').classList.toggle('low', state.secondsLeft <= 15);
}

/** The word as clickable letter tiles, with the frozen and hot letters marked. */
export function renderTiles(game, hintIndex = -1) {
  const state = game.wordState;
  const tiles = $('tiles');
  tiles.innerHTML = '';
  tiles.classList.remove('shake');
  [...state.word].forEach((letter, index) => {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.type = 'button';
    tile.textContent = letter.toUpperCase();
    tile.dataset.index = String(index);
    tile.setAttribute('aria-label', `Melt away the letter ${letter.toUpperCase()}`);
    if (index === state.frozenIndex) {
      tile.classList.add('frozen');
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = '❄ FROZEN';
      tile.appendChild(tag);
    }
    if (index === state.hotIndex) {
      tile.classList.add('hot');
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = '🔥 HOT ×2';
      tile.appendChild(tag);
    }
    if (index === hintIndex) tile.classList.add('hinted');
    tile.addEventListener('click', () => window.wordmelt.meltLetter(index));
    tiles.appendChild(tile);
  });
}

/** The chain of words made so far this round, and the melt count. */
export function renderChain(state) {
  $('chain').innerHTML = `Chain: <b>${state.chain.map((word) => word.toUpperCase()).join(' → ')}</b>`;
}

/** One feedback line under the tiles: green for a good melt, red for a miss. */
export function showMessage(text, kind) {
  const message = $('message');
  message.textContent = text;
  message.className = kind;
}

/** Play the melt animation on a tile, then redraw the word. */
export function animateMelt(index, after) {
  const tile = document.querySelector(`.tile[data-index="${index}"]`);
  if (tile) {
    tile.classList.add('melting');
    window.setTimeout(after, 320);
  } else {
    after();
  }
}

/** Shake the tiles to show a wrong melt. */
export function shakeTiles() {
  const tiles = $('tiles');
  tiles.classList.remove('shake');
  void tiles.offsetWidth;
  tiles.classList.add('shake');
}

/** The round-end banner inside the play screen, with the reason the word ended. */
export function showRoundEnd(game, reasonText) {
  const state = game.wordState;
  const banner = $('round-end');
  banner.classList.remove('hidden');
  $('round-end-title').textContent = state.done === 'melted'
    ? `🎉 ${state.word.toUpperCase()} is fully melted!`
    : `🧊 ${state.startWord.toUpperCase()} froze over.`;
  $('round-end-text').textContent = reasonText;
  $('next-word').textContent = game.roundIndex + 1 >= 3 ? 'See my final score →' : 'Next word →';
}

export function hideRoundEnd() {
  $('round-end').classList.add('hidden');
}

/** The game-over screen: final score, words melted, longest chain, best score. */
export function renderGameOver(game, best) {
  showScreen('screen-over');
  renderBest(best);
  $('final-score').textContent = String(game.score);
  $('final-words').textContent = String(game.wordsMelted);
  $('final-chain-count').textContent = String(game.longestChain);
  $('final-best').textContent = String(best);
  const lines = game.words.map((word, i) => {
    const state = i === game.roundIndex ? game.wordState : null;
    return `Word ${i + 1}: ${word.toUpperCase()}`;
  });
  $('final-chain').textContent = lines.join('  ·  ');
}

/** Open or close the how-to-play overlay (the timer pauses while it is open). */
export function toggleHowTo(open) {
  $('howto-overlay').classList.toggle('hidden', !open);
}

export function howToIsOpen() {
  return !$('howto-overlay').classList.contains('hidden');
}
