# Gray-Scott equations

**[Open the lab](lab/gray-scott/index.html)**

```text
u_t = Du ∇²u - u v² + F (1 - u)
v_t = Dv ∇²v + u v² - (F + k) v          on a square that wraps round
```

`u` and `v` are the concentrations of two chemicals.

## Where it comes from

`v` makes more of itself out of `u`, needing two of its own to do it. `u` is fed
in at rate `F` and `v` is taken out at rate `F + k`:

```js
{{#include lab/gray-scott/solver.mjs:reaction}}
```

Add [diffusion](heat.md), with `u` spreading twice as fast as `v`, and a uniform
mixture can break up into spots, stripes and mazes. Turing proposed in 1952 that
such patterns could be how animals get their markings.

## What can be known

There is no formula for a pattern. There is one for the states that are the same
everywhere:

```js
{{#include lab/gray-scott/solver.mjs:uniform}}
```

and for small disturbances of the state with no `v`, which decay at known rates.
The tests check both. Beside the run the lab shows the same grid stepped with
Runge-Kutta, so the error it reports is that of the time stepping.

```js
import assert from 'node:assert/strict';
import { rate, uniformStates } from './lab/gray-scott/solver.mjs';

const model = { F: 0.05, k: 0.06, Du: 2e-5, Dv: 1e-5 };
for (const [u, v] of uniformStates(model)) {
  const state = new Float64Array(32);
  state.fill(u, 0, 16);
  state.fill(v, 16);
  assert.ok(rate(state, 4, 0.02, model).every((r) => Math.abs(r) < 1e-15));
}
```

## The numerical methods

Explicit Euler is limited by diffusion to `Δt ≤ h²/(4 Du)`. Treating diffusion
implicitly removes that limit:

```js
{{#include lab/gray-scott/solver.mjs:semi-implicit}}
```

## Convergence

The same start at time 50 against a grid of 256. The coarsest grid barely
resolves the fronts, so the order settles only on the finer ones:

<!-- convergence table -->
| Cells | Error |
|---|---|
| 32 | 9.54e-2 |
| 64 | 4.73e-2 |
| 128 | 5.81e-3 |
<!-- end convergence table -->

## Things to try

1. Start from **one patch** and watch it grow and break up. At `k = 0.065` it dies.
2. Try `F = 0.029, k = 0.057` for a maze, and `F = 0.055, k = 0.062` for worms.
3. Drag on the upper picture to seed your own.
4. Take a step of 8 with each scheme.
