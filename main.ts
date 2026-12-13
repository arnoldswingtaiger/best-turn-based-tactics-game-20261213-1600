// Thornwall Tactics — packaging step for the make.fun entry.
//
// The playable part is the static site under game/ plus the four
// screenshots/ renders. This program stages both folders into the
// output directory and asks the vendored dossier builder to summarise
// them into dossier.json for the judge. It runs on Node 22 with only
// the standard library, and its output is byte-for-byte repeatable:
// nothing here depends on the clock, the network, or randomness.
//
// Local trial run:
//   MAKEFUN_OUTPUT_DIR=/tmp/thornwall-out node main.ts

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const foldersToStage = ['game', 'screenshots'];
for (const folder of foldersToStage) {
  const from = path.join(repoRoot, folder);
  const to = path.join(destination, folder);
  fs.mkdirSync(to, { recursive: true });
  if (fs.existsSync(from)) {
    fs.cpSync(from, to, { recursive: true, force: true });
  }
}

const dossierLimits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierText = buildDossier(destination, dossierLimits);
  fs.writeFileSync(path.join(destination, 'dossier.json'), dossierText);
  console.log(`Thornwall Tactics dossier staged in ${destination}`);
} catch (problem) {
  if (problem instanceof DossierError) {
    console.error(`dossier build refused: ${problem.message}`);
    process.exitCode = 1;
  } else {
    throw problem;
  }
}
