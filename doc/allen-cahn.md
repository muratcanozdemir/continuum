# Allen-Cahn equation

**[Open the lab](lab/allen-cahn/index.html)**

```text
u_t = D u_xx + (1 - u²)(u - h)
```

`u` says which of two phases a place is in: `u = 1` or `u = -1`, with values
between only in the walls that separate them. `h` favours one of the two.

## Where it comes from

Give each state a cost, the free energy

```js
{{#include lab/allen-cahn/solver.mjs:energy}}
```

and let `u` run downhill on it as fast as it can. The result is the equation
above. Allen and Cahn wrote it for the boundaries between grains in a metal. It
does not conserve `u`; its conserving cousin is
[Cahn-Hilliard](cahn-hilliard.md).

## Walls

Walls form quickly, of width about `√(2D)`, and then move slowly: towards the
less favoured phase at `h √(2D)`, and, with `h = 0`, hardly at all until two come
within reach and destroy each other. One wall has a formula:

```js
{{#include lab/allen-cahn/problem.mjs:wall}}
```

## Boundaries

Closed ends (no flux) or a ring.

## The numerical methods

```js
{{#include lab/allen-cahn/solver.mjs:step}}
```

The split scheme steps the reaction by Heun's method and the diffusion by
Crank-Nicolson, in Strang's order, and is second order. The semi-implicit one is first order and takes
any diffusivity. The explicit one needs `D Δt/Δx² + Δt ≤ 1/2`.

With a single wall between two ends the reference is the formula. It is exact on
the whole line, so a wide wall, which feels the ends, leaves an error that no
grid removes. Otherwise, and on a ring, the reference is Runge-Kutta on a grid
twice as fine. It shares the second difference and the reaction term with the
schemes, so it cannot catch a mistake in either.

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/allen-cahn/problem.mjs';

// The energy only falls.
const run = simulate(problem, { initial: 'mixture' });
let before = run.measure().energy;
for (let i = 0; i < 50; i++) {
  run.advance(1);
  const now = run.problem.measures(run.u).energy;
  assert.ok(now <= before);
  before = now;
}
```

## Convergence

The maximum error at time 2 for one wall with `D = 0.001`, `h = 0.3` and a time
step small enough for the explicit scheme on every grid. There the error from
`Δx` is the larger one, so even the first-order schemes start near second order:

<!-- convergence table -->
| Cells | Split | Semi-implicit | Explicit |
|---|---|---|---|
| 32 | 4.16e-2 | 5.29e-2 | 4.32e-2 |
| 64 | 1.09e-2 | 1.49e-2 | 1.16e-2 |
| 128 | 2.65e-3 | 5.04e-3 | 2.97e-3 |
| 256 | 6.58e-4 | 1.93e-3 | 8.16e-4 |
<!-- end convergence table -->

## Things to try

1. Start from a **random mixture** and watch domains form and then coarsen.
2. Set `h = 0` and start from an **island**: the walls stand still.
3. Give `h` a sign and see which phase wins.
