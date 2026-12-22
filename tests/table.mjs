// The rows of the convergence table in doc/heat.md, computed from the code.
// Run this file to rewrite the table.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { convergence } from '../doc/lab/convergence.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';

export const PAGE = fileURLToPath(new URL('../doc/heat.md', import.meta.url));
export const TABLE = /(<!-- convergence table -->\n)([\s\S]*?)(<!-- end convergence table -->)/;

export function convergenceTable() {
  const columns = ['ftcs', 'crank-nicolson', 'backward-euler'].map((scheme) =>
    convergence({ scheme, initial: INITIAL.gaussian.f, boundary: 'dirichlet', length: 1, alpha: 0.01, time: 1 }),
  );
  const rows = columns[0].map((row, i) => `| ${row.n} | ${columns.map((c) => c[i].error.toExponential(2)).join(' | ')} |`);
  return ['| Cells | FTCS | Crank-Nicolson | Backward Euler |', '|---|---|---|---|', ...rows, ''].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(PAGE, readFileSync(PAGE, 'utf8').replace(TABLE, (_, open, _old, close) => open + convergenceTable() + close));
}
