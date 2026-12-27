# Geodesics in a curved spacetime

**[Open the lab](lab/geodesics/index.html)**

```text
d²x^μ/ds² + Γ^μ_αβ (dx^α/ds)(dx^β/ds) = 0
```

Einstein's equations, `G_μν = 8πG T_μν`, say how matter curves spacetime. Solving
them is beyond a browser. This lab starts where one can: take their simplest
solution, Schwarzschild's, for the space around a ball of mass `M`, and let things
fall freely in it. Units are such that `G = c = M = 1`.

This is a **capstone**: [integrators](integrators.md), here for an ordinary
differential equation, since a path depends on one variable only.

## Where it comes from

Free fall follows the straightest line there is in curved spacetime. In
Schwarzschild's, two things stay the same along it, the energy `E` and the angular
momentum `L`, and one equation is left:

```js
{{#include lab/geodesics/solver.mjs:force}}
```

The last term is what Newton does not have. It makes orbits fail to close,
bends light twice as much as a Newtonian guess, and below `r = 6` leaves no
stable circle. At `r = 2` is the horizon.

## What is known exactly

The angle swept from one closest approach to the next, as an integral:

```js
{{#include lab/geodesics/exact.mjs:orbit}}
```

and the bending of light:

```js
{{#include lab/geodesics/exact.mjs:light}}
```

```js
import assert from 'node:assert/strict';
import { ray } from './lab/geodesics/exact.mjs';

// Far from the mass: Einstein's 4M/b, the figure the 1919 eclipse tested.
assert.ok(Math.abs(ray(1000).bending - 0.004) < 2e-5);
// Close in, light can turn right round.
assert.ok(ray(5.2).bending > 2 * Math.PI);
```

## The numerical methods

```js
{{#include lab/geodesics/solver.mjs:schemes}}
```

## Convergence

How far from the exact place a path is after one orbit. A cell here is one step.
The dashed path in the lab, and the error beside the run, are instead against
Runge-Kutta with a tenth of the step: it shares the force with all three schemes
and cannot catch a mistake in it.

<!-- convergence table -->
| Steps per orbit | Runge-Kutta | Leapfrog | Euler |
|---|---|---|---|
| 200 | 1.58e-5 | 6.33e-2 | 1.36e+1 |
| 400 | 7.50e-7 | 1.58e-2 | 7.05e+0 |
| 800 | 3.92e-8 | 3.96e-3 | 3.46e+0 |
| 1600 | 2.21e-9 | 9.89e-4 | 1.70e+0 |
<!-- end convergence table -->

## Things to try

1. Lower the **closest approach** and watch the orbit's long axis swing round.
2. Aim **light** just above and just below `b = 5.196`.
3. Set the **circle** to 7, then to 5.
4. Choose **explicit Euler**: the orbit winds outwards, which no orbit does.
