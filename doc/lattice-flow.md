# Lattice Boltzmann flow

**[Open the lab](lab/lattice-flow/index.html)**

The flows of the [Navier-Stokes lab](navier-stokes.md), solved a second way. The
[lattice Boltzmann method](lattice_boltzmann.md) never mentions `u_t`, pressure
or `∇ · u = 0`: particles at each node collide and move to the next one, and a
fluid comes out. This is a **capstone**: the two methods run side by side from
the same start, on the same cells.

## Where it comes from

A gas is particles colliding, and Boltzmann's equation says how the number of
them at each speed changes. A fluid does not care about the details, so keep only
nine speeds that carry a particle exactly to a neighbouring node, and replace
collisions by relaxation towards equilibrium.

## Units

The nodes are the middles of the projection method's cells, `h` apart. A speed of
1 in the flow is `u0` spacings a step on the lattice, so a step takes `u0 h`, and
the collision time follows from the viscosity:

```text
dt = u0 h          tau = 1/2 + 3 ν u0 / h
```

The density is `1` plus a small change that plays the part of the pressure,
`p = ρ/3` in lattice units. That change grows with `u0²`: a lattice fluid is a
little compressible, and the lab shows by how much.

## The sides

What would leave the lattice is turned into what comes back:

```js
{{#include lab/lattice.mjs:links}}
```

A wall or the cylinder sends a density back the way it came, which holds the
fluid still half way to the wall. The lid adds its own momentum to what it sends
back. A slip side throws it back as a mirror does. Where the flow enters, what
comes in is the equilibrium of the far stream, which also lets pressure waves
out; holding the velocity there by bouncing back reflects them, and with a small
viscosity they grow until the run is lost. Where the flow leaves, the density is
held at 1.

## Three collisions

With one relaxation time (**BGK**) every part of a density relaxes over `tau`.
With **two**, the part that differs between opposite velocities has a time of its
own, chosen to put walls in the right place. The **regularised** collision keeps
only the stress of the departure from equilibrium:

```js
{{#include lab/lattice.mjs:regularised}}
```

The choice matters on coarse grids. The cylinder is 5 cells across at the lab's
default, and at Reynolds number 150 `tau` is 0.51. BGK and two relaxation times
blow up within a few time units; the regularised collision sheds eddies. It is
not better everywhere: in the box at Reynolds number 400 on 32 cells it never
settles, while the other two do. On 64 cells it does.

## Measuring the shedding

```js
{{#include lab/lattice-flow/problem.mjs:strouhal}}
```

## What it is checked against

The projection method of the Navier-Stokes lab, which shares no code with the
lattice, the exact fading vortices and the published value for the box. The two
methods shed eddies at the same rate:

```js
import assert from 'node:assert/strict';
import { race } from './lab/lattice-flow/problem.mjs';

const run = race({ reynolds: 100 });
while (run.time < 14) run.advance(64);
const { strouhal, otherStrouhal } = run.measure();
assert.ok(Math.abs(strouhal - otherStrouhal) < 0.005);
assert.ok(Math.abs(strouhal - 0.17) < 0.01);
```

The pictures need not match point for point: the eddies of two runs leave at the
same rate but not at the same moment, so the mean difference behind a cylinder
stays well above zero.

## Convergence

The largest error in velocity for the fading vortices at time 0.5, Reynolds
number 150. The lattice speed falls with the spacing, so that the error of
compressibility falls with that of the grid. On the finer grids all three are
second order or better:

<!-- convergence table -->
| Cells | Regularised | BGK | Two relaxation times |
|---|---|---|---|
| 16 | 4.14e-2 | 1.11e-2 | 5.50e-2 |
| 32 | 7.69e-3 | 8.40e-3 | 1.02e-2 |
| 64 | 1.50e-3 | 1.50e-3 | 1.67e-3 |
<!-- end convergence table -->

## Things to try

1. Watch the **cylinder** shed, then choose **BGK** and watch it blow up.
2. Keep BGK and set the Reynolds number to 20: it is steady, and agrees closely.
3. Set the lattice speed to 0.05: the density changes much less, for twice the
   steps.
4. In the **box** at Reynolds number 100, compare both centre values with the
   published one.
