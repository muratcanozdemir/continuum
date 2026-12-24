# Heat on a plate

**[Open the lab](lab/heat-plate/index.html)**

```text
u_t = α (u_xx + u_yy)            on the unit square
```

`u(x, y, t)` is the temperature of a thin square plate and `α` its thermal
diffusivity. The edges are held at `u = 0`, or insulated, with no slope across
them.

## Where it comes from

The argument for the [rod](heat.md), in two directions: heat flows down the
gradient, through every side of a small square, and what flows in and not out
warms it. It assumes a plate thin enough to have one temperature through its
depth, faces that lose no heat, and a material the same everywhere.

## The exact solution

The patterns `sin(mπx) sin(nπy)` keep their shape and fade, each as
`exp(−α π² (m² + n²) t)`; with insulated edges they are `cos(mπx) cos(nπy)`, the
flat one among them, which never fades. The finer the pattern the faster it goes,
which is why any sharp edge is soon rounded. Any start is a sum of patterns:

```js
{{#include lab/modes2d.mjs:modes}}
```

## The numerical methods

```js
{{#include lab/heat-plate/solver.mjs:step}}
```

The explicit scheme takes each node towards the mean of its four neighbours. It
is stable for `r = αΔt/Δx² ≤ 1/4`, half the limit on a rod, since there are two
directions to overshoot in. Alternating directions, from
[grids](grids.md), is stable at any step, and solves only tridiagonal systems.

```js
import assert from 'node:assert/strict';
import { isStable, total } from './lab/heat-plate/solver.mjs';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/heat-plate/problem.mjs';

assert.ok(isStable(0.25, 'explicit') && !isStable(0.26, 'explicit'));
assert.ok(isStable(10, 'adi'));

// Insulated edges keep the heat.
const run = simulate(problem, { boundary: 'neumann', cells: 32 });
const before = total(run.u, 32);
run.advance(50);
assert.ok(Math.abs(total(run.u, 32) - before) < 1e-12);
```

## Convergence

The maximum error at time 1, for a bump with `α = 0.01` and `r = 0.2`:

<!-- convergence table -->
| Cells | Explicit | ADI |
|---|---|---|
| 16 | 3.64e-3 | 6.54e-3 |
| 32 | 9.73e-4 | 1.70e-3 |
| 64 | 2.53e-4 | 4.22e-4 |
| 128 | 6.35e-5 | 1.06e-4 |
<!-- end convergence table -->

Both are second order in the spacing. The time step shrinks with its square, so
the error in time shrinks no slower.

## Things to try

1. Start with **a square** and watch its corners go first.
2. Drag on the upper picture to draw a hot region on the cold plate.
3. Raise `r` just above 0.25: a chequerboard grows.
4. Take **ADI** with a large `r`, and see what a long step costs.
5. Insulate the edges: the total heat stays, and the plate ends evenly warm.
