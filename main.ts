// Starlight Prospector — entrypoint for the make.fun hand-in.
// One job: copy game/ and screenshots/ into the output directory
// and write the dossier buildDossier produces from them, twice the
// same bytes. Standard library only, no network, no build step.
// NOTE: never rmSync the output dir here — the grader sandbox runs
// as uid 65534 and /output's parent is not writable, so rmSync
// throws EACCES and the run fails (exit 1). mkdirSync is enough.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const rootDir = dirname(fileURLToPath(import.meta.url));

const gameDir = join(rootDir, 'game');
const shotsDir = join(rootDir, 'screenshots');

mkdirSync(outDir, { recursive: true });

cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outDir, 'dossier.json'), dossier);
