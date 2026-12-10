import { describe, expect, it } from 'vitest';
import { sheetTable } from '../src/gas';

/** A fake Sheet with a fixed grid, like a real one: getRange outside it throws. */
function fakeSheet(rows: unknown[][], maxRows: number, maxCols: number) {
  const grid = rows.map((r) => [...r]);
  let max = { rows: maxRows, cols: maxCols };
  const check = (r: number, c: number, h = 1, w = 1) => {
    if (r + h - 1 > max.rows || c + w - 1 > max.cols) throw new Error('Those rows are out of bounds.');
  };
  const lastRow = () => grid.length;
  const lastCol = () => Math.max(0, ...grid.map((r) => r.length));
  const sheet = {
    getLastRow: lastRow,
    getLastColumn: lastCol,
    getMaxRows: () => max.rows,
    getMaxColumns: () => max.cols,
    insertRowsAfter: (_after: number, n: number) => { max = { ...max, rows: max.rows + n }; },
    insertColumnsAfter: (_after: number, n: number) => { max = { ...max, cols: max.cols + n }; },
    getDataRange: () => ({ getValues: () => grid.map((r) => [...r]) }),
    getRange: (r: number, c: number, h = 1, w = 1) => {
      check(r, c, h, w);
      return {
        getValues: () => grid.slice(r - 1, r - 1 + h).map((row) => row.slice(c - 1, c - 1 + w)),
        setValue: (v: unknown) => {
          while (grid.length < r) grid.push([]);
          grid[r - 1][c - 1] = v;
        },
        setValues: (vs: unknown[][]) => vs.forEach((row, i) => row.forEach((v, j) => {
          while (grid.length < r + i) grid.push([]);
          grid[r - 1 + i][c - 1 + j] = v;
        })),
      };
    },
  };
  return { sheet, grid };
}

describe('sheetTable on a sheet with no spare room', () => {
  it('appends a row when the data already fills every row', () => {
    const { sheet, grid } = fakeSheet([['id', 'company'], ['a', 'Acme']], 2, 2);
    const t = sheetTable(sheet as never);
    t.appendRow(new Map([[0, 'b'], [1, 'Globex']]));
    expect(grid[2]).toEqual(['b', 'Globex']);
  });

  it('adds header columns past the last column of the sheet', () => {
    const { sheet, grid } = fakeSheet([['id', 'company']], 1, 2);
    const t = sheetTable(sheet as never);
    t.setHeaders(['id', 'company', 'role']);
    expect(grid[0]).toEqual(['id', 'company', 'role']);
  });

  it('writes a cell past the last column of the sheet', () => {
    const { sheet, grid } = fakeSheet([['id', 'company', 'notes'], ['a', 'Acme']], 2, 2);
    const t = sheetTable(sheet as never);
    t.setCells(0, new Map([[2, 'hi']]));
    expect(grid[1][2]).toBe('hi');
  });
});
