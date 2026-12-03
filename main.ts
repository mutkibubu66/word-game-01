// WORDMELT — entrypoint for the make.fun word-game bounty.
//
// WORDMELT is a small word puzzle: the player is shown a word and melts it
// away one letter at a time, picking letters in an order that keeps the
// remaining letters forming a real word at every step. The playable game
// lives in game/ (a static page, game/index.html plus its scripts, styles
// and assets) and screenshots/ holds three stills of it in play.
//
// This file is only the packager. It gathers game/ and screenshots/ into
// the output directory the bounty expects, then asks the vendored library
// (vendor/makefun-game.ts) to describe everything it just packed as a
// dossier and writes that dossier next to the game as dossier.json.
//
// It runs on Node 22 with the standard library only: no build step, no
// install, no dependencies. Run it from the repository root:
//
//   node main.ts                          # packs into /output
//   MAKEFUN_OUTPUT_DIR=out node main.ts   # packs into ./out instead

import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The folder this file sits in is the repository root, so game/ and
// screenshots/ are always beside it no matter where it is run from.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// The bounty reads its entry from /output; a local run can point the
// packager at another folder with MAKEFUN_OUTPUT_DIR instead.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The bounty's gate caps, as the vendored library documents them: how much
// source text the dossier may carry, how many screenshots and how large
// each may be, and how many files and bytes the game itself may hold.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// The two folders that make up the entry, in the order they are packed.
const entryFolders = ['game', 'screenshots'];

// Start from an empty output directory so a stale file from an earlier
// run can never ride along into the entry by accident. Only the directory's
// contents are removed, never the directory itself: in the grader /output
// is a mounted volume, and removing it fails (the first submission died
// on exactly that: rmSync('/output') threw and the run exited 1).
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

// Copy each entry folder whole, exactly as it stands in the repository.
for (const folder of entryFolders) {
  const from = join(repoRoot, folder);
  const to = join(outputDir, folder);
  cpSync(from, to, { recursive: true });
  console.log(`packed ${folder}/`);
}

// Build the dossier from what was just packed — the library reads the
// copied game/ and screenshots/ back and describes them — and write it
// beside them. The dossier is canonical JSON bytes, so the same entry
// always produces the same file.
const dossier = buildDossier(outputDir, dossierCaps);
const dossierPath = join(outputDir, 'dossier.json');
writeFileSync(dossierPath, dossier);

// A short report of what landed, so a local run can be eyeballed.
const packedBytes = statSync(dossierPath).size;
console.log(`wrote ${dossierPath} (${packedBytes} bytes)`);
console.log(`entry ready in ${outputDir}`);
