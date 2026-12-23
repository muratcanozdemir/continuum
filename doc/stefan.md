# The Stefan problem

**[Open the lab](lab/stefan/index.html)**

```text
u_t = u_xx          in the water, 0 < x < s(t), and in the ice, s(t) < x < 1
u = 0               at the front x = s(t)
s'(t) = St (-u_x in the water + u_x in the ice)
```

`u` is temperature, with melting at 0, and `s` is where water ends and ice
begins. Nobody gives `s`: it is part of the answer. That makes it a **free
boundary** problem.

## Where it comes from

On either side heat [diffuses](heat.md). At the front, more heat arrives from the
warm side than leaves into the cold one, and the difference melts ice. Melting
takes the latent heat, so the front moves in proportion to the jump in heat flux.
The **Stefan number** `St` compares the heat that warming stores with the heat
that melting takes. Stefan studied the growth of polar ice this way in 1889. It
assumes water and ice conduct and store heat alike, do not change volume, and
that the water does not flow.

## Boundaries

A wall held at 1 on the left, with ice melting from it. In the freezing case the
signs are the other way round. The far end is held at the exact temperature
there, so that a line of length 1 behaves as one that goes on for ever.

## The exact solution

Neumann found that the front moves as `s = 2λ√t`, and that the temperature on
each side is an error function of `x/√t`. One number, `λ`, is left, which
satisfies the condition at the front:

```js
{{#include lab/stefan/exact.mjs:neumann}}
```

```js
{{#include lab/stefan/exact.mjs:erf}}
```

At `t = 0` the front moves infinitely fast, so the lab starts when it has
reached 0.1.

## The numerical methods

### Enthalpy: do not look for the front

```js
{{#include lab/stefan/solver.mjs:enthalpy}}
```

Stepped explicitly it needs `Δt ≤ Δx²/2`, as the [heat equation](heat.md) does:

```js
{{#include lab/stefan/solver.mjs:explicit}}
```

and implicitly it has no limit:

```js
{{#include lab/stefan/solver.mjs:implicit}}
```

The front is known only to within a cell, and moves in jerks: a node stays at
the melting point until all its latent heat has arrived. The temperature shows
small steps for the same reason.

```js
import assert from 'node:assert/strict';
import { explicitStep, frontOf } from './lab/stefan/solver.mjs';

// Two walls at the melting point and no source: heat held is heat kept,
// less what leaves by the walls.
const latent = 1;
const next = explicitStep(20, latent, 0.001, () => [0, 0]);
let H = Float64Array.from({ length: 21 }, (_, i) => (i > 7 && i < 13 ? 2 : 0));
const held = (v) => v.reduce((a, b) => a + b, 0);
const before = held(H);
H = next(H);
assert.ok(Math.abs(held(H) - before) < 1e-12);
assert.ok(frontOf(H, latent) > 0);
```

### Front tracking: follow it

```js
{{#include lab/stefan/solver.mjs:tracking}}
```

The front is a number of the state, and the grid moves with it. It is far more
accurate, and it works only while there is exactly one front, known from the
start.

## Convergence

The error in the place of the front when it should be at 0.6, for melting with
`St = 1`:

```js
{{#include lab/stefan/problem.mjs:study}}
```

<!-- convergence table -->
| Cells | Enthalpy, explicit | Enthalpy, implicit | Front tracking |
|---|---|---|---|
| 16 | 7.60e-4 | 9.33e-4 | 3.22e-4 |
| 32 | 2.65e-4 | 8.05e-4 | 1.26e-4 |
| 64 | 3.84e-4 | 6.40e-4 | 4.65e-5 |
| 128 | 7.88e-5 | 6.30e-5 | 1.68e-5 |
<!-- end convergence table -->

Front tracking falls near second order. The enthalpy method is about first
order, unevenly: it depends on where in a cell the front happens to stand.

## Things to try

1. Play the **explicit enthalpy** method on 16 cells and watch the front move in
   jerks.
2. Raise the Stefan number: less latent heat, a faster front.
3. Melt **colder ice**: some of the heat now goes to warming it.
4. Give the explicit scheme a step of 2.
