# Tracer in a flow

**[Open the lab](lab/tracer/index.html)**

```text
u_t + a(x, y, t) u_x + b(x, y, t) u_y = 0      on the unit square
```

`u(x, y, t)` is how much dye there is at a place, and `(a, b)` the velocity of
the fluid that carries it. The flow is given: the dye does not push back.

## Where it comes from

A small parcel of fluid keeps its dye as it moves, so the rate of change seen by
someone riding with it is zero. That is the left side. It assumes that the dye
does not spread by itself, and that the fluid is not squeezed, `a_x + b_y = 0`,
which all four flows here satisfy. In one direction it is the
[advection equation](advection.md).

## The flows

```js
{{#include lab/tracer/fields.mjs:fields}}
```

Where a flow wraps round, what leaves one side comes in at the other. Elsewhere
what comes in from outside is clean, `u = 0`. The swirl stretches the dye into a
thin spiral, turns round, and at time 2 has put it back where it began.

## The exact solution

The value at `(x, y, t)` is the start at the place where the path through there
set out:

```js
{{#include lab/tracer/exact.mjs:foot}}
```

For the swirl there is no formula for the path, and it is traced by
Runge-Kutta. The velocity is shared with the schemes, being the problem itself.

## The numerical methods

Upwind takes each difference from the side the flow comes from:

```js
{{#include lab/tracer/solver.mjs:upwind}}
```

It never makes a new high or low, and it pays for that by smearing. It is stable
for `C = (|a| + |b|) Δt/Δx ≤ 1`. The [method of characteristics](characteristics.md)
follows the paths instead, and is stable at any step:

```js
{{#include lab/tracer/solver.mjs:paths}}
```

```js
import assert from 'node:assert/strict';
import { isStable } from './lab/tracer/solver.mjs';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/tracer/problem.mjs';

assert.ok(isStable(1, 'upwind') && !isStable(1.1, 'upwind') && isStable(4, 'cubic'));

// One turn brings the bump back: smeared by upwind, nearly whole along the paths.
const peak = (scheme) => {
  const run = simulate(problem, { scheme, cells: 64 });
  run.advance(Math.round(2 / run.dt));
  return Math.max(...run.u);
};
assert.ok(peak('upwind') < 0.5 && peak('cubic') > 0.8);
```

## Convergence

The maximum error at time 0.25, for a bump in the turning flow with `C = 0.8`:

<!-- convergence table -->
| Cells | Upwind | Linear | Cubic |
|---|---|---|---|
| 32 | 2.99e-1 | 2.97e-1 | 2.94e-2 |
| 64 | 1.76e-1 | 1.75e-1 | 4.14e-3 |
| 128 | 9.78e-2 | 9.70e-2 | 5.32e-4 |
<!-- end convergence table -->

Upwind is first order, and reaches it only once the bump spans enough cells. The
linear paths give almost the same numbers: along one direction, with `C ≤ 1`,
they are upwind. The cubic ones are third order in space. The study stops at 128
cells because on finer grids what is left of their error sits at the edges, where
the bump's faint tail meets the clean water coming in.

## Things to try

1. Watch **a bump** go round once, with **upwind** and then along the paths.
2. Choose the **swirl** and stop at time 2: how much of the start came back?
3. Drag on the upper picture to put dye where you like.
4. Raise `C` above 1: upwind blows up, and the paths do not mind.
5. Carry **a square** and see which scheme rings at its edges.
