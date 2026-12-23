# Time integrators

Take the space derivatives of an equation on a grid and what is left is a large
set of ordinary differential equations, `du/dt = f(u)`. This is the method of
lines, and these step it:

```js
{{#include lab/integrators.mjs:steps}}
```

The order is how many terms of Taylor's series a step gets right: halve `dt`
and the error at a fixed time falls by `2`, `4` or `16`. Each extra order here is
paid for with more evaluations of `f`, one, two and four.

## Stability

On `du/dt = z u` a step multiplies `u` by the start of the series of `exp(z dt)`:

```js
{{#include lab/integrators.mjs:growth}}
```

The equations on a grid bring `z` of two sorts. Diffusion gives negative real
numbers, as large as `-4α/Δx²`. Transport and waves give imaginary ones.

| Method | Order | Stable along the negative real axis to | Along the imaginary axis to |
|---|---|---|---|
| Euler | 1 | 2 | nowhere but 0 |
| Heun | 2 | 2 | nowhere but 0 |
| Runge-Kutta 4 | 4 | 2.78 | 2.82 |

```js
import assert from 'node:assert/strict';
import { growth } from './lab/integrators.mjs';

const size = (name, z) => Math.hypot(...growth(name, z));
assert.ok(size('rk4', [-2.78, 0]) < 1 && size('rk4', [-2.80, 0]) > 1);
assert.ok(size('rk4', [0, 2.82]) < 1 && size('rk4', [0, 2.84]) > 1);
for (const name of ['euler', 'heun']) {
  assert.ok(size(name, [-2, 0]) <= 1 && size(name, [-2.01, 0]) > 1);
  assert.ok(size(name, [0, 0.1]) > 1);
}
```

For diffusion this gives Euler's `dt ≤ Δx² / (2α)`, the limit the explicit
schemes of the [heat](heat.md) equation have, and it is why they grow costly on
fine grids: halve `Δx` and `dt` must fall fourfold. Where only the slow waves
matter for accuracy but the fastest set the limit, the system is **stiff**, and
an implicit scheme pays.

## Splitting

Where an equation is a sum of two parts that are each easy, such as diffusion,
which is stiff and linear, and a reaction, which is neither, take them in turn:

```js
{{#include lab/integrators.mjs:strang}}
```

Taking the parts in turn is wrong only as far as the order of taking them
matters. The half steps at each end make the error symmetric in time, which
removes its first-order term.

The implicit schemes of the [linear solvers](linear_solvers.md) are integrators
too, for the case where the explicit limit is too small to live with.
