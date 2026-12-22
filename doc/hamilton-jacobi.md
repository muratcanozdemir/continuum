# Hamilton-Jacobi equation

**[Open the lab](lab/hamilton-jacobi/index.html)**

```text
u_t + H(u_x) = 0          on a ring
```

## Where it comes from

In mechanics `u` is the action, `H` the energy, and the paths of particles are the
characteristics of this equation. In control it is the cheapest cost of reaching a
point. With `H = √(1 + u_x²)` the graph of `u` is a front moving at unit speed at
right angles to itself. Differentiate it and `p = u_x` obeys
[Burgers' equation](burgers.md), or its relatives: where Burgers forms a shock,
`u` forms a **kink**.

## The exact solution

Past a kink the equation has many continuous solutions. The one that is wanted,
the viscosity solution, is given by the Hopf-Lax formula:

```js
{{#include lab/hamilton-jacobi/exact.mjs:hopf-lax}}
```

## The numerical methods

```js
{{#include lab/hamilton-jacobi/solver.mjs:rate}}
```

A scheme must pick the viscosity solution. Godunov and Lax-Friedrichs do, by
looking upwind or adding smoothing. Central differences do not:

```js
import assert from 'node:assert/strict';
import { converge } from './lab/problem.mjs';
import { problem } from './lab/hamilton-jacobi/problem.mjs';

const error = (scheme) => converge(problem, { scheme }, 0.5, [200])[0].error;
assert.ok(error('godunov') < 0.001);
assert.ok(error('central') > 20 * error('godunov'));
```

## Convergence

The maximum error at time 0.5, after the kink has formed, for `H = p²/2`:

<!-- convergence table -->
| Cells | Godunov | Lax-Friedrichs | ENO |
|---|---|---|---|
| 50 | 1.31e-3 | 6.23e-3 | 3.30e-4 |
| 100 | 6.57e-4 | 2.82e-3 | 8.67e-5 |
| 200 | 3.25e-4 | 1.36e-3 | 2.71e-5 |
| 400 | 1.62e-4 | 6.73e-4 | 7.55e-6 |
<!-- end convergence table -->

## Things to try

1. Watch the **wave** grow a corner at its crest, at about time 0.32.
2. Choose **central differences** and watch it go wrong there.
3. With `H = √(1 + p²)`, start from **two hills** and see the front sharpen.
4. Draw a start of your own.
