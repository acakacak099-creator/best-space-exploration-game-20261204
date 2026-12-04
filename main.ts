// main.ts — VOIDLIGHT EXPEDITION: hand the game in.
// Copies game/ and screenshots/ to the output directory and writes the
// dossier with buildDossier from the kit's vendor/makefun-game.ts, unchanged.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repo = process.cwd();
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(repo, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(repo, 'screenshots'), join(out, 'screenshots'), { recursive: true });
const dossierPath = join(out, 'dossier.json');
writeFileSync(
  dossierPath,
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  }),
);
// Say what was handed in, so a local run shows its result at a glance.
console.log(`VOIDLIGHT EXPEDITION -> ${out} (dossier ${dossierPath})`);
