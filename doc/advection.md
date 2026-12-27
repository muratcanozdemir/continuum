# Advection equation

**[Open the lab](lab/advection/index.html)**

```text
u_t + a u_x = 0          0 ≤ x ≤ L,  t > 0
```

`u(x, t)` is the concentration of something carried along a channel, and `a` is
the velocity of what carries it, in length per time.

## Where it comes from

What a short piece of the channel holds changes only by what crosses its two
ends. If everything moves at velocity `a`, the flux past a point is `a u`, so
`u_t + (a u)_x = 0`, and with `a` the same everywhere that is the equation above.

This assumes a uniform, steady flow, nothing created or lost on the way, and no
diffusion.

## Boundaries

The equation is first order: information travels one way, and a condition can be
set only where it comes in.

| Choice | Condition | Meaning |
|---|---|---|
| Periodic | `u(0) = u(L)` | the channel is bent into a ring |
| Inflow | `u = g` upstream, nothing downstream | fluid arrives with concentration `g` and leaves freely |

## The exact solution

The shape moves without changing. Whatever is at `x` at time `t` was at
`x - a t` at the start, or had not yet entered:

```js
{{#include lab/advection/exact.mjs:exact}}
```

That makes this the simplest equation to solve on paper, and a hard one to solve
on a grid: every change of shape is the method's doing.

## The numerical methods

With the Courant number `ν = a Δt / Δx`, each scheme makes a node's new value
from its own and its two neighbours':

```js
{{#include lab/advection/solver.mjs:schemes}}
```

| Scheme | Error | Stable when | Character |
|---|---|---|---|
| Upwind | `O(Δt + Δx)` | `\|ν\| ≤ 1` | looks where the flow comes from; smears |
| Lax-Friedrichs | `O(Δt + Δx²/Δt)` | `\|ν\| ≤ 1` | averages the neighbours; smears more |
| Lax-Wendroff | `O(Δt² + Δx²)` | `\|ν\| ≤ 1` | sharp, with ripples behind jumps |
| Centred (FTCS) | `O(Δt + Δx²)` | never | grows at every `ν` |

At the ends:

```js
{{#include lab/advection/solver.mjs:step}}
```

## Stability, diffusion and dispersion

A step multiplies the mode `exp(ikx)` by a complex number. Its size says how much
of the wave survives; its angle says how far the wave has moved:

```js
{{#include lab/advection/solver.mjs:amplification}}
```

The lab plots both for every wavelength the grid can hold. A gain below 1 is
**numerical diffusion**; a speed that depends on the wavelength is **numerical
dispersion**, which pulls a sharp shape apart into ripples.

```js
{{#include lab/advection/solver.mjs:stability}}
```

Another way to see it: each scheme solves a slightly different equation better
than it solves this one. Upwind, to leading order, solves
`u_t + a u_x = D u_xx` with `D = |a| Δx (1 - |ν|) / 2`. At `ν = 1/2` on 128
cells with `a = 1/2` that diffusivity is about `0.001`:

```js
import assert from 'node:assert/strict';
import { step, modes } from './lab/advection/solver.mjs';

const [a, dx, nu] = [0.5, 1 / 128, 0.5];
assert.equal(((a * dx * (1 - nu)) / 2).toFixed(4), '0.0010');

// Eight nodes to a wave: how much of it is left after 100 steps.
const left = (scheme) => modes(Math.PI / 4, nu, scheme).gain ** 100;
assert.ok(left('upwind') < 0.001);
assert.ok(left('lax-friedrichs') < 0.001);
assert.ok(left('lax-wendroff') > 0.4);

// FTCS: a smooth bump, and after 400 steps far larger than it began.
let u = Float64Array.from({ length: 65 }, (_, i) => Math.exp(-(((i - 32) / 3) ** 2)));
u[64] = u[0];
for (let i = 0; i < 400; i++) u = step(u, nu, 'ftcs', 'periodic');
assert.ok(Math.max(...u.map(Math.abs)) > 1000);
```

## Convergence

The maximum error at time 1, for a Gaussian with `a = 0.5` on a ring of length 1,
and `ν = 0.8`:

<!-- convergence table -->
| Cells | Upwind | Lax-Friedrichs | Lax-Wendroff |
|---|---|---|---|
| 64 | 1.04e-1 | 1.96e-1 | 1.93e-2 |
| 128 | 5.60e-2 | 1.14e-1 | 4.93e-3 |
| 256 | 2.92e-2 | 6.23e-2 | 1.23e-3 |
| 512 | 1.49e-2 | 3.27e-2 | 3.09e-4 |
| 1024 | 7.54e-3 | 1.67e-2 | 7.71e-5 |
<!-- end convergence table -->

Halving `Δx` halves the error of the first two and quarters that of
Lax-Wendroff. The first-order schemes need fine grids before their order shows.
FTCS is left out of the table: refined at fixed `ν` it does not converge. It
does if `Δt` shrinks like `Δx²`, which is how **Measure** treats it.

```js
{{#include lab/advection/convergence.mjs:refine}}
```

## Things to try

1. Send the **Hot block** round the ring with upwind, then Lax-Wendroff: one
   rounds it off, the other leaves ripples.
2. Set the lab's `C`, which is `|ν|`, to 1 and watch all three stable schemes become exact.
3. Lower `C` to 0.1 with Lax-Friedrichs, and compare the gain plot with upwind's.
4. Choose FTCS and press Play.
5. Make the velocity negative with an inflow value of 1.
