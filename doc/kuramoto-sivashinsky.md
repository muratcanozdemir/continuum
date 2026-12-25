# Kuramoto-Sivashinsky equation

**[Open the lab](lab/kuramoto-sivashinsky/index.html)**

```text
u_t + u u_x + u_xx + u_xxxx = 0          on a ring of length L
```

`u` is, for instance, the slope of the front of a flame.

## Where it comes from

Kuramoto reached it from chemical oscillations that fall out of step, and
Sivashinsky from a flame front that wrinkles. Three effects are left after
scaling. `u_xx` enters with the sign that makes diffusion run backwards, and
feeds roughness. `u_xxxx` removes the finest of it. `u u_x`, as in
[Burgers](burgers.md), carries the energy from the waves that grow to the waves
that die. It assumes a front that is nearly flat.

## Which waves grow

For a small disturbance the product `u u_x` can be left out, and a wave
`exp(ikx)` grows or dies on its own:

```js
{{#include lab/kuramoto-sivashinsky/solver.mjs:growth}}
```

Waves with `k < 1` grow. A ring of length `L` holds `k = 2πm/L`, so a short ring
has none and all settles down, and a longer one has more and more. Past `L` of
about 22 the motion can be chaotic: two starts that barely differ end up with
nothing in common, though each looks much like the other.

```js
import assert from 'node:assert/strict';
import { growthRate, stepper } from './lab/kuramoto-sivashinsky/solver.mjs';

// A very small wave of three periods, followed to time 4.
const [n, L, k] = [32, 36, (2 * Math.PI * 3) / 36];
let u = Float64Array.from({ length: n }, (_, i) => 1e-7 * Math.cos((k * i * L) / n));
const step = stepper('etdrk4', n, L, 0.25);
for (let i = 0; i < 16; i++) u = step(u);
assert.ok(Math.abs(u[0] / 1e-7 - Math.exp(4 * growthRate(k))) < 1e-5);
```

## Boundaries

The ends are joined. The mean of `u` over the ring never changes.

## The numerical methods

In [Fourier](fourier.md) space each mode is only scaled by the two linear terms,
and the product is taken at the grid points:

```js
{{#include lab/kuramoto-sivashinsky/solver.mjs:nonlinear}}
```

`u_xxxx` makes the short waves die very fast, which holds an explicit step to
about `Δt ≤ 2/k⁴`. **Crank-Nicolson with Adams-Bashforth** takes the linear terms
implicitly and the product from the last two steps, and is second order:

```js
{{#include lab/kuramoto-sivashinsky/solver.mjs:cnab2}}
```

**ETDRK4** takes the linear terms exactly, as `exp((k² - k⁴) Δt)`, and is fourth
order:

```js
{{#include lab/kuramoto-sivashinsky/solver.mjs:etdrk4}}
```

```js
{{#include lab/kuramoto-sivashinsky/solver.mjs:coefficients}}
```

## What it is checked against

There is no formula. The reference solves the same equation another way, with no
transform, no grid and a different time stepper:

```js
{{#include lab/kuramoto-sivashinsky/reference.mjs:galerkin}}
```

Chaos limits how long any two computations can agree: a difference in the last
digit grows like any other. The lab's error is small early on and grows with
time, however good the method.

## Convergence

The maximum error at time 5 on 128 nodes, for one long wave on a ring of 36:

```js
{{#include lab/kuramoto-sivashinsky/problem.mjs:study}}
```

<!-- convergence table -->
| Steps to time 5 | ETDRK4 | Crank-Nicolson, Adams-Bashforth |
|---|---|---|
| 5 | 1.27e-2 | 2.14e+0 |
| 10 | 6.64e-4 | 9.17e-2 |
| 20 | 3.06e-5 | 2.02e-2 |
| 40 | 5.86e-6 | 5.02e-3 |
| 80 | 8.43e-7 | 1.26e-3 |
<!-- end convergence table -->

The steps are Δt = 1, 1/2, 1/4, 1/8 and 1/16. ETDRK4 falls by about twenty
at each of the first two halvings and by less after them, and is more than a
hundred times closer than the other scheme at every step.

## Things to try

1. Watch **one long wave** break up into cells that split and merge for ever.
2. Set `L` to 6: every wave dies. Raise it slowly.
3. Start from **faint noise** and see which waves come up first.
4. Choose **explicit Euler**, then give it a step it can take: 0.001 on 64 nodes.
