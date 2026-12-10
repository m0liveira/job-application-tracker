import {
  COLUMNS, EDITABLE_FIELDS, SCHEMA_VERSION, advanceFurthest, canonicalizeLink, isISODate, parseStatus,
  type Application, type Status,
} from '@jat/shared';

export type Cell = string | number | boolean | Date;

/** The sheet as the core sees it. Row and column indexes are 0-based; row 0 is the first row under the headers. */
export interface Table {
  getHeaders(): string[];
  /** `h` is the current headers plus new ones on the right; only the new ones are written. */
  setHeaders(h: string[]): void;
  getRows(): Cell[][];
  /** Adds a row after the last one, writing only the given columns. */
  appendRow(cells: Map<number, Cell>): void;
  /** Writes only the given cells of one row: formulas and values in other columns are never touched. */
  setCells(rowIndex: number, cells: Map<number, Cell>): void;
}

export interface Deps {
  newId(): string;
  formatDate(d: Date): string;
}

export type Response =
  | { ok: true; data: unknown }
  | { ok: false; error: { code: string; message: string; existing?: Application } };

type Obj = Record<string, unknown>;

const DATE_COLUMNS: readonly string[] = ['date_applied', 'follow_up_date', 'reply_date'];

const fail = (code: string, message: string, existing?: Application): Response =>
  ({ ok: false, error: existing ? { code, message, existing } : { code, message } });
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function colIndex(headers: string[]): Map<string, number> {
  const m = new Map<string, number>();
  headers.forEach((h, i) => { const k = String(h).trim(); if (!m.has(k)) m.set(k, i); });
  return m;
}

function cellText(c: Cell | undefined, deps: Deps): string {
  if (c === undefined || c === null) return '';
  return c instanceof Date ? deps.formatDate(c) : String(c);
}

function isBlank(cells: Cell[]): boolean {
  return cells.every((c) => c === undefined || c === null || (typeof c === 'string' && c.trim() === ''));
}

function resolveStatus(raw: string, dateApplied: string): Status {
  return parseStatus(raw) ?? (dateApplied.trim() === '' ? 'Saved' : 'Applied');
}

/**
 * A value starting with = + - or @ would run as a formula in Sheets (a scraped title such as
 * =IMAGE("…") or a note like -5 days). The leading apostrophe stores it as text and isn't shown.
 */
export function escapeFormula(v: string): string {
  return /^[=+\-@]/.test(v) ? `'${v}` : v;
}

function toApplication(cells: Cell[], cols: Map<string, number>, deps: Deps): Application {
  const get = (name: string) => {
    const i = cols.get(name);
    return i === undefined ? '' : cellText(cells[i], deps);
  };
  const app: Record<string, string> = {};
  for (const c of COLUMNS) app[c] = get(c);
  app.id = app.id.trim();
  // A date typed by hand that Sheets kept as text (10/12/2026) can't be trusted: read it as blank.
  for (const c of DATE_COLUMNS) if (!isISODate(app[c].trim())) app[c] = '';
  const status = resolveStatus(app.status, app.date_applied);
  app.status = status;
  app.furthest_status = parseStatus(app.furthest_status) ?? advanceFurthest(null, status);
  return app as unknown as Application;
}

/** Column index -> value for the known columns in `values`. */
function cellsFor(cols: Map<string, number>, values: Record<string, string>, escape: boolean): Map<number, Cell> {
  const out = new Map<number, Cell>();
  for (const [k, v] of Object.entries(values)) {
    const i = cols.get(k);
    if (i !== undefined) out.set(i, escape ? escapeFormula(v) : v);
  }
  return out;
}

/** `cells` with `values` laid over it, as the sheet will read back (unescaped). */
function overlay(cells: Cell[], cols: Map<string, number>, values: Record<string, string>): Cell[] {
  const out = [...cells];
  for (const [i, v] of cellsFor(cols, values, false)) out[i] = v;
  return out;
}

/**
 * Gives every content row a unique id: a blank id, or one an earlier row already uses (a pasted
 * copy), gets a fresh one. Only the id cell is written. `rows` is updated in place.
 */
function assignIdsIn(t: Table, cols: Map<string, number>, rows: Cell[][], deps: Deps): void {
  const idCol = cols.get('id');
  if (idCol === undefined) return;
  const seen = new Set<string>();
  rows.forEach((cells, i) => {
    if (isBlank(cells)) return;
    let id = cellText(cells[idCol], deps).trim();
    if (id === '' || seen.has(id)) {
      do id = deps.newId(); while (seen.has(id));
      t.setCells(i, new Map([[idCol, id]]));
      cells[idCol] = id;
    }
    seen.add(id);
  });
}

export function assignIds(t: Table, deps: Deps): void {
  assignIdsIn(t, colIndex(t.getHeaders()), t.getRows(), deps);
}

/** Run before handling any request (under the script lock): missing columns and ids are fixed first. */
export function ensureReady(t: Table, deps: Deps): void {
  const have = t.getHeaders().map((h) => String(h).trim());
  if (COLUMNS.some((c) => !have.includes(c))) repair(t, deps);
  else assignIds(t, deps);
}

export function readAll(t: Table, deps: Deps): { rows: Application[]; indexById: Map<string, number>; cells: Cell[][] } {
  const cols = colIndex(t.getHeaders());
  const rows: Application[] = [];
  const indexById = new Map<string, number>();
  const cells = t.getRows();
  cells.forEach((c, i) => {
    if (isBlank(c)) return;
    const app = toApplication(c, cols, deps);
    rows.push(app);
    if (app.id !== '' && !indexById.has(app.id)) indexById.set(app.id, i);
  });
  return { rows, indexById, cells };
}

export function handleGet(t: Table, params: Record<string, string>, deps: Deps): Response {
  if (params.action === 'list') {
    return { ok: true, data: { schemaVersion: SCHEMA_VERSION, rows: readAll(t, deps).rows } };
  }
  return fail('bad_request', 'Unknown or missing action');
}

function add(t: Table, body: Obj, deps: Deps): Response {
  if (!isObj(body.row)) return fail('bad_request', 'row must be an object');
  const input = body.row;
  const text = (k: string) => (input[k] === undefined || input[k] === null ? '' : String(input[k]));
  const values: Record<string, string> = {};
  for (const c of COLUMNS) values[c] = text(c);
  const link = values.link.trim();
  if (body.force !== true && link !== '') {
    const target = canonicalizeLink(link);
    const existing = readAll(t, deps).rows.find((a) => a.link.trim() !== '' && canonicalizeLink(a.link) === target);
    if (existing) return fail('duplicate', 'An application with this link already exists', existing);
  }
  const status = resolveStatus(values.status, values.date_applied);
  values.status = status;
  values.furthest_status = advanceFurthest(null, status);
  const cols = colIndex(t.getHeaders());
  const cells = cellsFor(cols, values, true);
  const id = deps.newId(); // never escaped: the script makes it, the client's id is ignored
  cells.set(cols.get('id')!, id);
  t.appendRow(cells);
  return { ok: true, data: toApplication(overlay([], cols, { ...values, id }), cols, deps) };
}

function update(t: Table, body: Obj, deps: Deps): Response {
  const changes = body.changes;
  if (!isObj(changes)) return fail('bad_request', 'changes must be an object');
  const editable: readonly string[] = EDITABLE_FIELDS;
  if (!Object.keys(changes).every((k) => editable.includes(k))) return fail('bad_request', 'changes contains a field that cannot be edited');
  let newStatus: Status | null = null;
  if ('status' in changes) {
    newStatus = parseStatus(String(changes.status ?? ''));
    if (!newStatus) return fail('bad_request', 'Unknown status');
  }
  const id = typeof body.id === 'string' ? body.id : '';
  const { rows, indexById, cells } = readAll(t, deps);
  const idx = indexById.get(id);
  if (idx === undefined) return fail('not_found', 'No application with this id');
  const current = rows.find((a) => a.id === id)!;
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(changes)) values[k] = v === undefined || v === null ? '' : String(v);
  if (newStatus) {
    values.status = newStatus;
    values.furthest_status = advanceFurthest(current.furthest_status, newStatus);
  }
  const cols = colIndex(t.getHeaders());
  t.setCells(idx, cellsFor(cols, values, true));
  return { ok: true, data: toApplication(overlay(cells[idx], cols, values), cols, deps) };
}

export function handlePost(t: Table, body: string, deps: Deps): Response {
  let parsed: unknown;
  try { parsed = JSON.parse(body); } catch { return fail('bad_request', 'Body is not valid JSON'); }
  if (!isObj(parsed)) return fail('bad_request', 'Body must be a JSON object');
  if (parsed.action === 'add') return add(t, parsed, deps);
  if (parsed.action === 'update') return update(t, parsed, deps);
  return fail('bad_request', 'Unknown or missing action');
}

/** Appends missing headers, then gives every row a unique id and a furthest_status. Writes only those cells. */
export function repair(t: Table, deps: Deps): void {
  const existing = t.getHeaders().map((h) => String(h).trim());
  const missing = COLUMNS.filter((c) => !existing.includes(c));
  if (missing.length) t.setHeaders([...t.getHeaders(), ...missing]);
  const cols = colIndex(t.getHeaders());
  const rows = t.getRows();
  assignIdsIn(t, cols, rows, deps);
  const furthestCol = cols.get('furthest_status')!;
  rows.forEach((cells, i) => {
    if (isBlank(cells)) return;
    if (parseStatus(cellText(cells[furthestCol], deps)) !== null) return;
    t.setCells(i, new Map([[furthestCol, toApplication(cells, cols, deps).furthest_status]]));
  });
}

/**
 * After a hand edit of the given rows: reads the sheet once, then (if `ids`) fixes blank or
 * duplicate ids anywhere, and (if `status`) advances furthest_status on the edited rows.
 */
export function onRowsEdited(t: Table, edit: { rows: number[]; status: boolean; ids: boolean }, deps: Deps): void {
  if (!edit.ids && !edit.status) return;
  const cols = colIndex(t.getHeaders());
  const rows = t.getRows();
  if (edit.ids) assignIdsIn(t, cols, rows, deps);
  const furthestCol = cols.get('furthest_status');
  if (!edit.status || furthestCol === undefined) return;
  for (const i of edit.rows) {
    const cells = rows[i];
    if (!cells || isBlank(cells)) continue;
    const app = toApplication(cells, cols, deps);
    const existing = parseStatus(cellText(cells[furthestCol], deps));
    const furthest = advanceFurthest(existing, app.status);
    if (furthest !== existing) t.setCells(i, new Map([[furthestCol, furthest]]));
  }
}
