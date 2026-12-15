// Twin Atelier — a spot-the-difference game (Node 22, standard library only).
//
// Four pairs of code-drawn paintings (Dawn Harbour Market, The Clockmaker's
// Library, Moonlit Greenhouse, Festival Platform), each hiding 6–7 quiet
// differences. The game is this directory's game/ folder: one static
// index.html a desktop browser loads offline — no library, no assets, no
// network request; its scenes, markers and sounds are all generated in code.
//
// This program hands the entry in, exactly as the kit's starter does: it
// copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with buildDossier from
// the vendored make.fun library (vendor/makefun-game.ts, copied unchanged).
// Before copying it checks the pieces the gate will check — game/index.html
// present, 3–4 screenshots, none over the size cap — so a broken entry
// fails here, loudly, instead of in the grader.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; more than 993 entries in game/, 48 MiB of game
// files, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Pre-flight: the same shape the gate demands, checked before any copying.
const indexHtml = join(here, 'game', 'index.html');
if (!existsSync(indexHtml) || !statSync(indexHtml).isFile()) {
  fail('game/index.html is missing (the page a browser opens, at game/\'s root)');
}
const shotsDir = join(here, 'screenshots');
if (!existsSync(shotsDir)) fail('screenshots/ is missing (3 or 4 PNG/JPEG renders, first by name the cover)');
const shots = readdirSync(shotsDir)
  .filter((name) => !name.startsWith('.') && statSync(join(shotsDir, name)).isFile())
  .sort();
if (shots.length < 3 || shots.length > caps.screenshots!.max) {
  fail(`screenshots/ holds ${shots.length} image(s); the gate wants 3 or 4`);
}
for (const name of shots) {
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > caps.screenshots!.max_bytes) {
    fail(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots!.max_bytes})`);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(
    `Twin Atelier handed in to ${out}: game/index.html (${statSync(indexHtml).size} bytes), ` +
      `${shots.length} screenshots (${shots.join(', ')}), dossier.json (${Buffer.byteLength(dossier)} bytes)`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  process.exitCode = 1;
}
