# Gas dynamics

**[Open the lab](lab/gas-dynamics/index.html)**

```text
ρ_t + (ρu)_x = 0
(ρu)_t + (ρu² + p)_x = 0
E_t + ((E + p) u)_x = 0          p = (γ - 1)(E - ρu²/2),   γ = 1.4
```

These are the **compressible Euler equations**: `ρ` is the density of a gas, `u`
its velocity, `p` its pressure and `E` its energy in unit volume.

This is a **capstone**: [finite volumes](finite_volumes.md), limiters and Heun's
method on three quantities at once.

## Where it comes from

Mass, momentum and energy are neither made nor lost, and the pressure of an ideal
gas is set by the energy left after the motion is taken out. Friction and the
conduction of heat are left out.

Sound travels at `c = √(γp/ρ)`, and there are three speeds, `u - c`, `u` and
`u + c`. Two belong to pressure waves, which steepen into **shocks** or spread
into **fans**. The middle one carries a **contact**, a jump in density that pushes
on nothing.

```js
{{#include lab/gas-dynamics/solver.mjs:law}}
```

## Boundaries

The waves leave by the ends of a shock tube. The ripple is on a ring.

## The exact solution

Two gases side by side, at rest or not, break into three waves. Between the outer
two the pressure and velocity are the same on both sides of the contact, and
there is one pressure for which both sides agree on the velocity:

```js
{{#include lab/gas-dynamics/exact.mjs:middle}}
```

```js
{{#include lab/gas-dynamics/exact.mjs:riemann}}
```

A ripple of density in gas of one velocity and pressure simply moves.

## The numerical methods

[HLL](finite_volumes.md) knows only the fastest and slowest waves, and smears
whatever is between them. **HLLC** puts the contact back:

```js
{{#include lab/gas-dynamics/solver.mjs:hllc}}
```

The slopes are limited in `ρ`, `u` and `p`, not in the conserved quantities: a
face put together from limited momentum and energy can have negative pressure,
and where two streams pull apart it does.

```js
import assert from 'node:assert/strict';
import { EULER, hllc } from './lab/gas-dynamics/solver.mjs';
import { hll } from './lab/finitevolume.mjs';

// A contact at rest: density jumps, pressure does not, nothing moves.
const [light, heavy] = [EULER.conserved([1, 0, 1]), EULER.conserved([4, 0, 1])];
assert.ok(Math.abs(hllc(EULER, light, heavy)[0]) < 1e-12);
assert.ok(Math.abs(hll(EULER, light, heavy)[0]) > 1);
```

## Convergence

The mean error in density at each case's own time:

```js
{{#include lab/gas-dynamics/problem.mjs:study}}
```

<!-- convergence table -->
| Cells | Sod, HLLC | Sod, first order | Ripple, HLLC |
|---|---|---|---|
| 50 | 8.97e-3 | 2.99e-2 | 1.24e-3 |
| 100 | 4.52e-3 | 2.10e-2 | 3.22e-4 |
| 200 | 2.66e-3 | 1.38e-2 | 8.27e-5 |
| 400 | 1.43e-3 | 8.70e-3 | 2.07e-5 |
<!-- end convergence table -->

Where there are jumps no scheme does better than first order, and a contact,
which nothing sharpens, holds it lower. On the smooth ripple the limited schemes
are second order.

## Things to try

1. Run **Sod's tube** and find the fan, the contact and the shock, in that order.
   Only the density sees the contact.
2. Compare **first order** with limited slopes.
3. **Two streams part** and leave next to nothing between them.
4. Try the **very strong shock** on 100 cells: the dense shell behind it is
   narrower than the scheme would like.
