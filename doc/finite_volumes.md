# Finite volumes

A conservation law `q_t + f(q)_x = 0` says that what a stretch of the line holds
changes only by what crosses its ends. It goes on holding when the solution has
jumps, where the derivatives do not exist. So keep the average of `q` in each
cell, and move it by the flux through the two faces:

```text
dq_i/dt = (F_i-1/2 - F_i+1/2) / Δx
```

What one cell loses the next gains, so totals are kept to rounding.

## The flux at a face

```js
{{#include lab/finitevolume.mjs:hll}}
```

The speeds say how far news can travel from the face. If all of it goes one way,
the flux is that of the side it comes from. Otherwise the whole fan between the
slowest and fastest waves is taken as one state. That is sturdy, and it smears
whatever lies inside the fan and moves slower than its edges, such as the contact
between two gases; [gas dynamics](gas-dynamics.md) puts it back with a flux of
its own.

## Second order without oscillation

A straight line in each cell is second order, and at a jump it overshoots. A
**limiter** flattens the line where it would:

```js
{{#include lab/finitevolume.mjs:limiters}}
```

A law may ask for the slopes to be taken of other quantities than the ones it
conserves, as [gas dynamics](gas-dynamics.md) does, and may bring a flux of its
own.

```js
{{#include lab/finitevolume.mjs:rate}}
```

In time the cells are stepped with Heun's method from the
[time integrators](integrators.md).

A hot block carried once round a ring, with and without slopes:

```js
import assert from 'node:assert/strict';
import { advance } from './lab/finitevolume.mjs';

const law = { flux: ([u]) => [u], speeds: () => [1, 1] };
const block = Float64Array.from({ length: 100 }, (_, i) => (i >= 30 && i < 60 ? 1 : 0));
const error = (limiter) => {
  let q = [block];
  for (let i = 0; i < 200; i++) q = advance(law, q, 0.005, { dx: 0.01, boundary: 'periodic', limiter });
  assert.ok(Math.max(...q[0]) <= 1 + 1e-12 && Math.min(...q[0]) >= -1e-12);
  return q[0].reduce((sum, v, i) => sum + Math.abs(v - block[i]) / 100, 0);
};
assert.ok(error('minmod') < error('none') / 2);
assert.ok(error('monotonized-central') < error('minmod'));
```

## Limits

A time step must not let the fastest wave cross more than one cell: the Courant
number, that speed times `Δt/Δx`, must be at most 1, and the labs say when it is
not.

At a jump the limiter lays the slope flat, and the error there falls no faster
than first order, whatever the scheme does where the solution is smooth.

At the ends the line may be a ring, be **open**, so that waves leave, or end in a
**wall**, which reflects them.

Used by [shallow water](shallow-water.md) and [gas dynamics](gas-dynamics.md).
The limiters alone are used by [continuity](continuity.md),
[Hamilton-Jacobi](hamilton-jacobi.md),
[Kelvin-Helmholtz](kelvin-helmholtz.md) and
[Navier-Stokes](navier-stokes.md).
