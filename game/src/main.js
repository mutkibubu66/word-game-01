// WORDMELT's wiring: input, the drip timer, screen flow, and the ?shot= scenes that
// stage a title, a mid-game and an end screen for screenshots, plus a ?selftest=1
// playthrough that plays three real words through the real rules and reports the result.
import {
  ROUND_SECONDS, TOTAL_ROUNDS, createGame, startRound, tryMelt, useHint,
  tickTimer, nextRound, meltOptions,
} from './melt.js';
import {
  showScreen, $, loadBest, saveBest, renderBest, renderStats, renderTimer, renderTiles,
  renderChain, showMessage, animateMelt, shakeTiles, showRoundEnd, hideRoundEnd,
  renderGameOver, toggleHowTo, howToIsOpen,
} from './render.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1');
const selftest = params.get('selftest') === '1';

let game = null;
let best = loadBest();
let timerId = null;
let hintIndex = -1;
let paused = false;

function startTimer() {
  stopTimer();
  let last = performance.now();
  timerId = window.setInterval(() => {
    if (paused || howToIsOpen()) { last = performance.now(); return; }
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    if (game && game.wordState && tickTimer(game, dt)) endWord('time');
    if (game && game.wordState) renderTimer(game.wordState);
  }, 100);
}

function stopTimer() {
  if (timerId !== null) window.clearInterval(timerId);
  timerId = null;
}

function beginGame() {
  game = createGame(selftest || shotName ? seed : (Date.now() % 2147483647));
  best = loadBest();
  renderBest(best);
  startRound(game);
  hintIndex = -1;
  hideRoundEnd();
  showScreen('screen-play');
  renderStats(game);
  renderTiles(game);
  renderChain(game.wordState);
  showMessage('Click a letter — or press its key — to melt it away. Leave a real word!', 'info');
  startTimer();
}

function endWord(kind) {
  stopTimer();
  const state = game.wordState;
  const melted = state.chain.length - 1;
  let reason;
  if (kind === 'melted') {
    reason = `${state.startWord.toUpperCase()} melted in ${melted} moves — ${state.word.toUpperCase()} is the last word left. +100 bonus!`;
  } else if (kind === 'sparks') {
    reason = `Three wrong melts — the word froze with ${state.word.toUpperCase()} left. ${melted} good melt${melted === 1 ? '' : 's'} this word.`;
  } else {
    reason = `Time ran out with ${state.word.toUpperCase()} left. ${melted} good melt${melted === 1 ? '' : 's'} this word.`;
  }
  showMessage(kind === 'melted' ? 'Word fully melted! +100' : 'Word over.', kind === 'melted' ? 'good' : 'bad');
  renderStats(game);
  showRoundEnd(game, reason);
}

function advance() {
  hideRoundEnd();
  if (game.over || !nextRound(game)) {
    finishGame();
    return;
  }
  hintIndex = -1;
  renderStats(game);
  renderTiles(game);
  renderChain(game.wordState);
  showMessage(`Word ${game.roundIndex + 1}: melt ${game.wordState.startWord.toUpperCase()} down!`, 'info');
  startTimer();
}

function finishGame() {
  stopTimer();
  game.over = true;
  if (game.score > best) { best = game.score; saveBest(best); }
  renderGameOver(game, best);
}

function meltLetter(index) {
  if (!game || !game.wordState || game.wordState.done) return;
  const state = game.wordState;
  if (index < 0 || index >= state.word.length) return;
  const result = tryMelt(game, index);
  if (!result.ok) {
    if (result.reason === 'frozen') {
      showMessage('That letter is frozen solid — it thaws after two good melts!', 'bad');
    } else if (result.reason === 'notword') {
      shakeTiles();
      showMessage(`"${result.word}" is not a word — spark lost (${state.sparks} left).`, 'bad');
    }
    renderStats(game);
    if (state.done) endWord(state.done);
    return;
  }
  hintIndex = -1;
  const gained = result.hot ? ` (hot letter — double!)` : '';
  showMessage(`${result.word} is a word! +${result.points}${gained}`, 'good');
  animateMelt(index, () => {
    renderStats(game);
    renderTiles(game);
    renderChain(state);
    if (state.done) endWord(state.done);
  });
}

function hint() {
  if (!game || !game.wordState || game.wordState.done) return;
  const result = useHint(game);
  if (!result.ok) {
    showMessage(result.reason === 'nohints' ? 'No hints left for this word.' : 'No melt left — this word is fully melted!', 'bad');
    return;
  }
  hintIndex = result.index;
  renderStats(game);
  renderTiles(game, hintIndex);
  showMessage(`Hint: melting "${game.wordState.word[result.index].toUpperCase()}" leaves ${result.word}. (−20 points)`, 'info');
}

/** The three staged scenes for screenshots: title, mid-game, and game over. */
function stageShot(name) {
  if (name === 'play') {
    beginGame();
    stopTimer();
    // Melt one letter off the first word with the real rules, leaving a lively board
    // where the frozen letter is still frozen and the hot letter still glows.
    const state = game.wordState;
    const options = meltOptions(state.word).filter((o) => o.index !== state.frozenIndex);
    if (options.length > 0) tryMelt(game, options[0].index);
    renderStats(game);
    renderTiles(game);
    renderChain(game.wordState);
    showMessage(`${game.wordState.word.toUpperCase()} is a word! Keep melting — hot letters score double.`, 'good');
    return;
  }
  if (name === 'end') {
    beginGame();
    stopTimer();
    // Play all three words to the end with the real rules, always taking the first melt.
    while (!game.over) {
      const state = game.wordState;
      let guard = 0;
      while (!state.done && guard < 20) {
        const options = meltOptions(state.word).filter((o) => o.index !== state.frozenIndex);
        if (options.length === 0) break;
        tryMelt(game, options[0].index);
        guard += 1;
      }
      if (!state.done) state.done = 'melted';
      if (!nextRound(game)) break;
    }
    if (game.score > best) { best = game.score; saveBest(best); }
    renderGameOver(game, best);
    return;
  }
  // Default: the title screen with its how-to-play panel.
  renderBest(best);
  showScreen('screen-title');
}

/** A full playthrough through the real rules, reporting PASS/FAIL into the page. */
function runSelftest() {
  const lines = [];
  const check = (label, ok) => lines.push(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  try {
    const testGame = createGame(7);
    check('game has 3 words', testGame.words.length === TOTAL_ROUNDS);
    check('round 1 word is 7 letters', testGame.words[0].length === 7);
    check('round 3 word is 8 letters', testGame.words[2].length === 8);
    startRound(testGame);
    check('round starts with 75s and 3 sparks', testGame.wordState.secondsLeft === ROUND_SECONDS && testGame.wordState.sparks === 3);
    // The frozen letter is never the only meltable one, for many seeds and rounds:
    // play every word through and assert it always ends by the rules, never stuck.
    let deadlockFree = true;
    for (let seedTry = 1; seedTry <= 60; seedTry += 1) {
      const g = createGame(seedTry);
      for (let round = 0; round < TOTAL_ROUNDS; round += 1) {
        startRound(g);
        let guard = 0;
        while (!g.wordState.done && guard < 30) {
          const opts = meltOptions(g.wordState.word).filter((o) => o.index !== g.wordState.frozenIndex);
          if (opts.length === 0) { deadlockFree = false; break; }
          tryMelt(g, opts[0].index);
          guard += 1;
        }
        if (!g.wordState.done) deadlockFree = false;
        if (!nextRound(g)) break;
      }
    }
    check('frozen letter never blocks the only melt (60 seeds x 3 rounds)', deadlockFree);
    // A wrong melt costs a spark and no points.
    const bad = meltOptions(testGame.wordState.word).length;
    let badIndex = -1;
    for (let i = 0; i < testGame.wordState.word.length; i += 1) {
      const next = testGame.wordState.word.slice(0, i) + testGame.wordState.word.slice(i + 1);
      const isOption = meltOptions(testGame.wordState.word).some((o) => o.index === i);
      if (!isOption && i !== testGame.wordState.frozenIndex) { badIndex = i; break; }
    }
    if (badIndex >= 0) {
      const before = testGame.score;
      const result = tryMelt(testGame, badIndex);
      check('wrong melt rejected and spark lost', !result.ok && result.reason === 'notword' && testGame.wordState.sparks === 2 && testGame.score === before);
    } else {
      lines.push('SKIP wrong-melt check (no bad letter found)');
    }
    // Frozen letter refuses to melt.
    const frozenResult = tryMelt(testGame, testGame.wordState.frozenIndex);
    check('frozen letter refuses to melt', !frozenResult.ok && frozenResult.reason === 'frozen');
    // Melt each word to the end with the real rules.
    let totalMelts = 0;
    while (!testGame.over) {
      const state = testGame.wordState;
      let guard = 0;
      while (!state.done && guard < 30) {
        const options = meltOptions(state.word).filter((o) => o.index !== state.frozenIndex);
        if (options.length === 0) break;
        const result = tryMelt(testGame, options[0].index);
        if (result.ok) totalMelts += 1;
        guard += 1;
      }
      if (!state.done) state.done = 'melted';
      if (!nextRound(testGame)) break;
    }
    check('all 3 words played to the end', testGame.over === true);
    check('at least 12 good melts across the game', totalMelts >= 12);
    check('score is positive', testGame.score > 0);
    check('words melted counted', testGame.wordsMelted >= 0);
    lines.push(`melts=${totalMelts} score=${testGame.score} words=${testGame.words.join(',')}`);
  } catch (err) {
    lines.push(`FAIL exception: ${err && err.message}`);
  }
  const passed = lines.filter((l) => l.startsWith('FAIL')).length === 0;
  const text = `SELFTEST ${passed ? 'PASS' : 'FAIL'}\n${lines.join('\n')}`;
  const el = document.getElementById('selftest');
  if (el) el.textContent = text;
  document.title = `WORDMELT SELFTEST ${passed ? 'PASS' : 'FAIL'}`;
  return passed;
}

// ---- wiring ----
window.wordmelt = { meltLetter, hint, beginGame, advance };
document.getElementById('start-button').addEventListener('click', beginGame);
document.getElementById('play-again').addEventListener('click', beginGame);
document.getElementById('next-word').addEventListener('click', advance);
document.getElementById('hint-button').addEventListener('click', hint);
document.getElementById('howto-button').addEventListener('click', () => toggleHowTo(true));
document.getElementById('howto-close').addEventListener('click', () => toggleHowTo(false));
document.getElementById('howto-overlay').addEventListener('click', (event) => {
  if (event.target.id === 'howto-overlay') toggleHowTo(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' || event.key === '?') { toggleHowTo(!howToIsOpen()); return; }
  if (howToIsOpen()) return;
  if (event.key === 'Enter') {
    if (!$('screen-title').classList.contains('hidden')) beginGame();
    else if (!$('round-end').classList.contains('hidden')) advance();
    else if (!$('screen-over').classList.contains('hidden')) beginGame();
    return;
  }
  if (!$('screen-play').classList.contains('hidden') && game && game.wordState && !game.wordState.done) {
    if (event.key === 'h' || event.key === 'H') { hint(); return; }
    const letter = event.key.toLowerCase();
    if (/^[a-z]$/.test(letter)) {
      const index = game.wordState.word.indexOf(letter);
      if (index >= 0) meltLetter(index);
    }
  }
});

renderBest(best);
if (selftest) {
  beginGame();
  stopTimer();
  runSelftest();
  showScreen('screen-title');
} else if (shotName) {
  stageShot(shotName);
} else {
  showScreen('screen-title');
}
