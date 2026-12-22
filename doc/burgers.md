# Burgers equation

**[Open the lab](lab/burgers/index.html)**

```text
u_t + u u_x = ν u_xx          0 ≤ x ≤ L,  t > 0
```

`u(x, t)` is a velocity, carried along by itself, and `ν ≥ 0` is the viscosity.
With `ν = 0` the equation is often written as a conservation law,
`u_t + (u²/2)_x = 0`.

## Where it comes from

A particle of a fluid with no pressure keeps its velocity: `u_t + u u_x = 0`
says just that, the time derivative following the particle. Friction between
neighbouring particles adds `ν u_xx`. It is the momentum equation of a fluid
with the pressure and the other directions taken away, and it is also a model of
traffic and of anything else whose speed depends on how much of it there is.

It keeps what makes fluids hard, the nonlinear term, and drops the rest.

## Steepening and shocks

Faster parts catch up with slower ones. Until they do, each value travels at its
own speed, so `u(x, t) = u0(x - u t)`. Where `u0` falls, the paths cross at
`t = -1 / min u0'`:

```js
{{#include lab/burgers/exact.mjs:breaking}}
```

From then on there is no smooth solution. A **shock** forms, a jump that moves at
the mean of the values on its two sides, `(u_l + u_r) / 2`, which is what
conserving `u` requires. Where `u0` rises in a jump, the opposite happens: the
paths spread apart into a **rarefaction**, a ramp `u = x/t`. A jump that stayed
a jump there would also conserve `u`, and is ruled out because no amount of
viscosity, however small, would leave it.

## Boundaries

| Choice | Condition | Meaning |
|---|---|---|
| Periodic | `u(0) = u(L)` | the channel is bent into a ring |
| Open ends | each end has a neighbour equal to itself | what arrives leaves |

## The exact solution

There is one for any start, after shocks too. Integrate the initial condition to
`U` and weigh every starting point `y` by `U(y) + (x - y)²/2t`:

```js
{{#include lab/burgers/exact.mjs:potential}}
```

```js
{{#include lab/burgers/exact.mjs:hopf}}
```

With viscosity this is the Cole-Hopf transformation, which turns the equation
into the [heat equation](heat.md). Without it, the least value is the limit as
`ν` goes to zero, found by Lax and by Hopf.

## The numerical methods

A shock has no derivative, so differences are taken of the flux `u²/2` between
cells. What one cell loses the next gains, and the total is kept:

```js
{{#include lab/burgers/solver.mjs:fluxes}}
```

| Scheme | Error when smooth | At a shock | At a rarefaction |
|---|---|---|---|
| Godunov | first order | sharp, no oscillation | correct |
| Lax-Friedrichs (local) | first order | wider, no oscillation | correct |
| MacCormack | second order | oscillates | can hold a false jump |
| Upwind on `u u_x` | first order | **wrong speed** | correct |

The last is what one writes first: `u u_x` with `u_x` taken from upwind. It is
fine while the solution is smooth and wrong for good once it is not.

```js
{{#include lab/burgers/solver.mjs:step}}
```

## Stability

The limit involves the largest speed, and for viscosity the square of the cell:

```js
{{#include lab/burgers/solver.mjs:timestep}}
```

The non-conservative scheme on a step from 1 down to 0 does not move it at all,
because the node ahead of the step has `u = 0`:

```js
import assert from 'node:assert/strict';
import { createSimulation } from './lab/burgers/simulation.mjs';

const front = (scheme) => {
  const run = createSimulation({ scheme, initial: 'shock', boundary: 'open', cells: 100 });
  run.advance(Math.round(0.5 / run.dt));
  return run.u.findIndex((v) => v < 0.5) * run.dx;
};
// It starts at 0.3, and at speed 1/2 is at 0.55 by time 0.5.
assert.ok(Math.abs(front('godunov') - 0.55) < 0.02);
assert.ok(Math.abs(front('advective') - 0.3) < 0.02);
```

## Convergence

The L1 error for the Gaussian on a ring at time 0.06, before its shock forms,
with `ν = 0` and `S = 0.8`:

<!-- convergence table -->
| Cells | Godunov | Lax-Friedrichs | MacCormack |
|---|---|---|---|
| 32 | 1.06e-2 | 1.35e-2 | 5.07e-3 |
| 64 | 4.75e-3 | 5.57e-3 | 1.28e-3 |
| 128 | 2.41e-3 | 2.64e-3 | 3.40e-4 |
| 256 | 1.22e-3 | 1.28e-3 | 8.73e-5 |
| 512 | 6.02e-4 | 6.18e-4 | 2.17e-5 |
<!-- end convergence table -->

MacCormack is second order here and first order once there is a shock, as every
scheme is that conserves `u`: a jump is placed to within a cell. The error is
measured by its integral because its largest value, at the jump, does not fall.

```js
{{#include lab/burgers/convergence.mjs:refine}}
```

## Things to try

1. Play the **Gaussian** and watch its front steepen until the time shown.
2. Run the **Step down** with Godunov, then with the upwind scheme.
3. Run the **Step up** with open ends and MacCormack.
4. Add a little viscosity: the shock gets a width, MacCormack stops oscillating,
   and every scheme agrees on the speed.
5. Draw a shape that is negative on the right and positive on the left.
