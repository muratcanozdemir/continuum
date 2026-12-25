# The method of characteristics

```text
u_t + a(x, t) u_x = 0
```

Along a path with `dx/dt = a`, `u` does not change. A partial differential
equation has become an ordinary one for the path. This is what
[advection](advection.md) does by a formula, and why [Burgers](burgers.md) makes
shocks: its paths carry different speeds and run into one another.

## Following a path back

```js
{{#include lab/characteristics.mjs:trace}}
```

The foot of the path falls between nodes, so the value there is interpolated:

```js
{{#include lab/characteristics.mjs:interpolate}}
```

Together they make the **semi-Lagrangian** scheme, used in weather forecasting
because its time step is not bound by the grid:

```js
{{#include lab/characteristics.mjs:semi-lagrangian}}
```

A [difference scheme](differences.md) that looks only at its neighbours blows up
when the wave crosses more than a cell in a step. This one looks where the value
came from:

```js
import assert from 'node:assert/strict';
import { semiLagrangian } from './lab/characteristics.mjs';

// Seven and a half cells in one step.
const step = semiLagrangian(() => 1, { length: 100 });
let u = Float64Array.from({ length: 100 }, (_, i) => Math.exp(-(((i - 20) / 8) ** 2)));
for (let k = 0; k < 8; k++) u = step(u, 7.5 * k, 7.5);
assert.ok(Math.max(...u) < 1.01);
assert.equal(u.indexOf(Math.max(...u)), 80);
```

## When the speed is the answer itself

```js
{{#include lab/characteristics.mjs:burgers}}
```

## Convergence

The largest error for `a = sin x`, at time 1, with a time step in proportion to
the grid spacing. With linear interpolation the error falls at first order.
Cubic reaches the second order of the path tracing, which then limits it.

<!-- convergence table -->
| Cells | Linear | Cubic |
|---|---|---|
| 32 | 4.54e-2 | 1.07e-2 |
| 64 | 2.89e-2 | 2.87e-3 |
| 128 | 1.34e-2 | 8.18e-4 |
| 256 | 6.40e-3 | 2.19e-4 |
| 512 | 3.11e-3 | 5.65e-5 |
<!-- end convergence table -->

## Limits

The scheme reads values off the old field and does not count what flows where, so
the total of `u` is not kept, unlike with [finite volumes](finite_volumes.md).
Cubic interpolation can overshoot at a jump. And stable at any step is not
accurate at any step: the path must still be traced well.

No lab is built on this scheme. It is here as the plainest form of the idea; the
[tracer](tracer.md) lab takes only the interpolation from its module.
