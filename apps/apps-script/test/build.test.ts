import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..');
const code = () => readFileSync(resolve(root, 'dist/Code.gs'), 'utf8');

describe('build', () => {
  beforeAll(() => {
    execSync('node scripts/build.mjs', { cwd: root, stdio: 'pipe' });
  }, 60_000);

  it('defines every entry point as a global function', () => {
    const src = code();
    for (const fn of ['doGet', 'doPost', 'onOpen', 'onEdit', 'setupOrRepair']) {
      expect(src).toContain(`function ${fn}(`);
    }
  });

  it('has no module syntax', () => {
    const src = code();
    expect(src).not.toMatch(/^\s*import\s/m);
    expect(src).not.toMatch(/^\s*export\s/m);
  });

  it('uses no browser-only globals (Apps Script has no URL or navigator)', () => {
    expect(code()).not.toMatch(/new URL\(|URLSearchParams|navigator\./);
  });

  it('copies the manifest', () => {
    const m = JSON.parse(readFileSync(resolve(root, 'dist/appsscript.json'), 'utf8'));
    expect(m.runtimeVersion).toBe('V8');
    expect(m.webapp).toEqual({ executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' });
    expect(existsSync(resolve(root, 'dist/Code.gs'))).toBe(true);
  });
});
