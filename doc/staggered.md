# Staggered grids

Some pairs of quantities drive each other: each changes by the slope of the
other. Electric and magnetic fields do, and so do the velocity and pressure of a
fluid or of sound. Keeping both on the same nodes takes each slope over two
cells, and lets a zigzag hide in the grid. Keeping one between the nodes of the
other, and half a step off in time, takes every slope over one cell:

```js
{{#include lab/staggered.mjs:leapfrog}}
```

It is second order, stable for `C ≤ 1`, and exact at `C = 1`. A wave
`exp(i(kx - ωt))` passes through it with

```text
sin(ω Δt / 2) = C sin(k Δx / 2)
```

Above `C = 1` the right side can exceed 1, no real `ω` satisfies it, and the
wave grows. At `C = 1` the two sines have the same argument, so every wave moves
at the true speed. Below it the short waves lag.

This is Yee's arrangement in one dimension. [Maxwell](maxwell.md) uses it in two,
and [Navier-Stokes](navier-stokes.md) staggers velocity and pressure the same way
in space; each has its own solver.

```js
import assert from 'node:assert/strict';
import { energy, step } from './lab/staggered.mjs';

let u = Float64Array.from({ length: 50 }, (_, i) => Math.exp(-(((i - 25) / 4) ** 2)));
let v = new Float64Array(50);
const before = energy(u, v, 0.9);
for (let i = 0; i < 500; i++) [u, v] = step(u, v, 0.9);
assert.ok(Math.abs(energy(u, v, 0.9) / before - 1) < 1e-9);
```
