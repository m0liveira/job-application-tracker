import type { Cell, Table } from '../src/core';

export function memoryTable(headers: string[], rows: Cell[][]): Table & { dump(): Cell[][] } {
  let h = [...headers];
  const r = rows.map((x) => [...x]);
  return {
    getHeaders: () => [...h],
    setHeaders: (n) => { h = [...n]; },
    getRows: () => r.map((x) => [...x]),
    appendRow: (v) => { r.push([...v]); },
    setRow: (i, v) => { r[i] = [...v]; },
    dump: () => r.map((x) => [...x]),
  };
}
