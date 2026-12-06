// Stardrift Survey — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (open game/index.html in a desktop browser,
// fully offline). This program packages one entry: it copies game/ and screenshots/ into the
// output directory and writes dossier.json there with the vendored make.fun library, which is
// the summary the judges read. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The competition's dossier caps, mirrored so a local run refuses exactly what the scorer
// would refuse: at most 4 screenshots of 256 KiB each, the game tree under its file/byte caps.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const bytes = typeof dossier === 'string' ? Buffer.byteLength(dossier) : dossier.length;
  const shots = existsSync(join(outDir, 'screenshots')) ? readdirSync(join(outDir, 'screenshots')).length : 0;
  console.log(`main.ts: dossier.json written (${bytes.toLocaleString('en-US')} bytes, ${shots} screenshots)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
  console.error('main.ts: largest files under the output tree, for a first look:');
  for (const line of largestFiles(outDir, 8)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// largestFiles walks a tree and returns up to `n` "size path" lines, biggest first — just
// enough diagnostics to find an oversize screenshot or a stray heavy asset after a refusal.
function largestFiles(root: string, n: number): string[] {
  const found: { size: number; path: string }[] = [];
  const walk = (dir: string, rel: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const shown = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, shown);
      else if (entry.isFile()) found.push({ size: statSync(full).size, path: shown });
    }
  };
  walk(root, '');
  found.sort((a, b) => b.size - a.size);
  return found.slice(0, n).map((f) => `${f.size.toLocaleString('en-US')} B  ${f.path}`);
}
