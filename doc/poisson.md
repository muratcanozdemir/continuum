# Poisson's equation

**[Open the lab](lab/poisson/index.html)**

```text
-(u_xx + u_yy) = f          on the unit square, u given on its edges
```

## Where it comes from

It is [Laplace's equation](laplace.md) with something going on inside: `f` is a
source of heat in a plate with cold edges, the charge that makes an electric
potential, or the load on a stretched sheet. It is linear, so the answer to two
sources is the sum of the answers to each.

It turns up inside other problems: the pressure in an incompressible flow is
found from it at every step.

## The exact solution

The [sine modes](membrane.md) of the square are the shapes that the Laplacian
only scales, by `-π²(m² + n²)`. So split the source into them, divide each by its
own number, and add up:

```js
{{#include lab/poisson/problem.mjs:modes}}
```

With the edges cold that is all. Edges held at other values add the solution of
[Laplace's equation](laplace.md) that takes those values, with no source:

```js
{{#include lab/poisson/problem.mjs:edges}}
```

## The numerical methods

The same [sweeps](laplace.md) as for Laplace, with the source added to each
node. **Each step of the lab is one sweep.**

```js
{{#include lab/stationary.mjs:jacobi}}
```

Superposition holds on the grid too:

```js
import assert from 'node:assert/strict';
import { multigrid } from './lab/iterative.mjs';
import { field } from './lab/grid2d.mjs';

const solve = (source) => {
  const u = field(16, 16);
  for (let i = 0; i < 30; i++) multigrid(u, source, 1 / 16);
  return u.data[5 * 17 + 5];
};
const a = field(16, 16, (x) => x);
const b = field(16, 16, (x, y) => y * y);
const both = field(16, 16, (x, y) => x + y * y);
assert.ok(Math.abs(solve(a) + solve(b) - solve(both)) < 1e-12);
```

## Convergence

The maximum error for a bump of source:

<!-- convergence table -->
| Cells | Max error |
|---|---|
| 16 | 8.80e-3 |
| 32 | 2.34e-3 |
| 64 | 5.80e-4 |
| 128 | 1.46e-4 |
<!-- end convergence table -->

## Things to try

1. Watch how far the effect of a small source reaches.
2. Drag on the upper picture to paint your own source.
3. Two sources of opposite sign: where is `u` zero?
4. Race the methods.
5. Heat one side of the plate, and see the sources ride on top of what it does.
