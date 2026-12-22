# Staggered grids

Some pairs of quantities drive each other: each changes by the slope of the
other. Electric and magnetic fields do, and so do the velocity and pressure of a
fluid or of sound. Keeping both on the same nodes takes each slope over two
cells, and lets a zigzag hide in the grid. Keeping one between the nodes of the
other, and half a step off in time, takes every slope over one cell:

```js
{{#include lab/staggered.mjs:leapfrog}}
```

It is second order, stable for `C ≤ 1`, and exact at `C = 1`. This is Yee's
arrangement in one dimension.

```js
import assert from 'node:assert/strict';
import { energy, step } from './lab/staggered.mjs';

let u = Float64Array.from({ length: 50 }, (_, i) => Math.exp(-(((i - 25) / 4) ** 2)));
let v = new Float64Array(50);
const before = energy(u, v, 0.9);
for (let i = 0; i < 500; i++) [u, v] = step(u, v, 0.9);
assert.ok(Math.abs(energy(u, v, 0.9) / before - 1) < 1e-9);
```
