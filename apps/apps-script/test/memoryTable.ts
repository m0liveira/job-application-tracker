import type { Cell, Table } from '../src/core';

/**
 * An in-memory sheet. Like Sheets, a cell may hold a formula: reads return its computed value and
 * any write to that cell replaces the formula. `reads` counts getRows calls.
 */
export function memoryTable(
  headers: string[],
  rows: Cell[][],
  formulas: Record<string, { formula: string; value: Cell }> = {},
): Table & {
  dump(): Cell[][];
  formulaAt(row: number, col: number): string | undefined;
  writes: { row: number; col: number; value: Cell }[];
  reads: number;
} {
  let h = [...headers];
  const r = rows.map((x) => [...x]);
  const f = new Map(Object.entries(formulas));
  for (const [key, { value }] of f) {
    const [row, col] = key.split(':').map(Number);
    r[row][col] = value;
  }
  const write = (row: number, col: number, value: Cell) => {
    while (r[row].length <= col) r[row].push('');
    r[row][col] = value;
    f.delete(`${row}:${col}`);
    t.writes.push({ row, col, value });
  };
  const t = {
    writes: [] as { row: number; col: number; value: Cell }[],
    reads: 0,
    getHeaders: () => [...h],
    setHeaders: (n: string[]) => { h = [...n]; },
    getRows: () => {
      t.reads++;
      return r.map((x) => [...x]);
    },
    appendRow: (cells: Map<number, Cell>) => {
      r.push([]);
      for (const [col, v] of cells) write(r.length - 1, col, v);
    },
    setCells: (row: number, cells: Map<number, Cell>) => {
      for (const [col, v] of cells) write(row, col, v);
    },
    dump: () => r.map((x) => [...x]),
    formulaAt: (row: number, col: number) => f.get(`${row}:${col}`)?.formula,
  };
  return t;
}
