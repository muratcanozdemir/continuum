# Lattice Boltzmann

A fluid without the [Navier-Stokes equations](navier-stokes.md) in the program.
At each node sit particles with nine velocities. In every step they collide,
which pulls them towards an equilibrium, and then move to the neighbouring node.
Their average behaves as a viscous fluid of low speed.

## The lattice

```js
{{#include lab/lattice.mjs:lattice}}
```

## One step

```js
{{#include lab/lattice.mjs:step}}
```

The time `tau` that a collision takes sets the viscosity, `(tau - 1/2) / 3`.
Mass is kept exactly:

```js
import assert from 'node:assert/strict';
import { atEquilibrium, moments, stepper } from './lab/lattice.mjs';

const next = stepper({ nx: 16, ny: 16, tau: 0.8, walls: true, force: 1e-5 });
let f = atEquilibrium(16, 16, (x, y) => [1 + 0.01 * Math.sin(x + y), 0, 0]);
const mass = () => moments(f).rho.reduce((a, b) => a + b);
const before = mass();
for (let i = 0; i < 200; i++) f = next(f);
assert.ok(Math.abs(mass() - before) < 1e-10);
assert.ok(moments(f).u.some((u) => u > 1e-4));
```

## Against exact flows

Vortices that only fade solve Navier-Stokes exactly:

```js
{{#include lab/lattice.mjs:taylor-green}}
```

The error in their velocity, relative to their speed, with `tau = 0.8`. It falls
at second order:

<!-- convergence table -->
| Cells | Velocity |
|---|---|
| 16 | 7.73e-3 |
| 32 | 1.91e-3 |
| 64 | 4.79e-4 |
| 128 | 1.19e-4 |
<!-- end convergence table -->

Between two walls under a force the flow is a parabola. Bouncing back puts the
wall in slightly the wrong place, by an amount that falls with the square of the
spacing and vanishes altogether at `tau = 1/2 + √3/4`.

## Where it fails

As `tau` comes near 1/2 the viscosity goes to nothing and the collisions no
longer damp anything: a fast shear then blows up. The speed must also stay well
below that of sound on the lattice, `1/√3`.
