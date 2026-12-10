import {
  ensureReady, handleGet, handlePost, onRowsEdited, repair,
  type Cell, type Deps, type Response, type Table,
} from './core';

const SHEET_NAME = 'Applications';
const DATE_COLUMNS = ['date_applied', 'follow_up_date', 'reply_date'];

const deps: Deps = {
  newId: () => Utilities.getUuid(),
  formatDate: (d) =>
    Utilities.formatDate(d, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd'),
};

function ensureSheet(): GoogleAppsScript.Spreadsheet.Sheet {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(SHEET_NAME) ?? ss.insertSheet(SHEET_NAME);
}

export function sheetTable(sheet: GoogleAppsScript.Spreadsheet.Sheet): Table {
  /** getRange throws outside the sheet's grid, so grow it first (a CSV import is sized to its data). */
  const fit = (row: number, col: number) => {
    const rows = sheet.getMaxRows();
    if (row > rows) sheet.insertRowsAfter(rows, row - rows);
    const cols = sheet.getMaxColumns();
    if (col > cols) sheet.insertColumnsAfter(cols, col - cols);
  };
  const write = (row: number, cells: Map<number, Cell>) => {
    cells.forEach((_v, col) => fit(row, col + 1));
    cells.forEach((v, col) => sheet.getRange(row, col + 1).setValue(v));
  };
  return {
    getHeaders() {
      const lastCol = sheet.getLastColumn();
      if (lastCol < 1) return [];
      return sheet.getRange(1, 1, 1, lastCol).getValues()[0].map((h) => String(h));
    },
    setHeaders(h) {
      // Only the new headers on the right: the existing header cells are left as they are.
      const have = Math.max(sheet.getLastColumn(), 0);
      if (h.length > have) {
        fit(1, h.length);
        sheet.getRange(1, have + 1, 1, h.length - have).setValues([h.slice(have)]);
      }
    },
    getRows() {
      const values = sheet.getDataRange().getValues() as Cell[][];
      return values.slice(1);
    },
    appendRow(cells) {
      write(sheet.getLastRow() + 1, cells);
    },
    setCells(i, cells) {
      write(i + 2, cells);
    },
  };
}

/** Runs `fn` holding the script lock, so two requests never assign ids or append rows at once. */
function locked<T>(fn: () => T): T {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function json(r: Response): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function serverError(err: unknown): Response {
  return { ok: false, error: { code: 'server', message: err instanceof Error ? err.message : String(err) } };
}

export function doGet(e: GoogleAppsScript.Events.DoGet) {
  try {
    return json(
      locked(() => {
        const t = sheetTable(ensureSheet());
        ensureReady(t, deps);
        return handleGet(t, (e && e.parameter) || {}, deps);
      }),
    );
  } catch (err) {
    return json(serverError(err));
  }
}

export function doPost(e: GoogleAppsScript.Events.DoPost) {
  try {
    return json(
      locked(() => {
        const t = sheetTable(ensureSheet());
        ensureReady(t, deps);
        const body = e && e.postData ? e.postData.contents : '';
        return handlePost(t, body, deps);
      }),
    );
  } catch (err) {
    return json(serverError(err));
  }
}

export function onOpen(): void {
  SpreadsheetApp.getUi()
    .createMenu('Job Tracker')
    .addItem('Set up / repair', 'setupOrRepair')
    .addToUi();
}

export function setupOrRepair(): void {
  const sheet = ensureSheet();
  const t = sheetTable(sheet);
  locked(() => repair(t, deps));
  // Date columns use a date format, not plain text: a date typed in the sheet's locale
  // (10/12/2026) becomes a real date, which the script reads back as YYYY-MM-DD.
  const headers = t.getHeaders().map((h) => h.trim());
  const rows = sheet.getMaxRows() - 1;
  for (const name of DATE_COLUMNS) {
    const col = headers.indexOf(name) + 1;
    if (col > 0 && rows > 0) sheet.getRange(2, col, rows, 1).setNumberFormat('yyyy-mm-dd');
  }
  SpreadsheetApp.getActive().toast('Job Tracker is ready');
}

/** The script lock if it can be had quickly, else null (a simple trigger must not hang). */
function tryLock(): GoogleAppsScript.Lock.Lock | null {
  try {
    const lock = LockService.getScriptLock();
    return lock.tryLock(2000) ? lock : null;
  } catch {
    return null;
  }
}

export function onEdit(e: GoogleAppsScript.Events.SheetsOnEdit): void {
  if (!e || !e.range) return;
  const range = e.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== SHEET_NAME) return;
  const t = sheetTable(sheet);
  const headers = t.getHeaders().map((h) => h.trim());
  const statusCol = headers.indexOf('status') + 1;
  const firstCol = range.getColumn();
  const lastCol = firstCol + range.getNumColumns() - 1;
  const firstRow = Math.max(range.getRow(), 2);
  const lastRow = range.getRow() + range.getNumRows() - 1;
  if (lastRow < 2) return;
  const rows: number[] = [];
  for (let r = firstRow; r <= lastRow; r++) rows.push(r - 2);
  const status = statusCol >= firstCol && statusCol <= lastCol;
  // Typed or pasted rows get their id now; without the lock the next request does it instead.
  const lock = tryLock();
  try {
    onRowsEdited(t, { rows, status, ids: lock !== null }, deps);
  } finally {
    if (lock) lock.releaseLock();
  }
}
