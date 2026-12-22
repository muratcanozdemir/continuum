# Wave equation

**[Open the lab](lab/wave/index.html)**

```text
u_tt = c² u_xx          0 ≤ x ≤ L,  t > 0
```

`u(x, t)` is the sideways displacement of a string at position `x` and time `t`,
and `c > 0` is the speed of waves on it.

## Where it comes from

Take a short piece of a stretched string. The tension `T` pulls on both its ends
along the string. Where the slope is the same at both ends the two pulls cancel;
where it differs, what is left over is `T u_xx` per unit length. Newton's law
gives `ρ u_tt = T u_xx`, so `c² = T / ρ`.

This assumes small slopes, a tension that does not change as the string moves,
a uniform string, no stiffness and no friction.

The equation is second order in time, so it takes two things to start it: the
displacement and the velocity. The lab offers four pairs: released from rest,
travelling right, travelling left, and struck, which is flat but moving.

## Boundaries

| Choice | Condition | A pulse comes back |
|---|---|---|
| Fixed ends | `u = 0` | upside down |
| Free ends | `u_x = 0` | upright |
| Periodic | `u(0) = u(L)`, and the same for `u_x` | from the other side |

## The exact solution

Any function of `x - ct` or of `x + ct` solves the equation: a shape that moves
right or left without changing. D'Alembert's formula puts them together for any
start `u(x, 0) = f(x)`, `u_t(x, 0) = g(x)`:

```text
u(x, t) = [f(x - ct) + f(x + ct)] / 2  +  [H(x + ct) - H(x - ct)] / 2c,     H' = g
```

It holds on the whole line. A boundary is met by continuing `f` and `g` past the
ends: odd about a fixed end, so that the two halves cancel there; even about a
free one; repeating on a ring.

```js
{{#include lab/wave/exact.mjs:extend}}
```

```js
{{#include lab/wave/exact.mjs:dalembert}}
```

## The numerical methods

Cut the string into `N` cells and take second differences in space and in time.
With the Courant number `C = c Δt / Δx` and `D2 u = u[i-1] - 2u[i] + u[i+1]`,
the lab's three schemes differ in how much of the curvature they take from the
states before and after:

| Scheme | θ | Cost of a step | Error | Stable when |
|---|---|---|---|---|
| Leapfrog | 0 | one pass | `O(Δt² + Δx²)` | `C ≤ 1` |
| Average acceleration | 1/4 | a tridiagonal solve | `O(Δt² + Δx²)` | always |
| Implicit | 1/2 | a tridiagonal solve | `O(Δt² + Δx²)` | always |

```js
{{#include lab/wave/solver.mjs:step}}
```

## Energy

A string does not lose energy, and none of these schemes does either. Each keeps
this sum exactly, up to rounding, at any step it is stable at:

```js
{{#include lab/wave/solver.mjs:energy}}
```

The schemes can also be run backwards to where they started. They do not damp:
what goes wrong with them is the timing.

## Stability and dispersion

Put a single mode `exp(ikx)` into the scheme. It turns at a frequency `ω` that
is not quite `ck`:

```js
{{#include lab/wave/solver.mjs:dispersion}}
```

For leapfrog with `C > 1` the right side passes 1 for short waves, there is no
real `ω`, and they grow without bound:

```js
{{#include lab/wave/solver.mjs:stability}}
```

Where the scheme is stable, short waves mostly travel too slowly, so a sharp
pulse sheds a train of ripples behind it. At `C = 1` leapfrog has no dispersion
at all, and a string released from rest is exact at every node, to rounding:

```js
import assert from 'node:assert/strict';
import { createSimulation } from './lab/wave/simulation.mjs';
import { phaseSpeed } from './lab/wave/solver.mjs';

const run = createSimulation({ courant: 1 });
run.advance(500);
// The Gaussian is not quite zero at the ends, where the string is held: 3e-9.
assert.ok(run.measure().error < 1e-8);

// Four nodes to a wavelength, at C = 0.5: leapfrog and the implicit scheme.
assert.equal(phaseSpeed(Math.PI / 2, 0.5, 0).toFixed(2), '0.92');
assert.equal(phaseSpeed(Math.PI / 2, 0.5, 0.5).toFixed(2), '0.82');
```

## Convergence

The maximum error at time 1, for a Gaussian pulse travelling right on a string
with fixed ends, `c = 0.5`, `L = 1` and `C = 0.8`:

<!-- convergence table -->
| Cells | Leapfrog | θ = 1/4 | θ = 1/2 |
|---|---|---|---|
| 16 | 1.50e-1 | 3.92e-1 | 5.10e-1 |
| 32 | 4.00e-2 | 2.07e-1 | 3.09e-1 |
| 64 | 9.89e-3 | 6.07e-2 | 1.08e-1 |
| 128 | 2.46e-3 | 1.55e-2 | 2.84e-2 |
| 256 | 6.17e-4 | 3.90e-3 | 7.18e-3 |
<!-- end convergence table -->

Halving `Δx` and `Δt` together quarters all three. The implicit schemes are the
less accurate at the same step: they delay short waves more. At particular
times the leading error can cancel, and **Measure** then reports a higher order.

```js
{{#include lab/wave/convergence.mjs:refine}}
```

## Things to try

1. Send a Gaussian **travelling right** into a fixed end, then a free one.
2. Choose **Hot block** with leapfrog and `C = 1`, released from rest: the two
   halves stay square. Lower `C` to 0.5 and they fray.
3. Set `C` just above 1 and press Play.
4. **Strike** a string with free ends. Nothing holds it, so it drifts away.
5. Watch **Energy** stay the same whatever you choose, as long as it is stable.
