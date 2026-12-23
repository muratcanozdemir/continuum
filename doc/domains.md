# Poisson on other domains

**[Open the lab](lab/domains/index.html)**

```text
-(u_xx + u_yy) = f
```

[Poisson's equation](poisson.md) again, but not on a square: on an L, on a ring
and on a square with a round hole, each cut into [triangles](triangles.md).

## Where it comes from

Steady heat flow, the potential of charges and the sag of a membrane all obey
this equation, and the things they happen in are seldom square. The shape
matters as much as the source.

## The domains

```js
{{#include lab/domains/problem.mjs:domains}}
```

The L is a lattice with a quarter left out. The other two follow rays from the
centre, from the circle of the hole out to a circle or to the sides of the
square, so their nodes lie on the curve; between nodes the mesh is a polygon,
an error that falls with the square of the spacing.

## What it is checked against

None of these answers uses a mesh. On the **L**:

```js
{{#include lab/domains/exact.mjs:corner}}
```

On the **ring**:

```js
{{#include lab/domains/exact.mjs:ring}}
```

For the **square with a hot hole** there is no formula, but there is a series
whose every term already solves the equation:

```js
{{#include lab/domains/exact.mjs:hole}}
```

It meets the square's sides to about eleven places:

```js
import assert from 'node:assert/strict';
import { hotHole } from './lab/domains/exact.mjs';

const u = hotHole();
for (let y = -1; y <= 1; y += 0.01) assert.ok(Math.abs(u(1, y)) < 1e-10 && Math.abs(u(y, -1)) < 1e-10);
assert.ok(Math.abs(u(0, 0.4) - 1) < 1e-10);
```

## Convergence

The largest error at the nodes, by cells to a unit of length:

<!-- convergence table -->
| Cells | L, uniform | L, graded | Ring | Hole |
|---|---|---|---|---|
| 4 | 2.96e-2 | 1.48e-2 | 2.58e-3 | 7.30e-3 |
| 8 | 2.01e-2 | 4.88e-3 | 6.70e-4 | 2.20e-3 |
| 16 | 1.30e-2 | 1.41e-3 | 1.68e-4 | 5.79e-4 |
| 32 | 8.30e-3 | 3.81e-4 | 4.23e-5 | 1.48e-4 |
| 64 | 5.25e-3 | 9.94e-5 | 1.06e-5 | 3.71e-5 |
<!-- end convergence table -->

The ring and the hole converge at second order. The L does not: its slope is
infinite at the inward corner, no flat triangle can follow that, and the error
there falls only as `h^(2/3)`. Refining the whole mesh is a poor way out: halving
`h` costs four times the nodes and divides the error by 1.6.

Moving the same nodes towards the corner, so that the distance from it goes as
the cube of what it was, gives back second order. Nothing else changes: not the
equation, the elements or the number of unknowns.

## Things to try

1. Show the **size of the error** on the L: it sits at the corner.
2. Change the mesh to crowd the corner and watch where the error goes.
3. Compare **Gauss-Seidel** with conjugate gradients as the cells double.
