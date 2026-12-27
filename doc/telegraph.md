# Telegraph equation

**[Open the lab](lab/telegraph/index.html)**

```text
V_xx = LC V_tt + (RC + LG) V_t + RG V          0 ≤ x ≤ ℓ,  t > 0
```

`V(x, t)` is the voltage along a transmission line with, per unit length, series
resistance `R`, series inductance `L`, leakage conductance `G` and capacitance
`C`.

## Where it comes from

Cut the line into short pieces. Along a piece the voltage drops across the
resistance and the inductance, and between the wires current is lost to leakage
and to charging the capacitance:

```text
-V_x = R I + L I_t          -I_x = G V + C V_t
```

Eliminating the current `I` gives the equation above. With `c = 1/√(LC)`,
`a = R/L` and `b = G/C` it reads

```text
V_tt + (a + b) V_t + a b V = c² V_xx
```

a [wave equation](wave.md) with damping. It assumes a uniform line, with
constants that do not depend on frequency.

## Distortion

In general different wavelengths fade and travel differently, and a pulse smears
into a tail. When `R/L = G/C` they do not: every wavelength fades at the same
rate and moves at `c`, so a signal arrives smaller and the same shape. Heaviside
found this, and it is why long telephone lines had coils added to raise `L`.

## Boundaries

| Choice | Condition | A pulse comes back |
|---|---|---|
| Shorted ends | `V = 0` | upside down |
| Open ends | `I = 0`, so `V_x = 0` | upright |
| Periodic | a loop | from the other side |

The start is a voltage, and a current: none, or the `V √(C/L)` that goes with a
wave travelling one way.

## The exact solution

Sines, cosines or both, as the ends demand. Each is then an ordinary damped
oscillator:

```js
{{#include lab/telegraph/exact.mjs:mode}}
```

```js
{{#include lab/telegraph/exact.mjs:series}}
```

## The numerical methods

```js
{{#include lab/telegraph/solver.mjs:step}}
```

```js
{{#include lab/telegraph/solver.mjs:stability}}
```

## Energy

The wires lose energy to heat, and the schemes lose it in step. This sum falls at
every step and never rises:

```js
{{#include lab/telegraph/solver.mjs:energy}}
```

A signal half way down a distortionless line has faded by `exp(-a t)`:

```js
import assert from 'node:assert/strict';
import { createSimulation } from './lab/telegraph/simulation.mjs';

// R/L = G/C = 0.4, c = 1/2, a pulse sent right from the middle for time 0.4.
const run = createSimulation({ R: 0.8, L: 2, G: 0.8, C: 2, courant: 0.8, cells: 200 });
run.advance(50);
const peak = run.u.indexOf(Math.max(...run.u));
assert.ok(Math.abs(peak * run.dx - (0.5 + run.time / 2)) <= run.dx);
assert.ok(Math.abs(run.u[peak] - Math.exp(-0.4 * run.time)) < 0.002);
```

## Convergence

The maximum error at time 1, for a Gaussian sent right on an open line with
`R = 0.6`, `L = C = 2`, `G = 0` and a Courant number of 0.8:

<!-- convergence table -->
| Cells | Leapfrog | Average acceleration |
|---|---|---|
| 16 | 7.35e-2 | 3.31e-1 |
| 32 | 9.43e-3 | 6.16e-2 |
| 64 | 1.76e-3 | 4.05e-3 |
| 128 | 4.05e-4 | 3.93e-4 |
| 256 | 9.90e-5 | 1.10e-4 |
<!-- end convergence table -->

Both are second order.

```js
{{#include lab/telegraph/convergence.mjs:refine}}
```

## Things to try

1. Send a signal with `G = 0` and watch the tail it leaves.
2. Raise `G` until `R/L = G/C`: the tail goes, and the signal fades faster.
3. Raise `L` with `R` fixed and see the signal slow and lose less.
4. Choose a shorted line, then an open one, and watch the reflection.
