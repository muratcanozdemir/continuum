# Biharmonic equation

**[Open the lab](lab/biharmonic/index.html)**

```text
∇⁴u = u_xxxx + 2 u_xxyy + u_yyyy = f          on the unit square, u = 0 on its edges
```

## Where it comes from

It is the deflection `u` of a thin elastic plate under a load `f`. A
[membrane](membrane.md) resists stretching, and its equation has second
derivatives; a plate resists bending, and its equation has fourth. So it needs two
conditions on each edge: **clamped**, held flat (`∂u/∂n = 0`), or **simply
supported**, free to tilt (`∂²u/∂n² = 0`). The same operator governs slow viscous
flow in two dimensions.

## References

Simply supported, the [sine modes](poisson.md) solve it exactly, each divided by
`λ²`. Clamped, they do not. There the reference is a load made to fit an answer
chosen in advance:

```js
{{#include lab/biharmonic/problem.mjs:manufactured}}
```

and for other loads, the same method on a grid twice as fine. That shows what
the coarser grid costs, and cannot catch a mistake in the method.

## The numerical methods

```js
{{#include lab/biharmonic/solver.mjs:operator}}
```

The condition number grows like `1/h⁴`, so sweeping is nearly useless and plain
conjugate gradients is slow. Solving the easier, simply supported plate at every
step fixes that:

```js
{{#include lab/biharmonic/solver.mjs:cg}}
```

The centre of a clamped square plate under a uniform load `q` sags by
`0.00126532 q`, a number from the tables of plate theory. 64 cells come within
0.2%:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/biharmonic/problem.mjs';

const run = simulate(problem, { cells: 64 });
run.advance(60);
assert.ok(Math.abs(run.u[32 * 65 + 32] / 700 - 0.00126532) < 3e-6);
```

## Convergence

The maximum error for the clamped plate with the known answer:

<!-- convergence table -->
| Cells | Max error |
|---|---|
| 8 | 1.09e-1 |
| 16 | 2.61e-2 |
| 32 | 6.45e-3 |
| 64 | 1.61e-3 |
<!-- end convergence table -->

## Things to try

1. Switch between **clamped** and **simply supported**: the edge free to tilt sags three
   times as far.
2. Race the three methods.
3. Paint a load.
