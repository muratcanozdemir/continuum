# Iterative solvers

Equilibrium problems, `-(u_xx + u_yy) = f`, link every node to its neighbours and
so to every other. On a fine grid elimination costs too much, and the answer is
approached instead. Here the sides are held at 0.

## Relaxation

Set each node to what its equation says, given its neighbours, and repeat:

```js
{{#include lab/iterative.mjs:relax}}
```

`omega = 1` is Gauss and Seidel's method. Over-relaxing with the best `omega`
takes about `N` sweeps instead of `N²`.

## Conjugate gradients

For a symmetric matrix, search each time in a direction that does not undo the
ones before:

```js
{{#include lab/iterative.mjs:cg}}
```

## Multigrid

Relaxation removes error that varies from node to node quickly and smooth error
very slowly. But smooth error looks rough on a coarser grid. So relax, pass what
is left over to a grid of half the size, do the same there, and add back the
correction:

```js
{{#include lab/iterative.mjs:multigrid}}
```

Each cycle shrinks the error by the same factor however fine the grid:

```js
import assert from 'node:assert/strict';
import { field } from './lab/grid2d.mjs';
import { multigrid, residual } from './lab/iterative.mjs';

for (const n of [32, 128]) {
  const f = field(n, n, () => 1);
  const u = field(n, n);
  const size = () => Math.max(...residual(u, f, 1 / n).data.map(Math.abs));
  for (let cycle = 0; cycle < 8; cycle++) multigrid(u, f, 1 / n);
  assert.ok(size() < 1e-6, `${n}: ${size()}`);
}
```
