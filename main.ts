// GALEANCHOR entrypoint. Preflight-checks the static game and its four
// screenshots, copies them to the output directory, builds the judge
// dossier with the vendored make.fun helper, and prints a short summary.
// Node standard library only — the grader sandbox has nothing else.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const SHOT_MAX_BYTES = 262144;
const DOSSIER_TEXT_MAX = 163840;

function fail(message: string): never {
  console.error(`GALEANCHOR preflight failed: ${message}`);
  process.exit(1);
}

function preflightGame(): { files: number; bytes: number } {
  const indexHtml = join(here, 'game', 'index.html');
  if (!existsSync(indexHtml)) fail('game/index.html is missing');
  let files = 0;
  let bytes = 0;
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else { files++; bytes += statSync(path).size; }
    }
  };
  walk(join(here, 'game'));
  if (files < 10) fail(`game/ holds only ${files} files; the open world needs its modules`);
  return { files, bytes };
}

function preflightScreenshots(): { name: string; bytes: number }[] {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) fail('screenshots/ is missing');
  const shots = readdirSync(dir)
    .filter((name) => /\.(jpe?g|png)$/i.test(name))
    .sort()
    .map((name) => ({ name, bytes: statSync(join(dir, name)).size }));
  if (shots.length !== 4) fail(`expected 4 screenshots, found ${shots.length}`);
  for (const shot of shots) {
    if (shot.bytes > SHOT_MAX_BYTES) fail(`${shot.name} is ${shot.bytes} bytes, over the ${SHOT_MAX_BYTES} cap`);
    if (shot.bytes < 8000) fail(`${shot.name} is suspiciously small (${shot.bytes} bytes)`);
  }
  return shots;
}

function main(): void {
  const game = preflightGame();
  const shots = preflightScreenshots();

  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(here, {
    text_max_bytes: DOSSIER_TEXT_MAX,
    screenshots: { max: 4, max_bytes: SHOT_MAX_BYTES },
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  console.log('GALEANCHOR — sail a wind-skiff across 48 falling sky-isles, relight 5 beacons before the Stormheart');
  console.log(`  game: ${game.files} files, ${game.bytes} bytes (radial archipelago: 48 isles, 4 quadrants, 3 rings, 18 sky-routes, 5 beacons, wind-skiff + on-foot docks)`);
  for (const shot of shots) console.log(`  screenshot ${shot.name}: ${shot.bytes} bytes`);
  console.log(`  dossier.json: ${dossier.byteLength} bytes`);
  console.log(`  copied game/ + screenshots/ to ${outDir}`);
}

main();
