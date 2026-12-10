import { build } from 'esbuild';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

const HEADER = `// Generated file. Do not edit; see README.md in apps/apps-script to rebuild.\n`;
const WRAPPERS = `
function doGet(e) { return JobTracker.doGet(e); }
function doPost(e) { return JobTracker.doPost(e); }
function onOpen() { return JobTracker.onOpen(); }
function onEdit(e) { return JobTracker.onEdit(e); }
function setupOrRepair() { return JobTracker.setupOrRepair(); }
`;

export async function buildCode() {
  const result = await build({
    entryPoints: [resolve(root, 'src/gas.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'JobTracker',
    target: 'es2019',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    legalComments: 'none',
  });
  mkdirSync(dist, { recursive: true });
  writeFileSync(resolve(dist, 'Code.gs'), HEADER + result.outputFiles[0].text + WRAPPERS);
  copyFileSync(resolve(root, 'appsscript.json'), resolve(dist, 'appsscript.json'));
}

await buildCode();
