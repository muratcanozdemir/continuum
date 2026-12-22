# Navier-Stokes and Euler equations

**[Open the lab](lab/navier-stokes/index.html)**

```text
u_t + (u · ∇) u = -∇p + ν ∇²u
∇ · u = 0
```

`u` is the velocity of a fluid of constant density, `p` its pressure over that
density and `ν` its viscosity. With `ν = 0` these are the **Euler equations**.

This is a **capstone**, made from [staggered grids](staggered.md), the limiters of
[finite volumes](finite_volumes.md), Heun's method and the
[over-relaxation](iterative.md) of the Poisson problem.

## Where it comes from

Newton's law for each bit of fluid, carried along by the flow itself, with
friction between neighbouring layers, and nothing piling up anywhere. The
pressure has no equation of its own: it is whatever keeps `∇ · u = 0`. What
decides the character of a flow is the **Reynolds number**, speed times size over
`ν`.

## The numerical method

Velocities live on the faces of the cells and pressure in their middles. Each
stage carries momentum,

```js
{{#include lab/navier-stokes/solver.mjs:carried}}
```

```js
{{#include lab/navier-stokes/solver.mjs:momentum}}
```

and then removes the part that would pile fluid up:

```js
{{#include lab/navier-stokes/solver.mjs:project}}
```

```js
{{#include lab/navier-stokes/solver.mjs:step}}
```

## What it is checked against

An exact solution, vortices that only fade:

```js
{{#include lab/navier-stokes/exact.mjs:taylor-green}}
```

A published table for a box whose lid slides, and for the cylinder, Euler's flow,
which is symmetric front to back and so pushes on it not at all:

```js
{{#include lab/navier-stokes/exact.mjs:potential}}
```

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/navier-stokes/problem.mjs';
import { GHIA_CENTRE } from './lab/navier-stokes/exact.mjs';

const run = simulate(problem, { initial: 'cavity', reynolds: 100 });
run.advance(Math.ceil(16 / run.dt));
assert.ok(Math.abs(run.measure().centre - GHIA_CENTRE[100]) < 0.002);
```

Behind the cylinder at Reynolds number 150 the eddies leave at a Strouhal number,
frequency times diameter over speed, of about 0.18, as experiments find. The
cylinder here is a staircase of cells in a channel three diameters high on each
side, so expect a few per cent, not three figures.

## Convergence

The largest error in velocity for the fading vortices at time 0.5, Reynolds
number 150:

<!-- convergence table -->
| Cells | Error |
|---|---|
| 16 | 6.64e-3 |
| 32 | 2.02e-3 |
| 64 | 4.78e-4 |
<!-- end convergence table -->

## Things to try

1. Watch the **cylinder**: the wake is symmetric at first, then begins to swing.
2. Set the Reynolds number to 20: it never swings.
3. Set it to 0 and compare with Euler's flow below.
4. In the **box**, show the vorticity and watch the main eddy form.
