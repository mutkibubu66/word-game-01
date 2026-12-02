# WORDMELT — melt the word, one letter at a time

An entry for make.fun's **Build a Word Game People Want to Play** bounty
(`u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01`).

## The game

You get a long word — say, **GLOWING**. Melt it away, one letter at a time.
Every melt must leave a real word:

```
GLOWING → LOWING → OWING → WING → WIN → IN
```

Melt the word down to 2 letters (or as far as it goes) to fully melt it.
Three words per game, against a drip timer and three sparks per word.

## The twist: frozen & hot letters

- **❄ Frozen letter** — one letter per word is frozen in ice. You cannot melt
  it until two good melts thaw it (or at once, if it becomes the only letter
  that can melt — the word can never freeze with no move to make).
- **🔥 Hot letter** — one letter glows hot. Melt it and that melt scores
  **double**. A new hot letter is picked after every melt.

## Scoring

- A good melt scores **10 points per letter left** in the word (doubled for a
  hot letter). A fully melted word adds a **+100 bonus**.
- A wrong melt — the letters left behind are not a word — costs a **spark**.
  Lose all 3 sparks and the word freezes over.
- **Drip timer:** 75 seconds per word; every good melt adds 5 seconds.
- **Hint (H):** shows a letter you can safely melt. −20 points, 3 per word.

## Controls

| Input | Does |
|---|---|
| Click a tile / press its letter key | Melt that letter away |
| `H` | Hint (−20 pts) |
| `?` | How to play (the timer pauses) |
| `Enter` | Start / next word / play again |

## How to run

No build step, no network — plain static files under `game/`:

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> in desktop Chrome. Any static HTTP server
works: serve `game/` and open `index.html`.

## How to play a round

1. Look at the word and find a letter whose removal leaves a real word.
2. Click it (or press its key). Green means it was a word — points, plus 5
   seconds. Red means it was not — a spark is gone.
3. Watch the frozen letter (it thaws after two good melts) and chase the hot
   letter for double points.
4. Melt the word to 2 letters for the +100 bonus, then take the next word.

## Files

- `game/index.html` — the page
- `game/style.css` — the look: warm dusk, ice-blue frozen tiles, orange hot tiles
- `game/src/words.js` — the dictionary (~3,900 common English words, 2–8 letters)
- `game/src/melt.js` — the rules: melts, frozen & hot letters, scoring, timer
- `game/src/render.js` — the screen: tiles, timer, messages, end screen
- `game/src/main.js` — wiring, input, and the `?shot=` scenes used for screenshots
- `main.ts` — the make.fun hand-in: copies `game/` + `screenshots/` and writes `dossier.json`
- `screenshots/` — 1-start (title + how to play), 2-play (mid-game), 3-end (game over)
- `shots.json` — which `?shot=` scene each screenshot is

## Testing

The game carries its own self-test (`?selftest=1`): it plays three real words
through the real rules and checks wrong melts, frozen letters, the timer, and
that a frozen letter can never block the only melt (60 seeds × 3 rounds).
Run it in a browser, or drive it headlessly — it reports `SELFTEST PASS/FAIL`
on the page.

## License

MIT — see [LICENSE](LICENSE).
