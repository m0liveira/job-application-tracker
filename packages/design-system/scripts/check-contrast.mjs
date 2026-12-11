// Fails (exit 1) if any text/background token pair is below WCAG AA 4.5:1, in light or dark.
import { readFileSync } from 'node:fs';

const t = JSON.parse(readFileSync(new URL('../tokens.json', import.meta.url), 'utf8'));
const resolve = (v) => {
  while (typeof v === 'string' && v.startsWith('{')) {
    v = v.slice(1, -1).split('.').reduce((o, k) => o?.[k], t).$value;
  }
  return v;
};
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const statuses = ['saved', 'applied', 'screening', 'interviewing', 'offer', 'accepted', 'rejected', 'withdrawn', 'ghosted'];
const pairs = [
  ['foreground', 'background'], ['foreground', 'surface'], ['muted-foreground', 'surface'],
  ['muted-foreground', 'background'], ['primary-foreground', 'primary'], ['primary', 'surface'],
  ['muted-foreground', 'surface-sunken'], ['foreground', 'surface-sunken'],
  ['muted-foreground', 'surface-raised'], ['primary', 'background'],
  ['primary-soft-foreground', 'primary-soft'], ['danger', 'surface'], ['success', 'surface'], ['warning', 'surface'],
  ...statuses.map((s) => [`status-${s}-fg`, `status-${s}-bg`]),
];
let failed = 0;
for (const mode of ['light', 'dark']) {
  const tok = (k) => (mode === 'dark' && t.dark.semantic.ds.color[k]) || t.semantic.ds.color[k];
  const get = (k) => resolve(tok(k).$value);
  for (const [fg, bg] of pairs) {
    const r = ratio(get(fg), get(bg));
    const ok = r >= 4.5;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${mode.padEnd(5)} ${fg} on ${bg}: ${r.toFixed(2)}`);
  }
}
process.exit(failed ? 1 : 0);
