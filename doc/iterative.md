# Iterative solvers

Equilibrium problems, `-(u_xx + u_yy) = f`, link every node to its neighbours and
so to every other. On a fine grid elimination costs too much, and the answer is
approached instead. The values on the sides are held at whatever the field has
there to begin with.

What is left over, `f + u_xx + u_yy`, is the **residual**. It can be computed
without knowing the answer, and says when to stop.

## Relaxation

Set each node to what its equation says, given its neighbours, and repeat:

```js
{{#include lab/iterative.mjs:relax}}
```

`omega = 1` is Gauss and Seidel's method. Over-relaxing with the best `omega`
takes about `N` sweeps instead of `N²`.

The two colours of a chequerboard are taken in turn, so that each node uses its
neighbours' newest values. How fast the error goes depends on the longest wave in
it. On `N` cells a side, a sweep of Gauss and Seidel multiplies that by about
`1 - π²/N²`, and the best over-relaxation by about `1 - 2π/N`.

## Conjugate gradients

For a symmetric matrix, search each time in a direction that does not undo the
ones before:

```js
{{#include lab/iterative.mjs:cg}}
```

In exact arithmetic it ends after as many steps as there are unknowns, and in
practice long before: the number needed grows like `N`. It needs a matrix that is
symmetric and positive, as this one is.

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

So the work to solve is in proportion to the number of nodes. The price is that
the number of cells a side must be a power of two here.

Used by [Laplace's](laplace.md) and [Poisson's](poisson.md) equations, and, with
each value raised to a floor as it is made, by [American options](american-options.md);
conjugate gradients also by [hidden sources](hidden-source.md). The
[Helmholtz](helmholtz.md) equation shows where these methods stop working, when
the matrix is no longer positive.
