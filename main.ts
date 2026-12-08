// Senja Kickoff — the hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a browser
// and play; `node serve.ts` serves it on http://localhost:8080). This program
// hands the entry in: it copies game/ and screenshots/ from beside this file to
// the output directory and writes dossier.json there with the vendored make.fun
// library (vendor/makefun-game.ts, the kit's copy, unchanged) — the summary the
// judge reads. In the grader the output directory is /output; anywhere else,
// MAKEFUN_OUTPUT_DIR stands in for it:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps for this bounty, so a local run refuses exactly what the
// scorer would refuse: at most 4 screenshots of 256 KiB, at most 993 entries
// and 48 MiB under game/, no path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this local run is
  // where a refusal has to be read: name it and fail loudly.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
