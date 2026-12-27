# Sine-Gordon equation

**[Open the lab](lab/sine-gordon/index.html)**

```text
u_tt = u_xx - sin u
```

`u` is an angle. The speed of small waves is 1.

## Where it comes from

Hang a row of pendulums from a twisted rubber band. Each is pulled down by its
weight, `-sin u`, and sideways by its neighbours, `u_xx`. The same equation
describes the phase across a long superconducting junction, and dislocations in
a crystal. The name is a pun on [Klein-Gordon](klein-gordon.md), which it becomes
for small angles.

## Solitons

A row can be twisted by a full turn. The twist cannot unwind, and it travels
without spreading: a **kink**. Two kinks pass through one another and come out
with their shapes unchanged, only shifted, which linear waves do trivially and
nonlinear ones almost never. There are formulas:

```js
{{#include lab/sine-gordon/exact.mjs:solitons}}
```

## Boundaries

The formulas hold their own values at the ends. A lump or a drawing has free
ends.

Those two have no formula. Their reference is Runge-Kutta on a grid twice as
fine. It takes the curvature with the same second difference as the schemes, so
it cannot catch a mistake in that.

## The numerical methods

```js
{{#include lab/sine-gordon/solver.mjs:step}}
```

```js
{{#include lab/sine-gordon/solver.mjs:energy}}
```

The energy of a nonlinear equation is not kept exactly by these schemes, but it
stays close for ever instead of drifting:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/sine-gordon/problem.mjs';

const run = simulate(problem, { initial: 'breather', v: 0.5 });
const before = run.measure().energy;
run.advance(2000);
assert.ok(Math.abs(run.problem.measures().energy / before - 1) < 0.01);
```

## Convergence

The maximum error at time 4 for a kink at speed 0.5:

<!-- convergence table -->
| Cells | Leapfrog | Semi-implicit |
|---|---|---|
| 100 | 1.22e-2 | 1.94e-2 |
| 200 | 3.01e-3 | 4.70e-3 |
| 400 | 7.51e-4 | 1.17e-3 |
| 800 | 1.88e-4 | 2.92e-4 |
<!-- end convergence table -->

## Things to try

1. Watch a **kink meet an antikink**: they pass through each other.
2. Watch **two kinks**: they bounce.
3. A **breather** is a bound pair that swings for ever. Change its frequency.
4. Release a **lump** and see what it breaks into.
