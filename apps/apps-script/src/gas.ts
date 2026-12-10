import { COLUMNS } from '@jat/shared';
import {
  handleGet, handlePost, onStatusEdited, repair,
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

function sheetTable(sheet: GoogleAppsScript.Spreadsheet.Sheet): Table {
  return {
    getHeaders() {
      const lastCol = sheet.getLastColumn();
      if (lastCol < 1) return [];
      return sheet.getRange(1, 1, 1, lastCol).getValues()[0].map((h) => String(h));
    },
    setHeaders(h) {
      if (h.length > 0) sheet.getRange(1, 1, 1, h.length).setValues([h]);
    },
    getRows() {
      const values = sheet.getDataRange().getValues() as Cell[][];
      return values.slice(1);
    },
    appendRow(v) {
      sheet.appendRow(v);
    },
    setRow(i, v) {
      sheet.getRange(i + 2, 1, 1, v.length).setValues([v]);
    },
  };
}

function ensureColumns(t: Table): void {
  const have = t.getHeaders().map((h) => h.trim());
  if (COLUMNS.some((c) => !have.includes(c))) repair(t, deps);
}

function json(r: Response): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function serverError(err: unknown): Response {
  return { ok: false, error: { code: 'server', message: err instanceof Error ? err.message : String(err) } };
}

export function doGet(e: GoogleAppsScript.Events.DoGet) {
  try {
    const t = sheetTable(ensureSheet());
    ensureColumns(t);
    return json(handleGet(t, (e && e.parameter) || {}, deps));
  } catch (err) {
    return json(serverError(err));
  }
}

export function doPost(e: GoogleAppsScript.Events.DoPost) {
  try {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const t = sheetTable(ensureSheet());
      ensureColumns(t);
      const body = e && e.postData ? e.postData.contents : '';
      return json(handlePost(t, body, deps));
    } finally {
      lock.releaseLock();
    }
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
  repair(t, deps);
  const headers = t.getHeaders().map((h) => h.trim());
  for (const name of DATE_COLUMNS) {
    const col = headers.indexOf(name) + 1;
    if (col > 0) sheet.getRange(1, col, sheet.getMaxRows(), 1).setNumberFormat('@');
  }
  SpreadsheetApp.getActive().toast('Job Tracker is ready');
}

export function onEdit(e: GoogleAppsScript.Events.SheetsOnEdit): void {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== SHEET_NAME) return;
  const t = sheetTable(sheet);
  const headers = t.getHeaders().map((h) => h.trim());
  const statusCol = headers.indexOf('status') + 1;
  if (statusCol < 1) return;
  const range = e.range;
  const firstCol = range.getColumn();
  const lastCol = firstCol + range.getNumColumns() - 1;
  if (statusCol < firstCol || statusCol > lastCol) return;
  const firstRow = Math.max(range.getRow(), 2);
  const lastRow = range.getRow() + range.getNumRows() - 1;
  for (let r = firstRow; r <= lastRow; r++) onStatusEdited(t, r - 2, deps);
}
