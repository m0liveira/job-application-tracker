import {
  COLUMNS, EDITABLE_FIELDS, SCHEMA_VERSION, advanceFurthest, parseStatus,
  type Application, type NewApplication, type Status,
} from '@jat/shared';

export type Cell = string | number | boolean | Date;

export interface Table {
  getHeaders(): string[];
  setHeaders(h: string[]): void;
  getRows(): Cell[][];
  appendRow(v: Cell[]): void;
  setRow(i: number, v: Cell[]): void;
}

export interface Deps {
  newId(): string;
  formatDate(d: Date): string;
}

export type Response =
  | { ok: true; data: unknown }
  | { ok: false; error: { code: string; message: string; existing?: Application } };

type Obj = Record<string, unknown>;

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

function toApplication(cells: Cell[], cols: Map<string, number>, deps: Deps): Application {
  const get = (name: string) => {
    const i = cols.get(name);
    return i === undefined ? '' : cellText(cells[i], deps);
  };
  const status = resolveStatus(get('status'), get('date_applied'));
  const app: Record<string, string> = {};
  for (const c of COLUMNS) app[c] = get(c);
  app.status = status;
  app.furthest_status = parseStatus(get('furthest_status')) ?? advanceFurthest(null, status);
  return app as unknown as Application;
}

/** Builds the full row for a write: existing values are kept; only known columns are set. */
function merged(headers: string[], existing: Cell[] | undefined, values: Partial<Record<string, string>>): Cell[] {
  const out: Cell[] = headers.map((_, i) => existing?.[i] ?? '');
  const cols = colIndex(headers);
  for (const [k, v] of Object.entries(values)) {
    const i = cols.get(k);
    if (i !== undefined && v !== undefined) out[i] = v;
  }
  return out;
}

export function readAll(t: Table, deps: Deps): { rows: Application[]; indexById: Map<string, number> } {
  const cols = colIndex(t.getHeaders());
  const rows: Application[] = [];
  const indexById = new Map<string, number>();
  t.getRows().forEach((cells, i) => {
    if (isBlank(cells)) return;
    const app = toApplication(cells, cols, deps);
    rows.push(app);
    if (app.id !== '' && !indexById.has(app.id)) indexById.set(app.id, i);
  });
  return { rows, indexById };
}

export function handleGet(t: Table, params: Record<string, string>, deps: Deps): Response {
  if (params.action === 'list') {
    return { ok: true, data: { schemaVersion: SCHEMA_VERSION, applications: readAll(t, deps).rows } };
  }
  return fail('bad_request', 'Unknown or missing action');
}

function add(t: Table, body: Obj, deps: Deps): Response {
  if (!isObj(body.row)) return fail('bad_request', 'row must be an object');
  const input = body.row;
  const text = (k: string) => (input[k] === undefined || input[k] === null ? '' : String(input[k]));
  const values: Record<string, string> = {};
  for (const c of COLUMNS) values[c] = text(c);
  const link = values.link;
  if (body.force !== true && link.trim() !== '') {
    const existing = readAll(t, deps).rows.find((a) => a.link === link);
    if (existing) return fail('duplicate', 'An application with this link already exists', existing);
  }
  const status = resolveStatus(values.status, values.date_applied);
  values.id = deps.newId();
  values.status = status;
  values.furthest_status = advanceFurthest(null, status);
  t.appendRow(merged(t.getHeaders(), undefined, values));
  const created = toApplication(merged(t.getHeaders(), undefined, values), colIndex(t.getHeaders()), deps);
  return { ok: true, data: created };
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
  const { rows, indexById } = readAll(t, deps);
  const idx = indexById.get(id);
  if (idx === undefined) return fail('not_found', 'No application with this id');
  const current = rows.find((a) => a.id === id)!;
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(changes)) values[k] = v === undefined || v === null ? '' : String(v);
  if (newStatus) {
    values.status = newStatus;
    values.furthest_status = advanceFurthest(current.furthest_status, newStatus);
  }
  const headers = t.getHeaders();
  const row = merged(headers, t.getRows()[idx], values);
  t.setRow(idx, row);
  return { ok: true, data: toApplication(row, colIndex(headers), deps) };
}

export function handlePost(t: Table, body: string, deps: Deps): Response {
  let parsed: unknown;
  try { parsed = JSON.parse(body); } catch { return fail('bad_request', 'Body is not valid JSON'); }
  if (!isObj(parsed)) return fail('bad_request', 'Body must be a JSON object');
  if (parsed.action === 'add') return add(t, parsed, deps);
  if (parsed.action === 'update') return update(t, parsed, deps);
  return fail('bad_request', 'Unknown or missing action');
}

export function repair(t: Table, deps: Deps): void {
  const existing = t.getHeaders().map((h) => String(h).trim());
  const missing = COLUMNS.filter((c) => !existing.includes(c));
  if (missing.length) t.setHeaders([...t.getHeaders(), ...missing]);
  const headers = t.getHeaders();
  const cols = colIndex(headers);
  t.getRows().forEach((cells, i) => {
    if (isBlank(cells)) return;
    const app = toApplication(cells, cols, deps);
    const fill: Record<string, string> = {};
    const at = (k: string) => cellText(cells[cols.get(k)!], deps).trim();
    if (at('id') === '') fill.id = deps.newId();
    if (parseStatus(at('furthest_status')) === null) fill.furthest_status = app.furthest_status;
    if (missing.length || Object.keys(fill).length) t.setRow(i, merged(headers, cells, fill));
  });
}

export function onStatusEdited(t: Table, rowIndex: number, deps: Deps): void {
  const headers = t.getHeaders();
  const cells = t.getRows()[rowIndex];
  if (!cells) return;
  const cols = colIndex(headers);
  const app = toApplication(cells, cols, deps);
  const existing = parseStatus(cellText(cells[cols.get('furthest_status') ?? -1], deps));
  const furthest = advanceFurthest(existing, app.status);
  t.setRow(rowIndex, merged(headers, cells, { furthest_status: furthest }));
}
