// main.ts — VOIDLIGHT EXPEDITION: hand the game in.
// Copies game/ and screenshots/ to the output directory and writes the
// dossier with buildDossier from the kit's vendor/makefun-game.ts, unchanged.
import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The grader runs `node /bot/main.ts` with cwd / and a read-only /bot:
// resolve the repository from this file's own location, never process.cwd().
const repo = process.env.MAKEFUN_BOT_DIR ?? dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Never remove /output itself (it is a mount point owned by root in the
// grader, and removing it fails with EACCES); clear only the entries
// inside it, then recreate the tree.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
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
// The grader reads /output as a different user: the dossier must be
// world-readable whatever the process umask is (copied game files are
// already 0444 from the read-only repo, dirs 0555).
chmodSync(dossierPath, 0o644);
// Say what was handed in, so a local run shows its result at a glance.
console.log(`VOIDLIGHT EXPEDITION -> ${out} (dossier ${dossierPath})`);
