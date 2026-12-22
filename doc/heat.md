# Heat equation

**[Open the lab](lab/heat/index.html)**

```text
u_t = α u_xx          0 ≤ x ≤ L,  t > 0
```

`u(x, t)` is the temperature of a rod at position `x` and time `t`, and `α > 0`
is its thermal diffusivity, in length² per time.

## Where it comes from

Take a short piece of the rod. Fourier's law says heat flows from hot to cold,
at a rate proportional to the slope: the flux is `q = -k u_x`. The piece warms by
what flows in at one end less what flows out at the other, so
`ρc u_t = -q_x = k u_xx`, and `α = k / ρc`.

This assumes a thin rod with insulated sides, so that temperature varies only
along it; material that is the same everywhere and does not change with
temperature; and no sources of heat inside.

The right side is the curvature of the temperature. A point warmer than the
average of its neighbours cools, and one cooler than them warms. So peaks fall,
dips fill, and sharp features vanish first. The same equation describes the
diffusion of molecules, the spread of the position of a random walker, and the
blurring of an image.

## Boundaries

| Choice | Condition | Meaning | Over a long time |
|---|---|---|---|
| Fixed ends (Dirichlet) | `u(0) = a`, `u(L) = b` | the ends are held at set temperatures | the straight line from `a` to `b` |
| Insulated (Neumann) | `u_x = 0` at both ends | no heat crosses the ends | the mean temperature everywhere |
| Periodic | `u(0) = u(L)`, and the same for `u_x` | the rod is bent into a ring | the mean temperature everywhere |

## The exact solution

A sine or cosine of wavenumber `k` keeps its shape and decays as
`exp(-α k² t)`. The initial temperature is a sum of such modes, and the equation
is linear, so the solution is the same sum with each term decayed. Fixed ends
take sines, after subtracting the straight line; insulated ends take cosines; a
ring takes both.

The lab computes the coefficients by quadrature from the initial condition,
including one you draw, and sums up to 400 modes. It shares no code with the
finite differences, so agreement between the two means something.

```js
{{#include lab/heat/exact.mjs:series}}
```

## The numerical methods

Cut the rod into `N` cells of width `Δx = L/N` and step time by `Δt`. The
curvature becomes a [second difference](differences.md):

```js
{{#include lab/stencil.mjs:laplacian}}
```

With `r = α Δt / Δx²`, one family of schemes covers the three the lab offers. It
differs only in how much of the second difference is taken at the new time:

| Scheme | θ | Cost of a step | Error | Stable when |
|---|---|---|---|---|
| Explicit (FTCS) | 0 | one pass | `O(Δt + Δx²)` | `r ≤ 1/2` |
| Crank-Nicolson | 1/2 | a tridiagonal solve | `O(Δt² + Δx²)` | always |
| Backward Euler | 1 | a tridiagonal solve | `O(Δt + Δx²)` | always |

```js
{{#include lab/heat/solver.mjs:step}}
```

A tridiagonal system is solved in `O(N)` by elimination. On a ring the two
corners are filled as well, which the Sherman-Morrison formula handles with a
second solve: see [linear solvers](linear_solvers.md).

## Stability

Put a single mode `exp(ikx)` into the scheme. Each step multiplies it by

```text
g = (1 - 4(1-θ) r s) / (1 + 4θ r s),     s = sin²(kΔx/2)
```

The mode grows without bound if `|g| > 1`. The worst case is the zigzag that
alternates from node to node, `s = 1`. For FTCS, `g = 1 - 4r` there, which is
below -1 once `r > 1/2`.

```js
{{#include lab/heat/solver.mjs:stability}}
```

So halving `Δx` in the explicit scheme forces `Δt` down fourfold. The implicit
schemes have no such limit, but stable is not the same as accurate:
Crank-Nicolson's `g` tends to -1 for large `r`, so sharp features flip sign every
step and ring.

```js
import assert from 'node:assert/strict';
import { step } from './lab/heat/solver.mjs';

const zigzag = Float64Array.of(0, 1, -1, 1, -1, 1, 0);
const largest = (u) => Math.max(...u.map(Math.abs));
let u = zigzag;
for (let i = 0; i < 100; i++) u = step(u, 0.6, 0, 'dirichlet');
assert.ok(largest(u) > 1000);

u = zigzag;
for (let i = 0; i < 100; i++) u = step(u, 0.6, 0.5, 'dirichlet');
assert.ok(largest(u) < 0.001);
```

## Convergence

The maximum error at time 1, for the Gaussian start with fixed ends, `α = 0.01`
and `L = 1`. FTCS keeps `r = 0.4`; the implicit schemes keep `Δt = 0.8 Δx`.

<!-- convergence table -->
| Cells | FTCS | Crank-Nicolson | Backward Euler |
|---|---|---|---|
| 16 | 8.46e-3 | 7.25e-3 | 1.29e-2 |
| 32 | 2.37e-3 | 1.73e-3 | 4.43e-3 |
| 64 | 5.99e-4 | 4.27e-4 | 1.76e-3 |
| 128 | 1.51e-4 | 1.07e-4 | 7.71e-4 |
| 256 | 3.77e-5 | 2.66e-5 | 3.58e-4 |
<!-- end convergence table -->

Halving `Δx` quarters the error of the first two: second order. Backward Euler
tends to first order, because its error in time comes to dominate. The lab's
**Measure** button draws this for whatever is set, using
[this code](lab/heat/convergence.mjs):

```js
{{#include lab/heat/convergence.mjs:refine}}
```

A start with jumps, such as the hot block, converges more slowly and less
regularly: a grid cannot say where between two nodes a jump is.

## Things to try

1. Choose **Hot block** and FTCS, set `r` just above 0.5 and press Play. The
   zigzag grows until it swamps the solution.
2. Switch to Crank-Nicolson and raise `r` to 10. Nothing blows up, but the
   corners ring.
3. Choose insulated ends and watch **Total heat** stay the same, then fixed ends
   and watch it leave.
4. Draw something jagged. The fine detail disappears long before the broad shape.
