# Shallow water equations

**[Open the lab](lab/shallow-water/index.html)**

```text
h_t + (h u)_x = 0
(h u)_t + (h u² + g h² / 2)_x = 0
```

`h` is the depth of water in a channel and `u` its velocity, the same from bed to
surface. In the lab `g = 1`.

This is a **capstone**: [finite volumes](finite_volumes.md) with HLL fluxes,
limiters and Heun's method, doing a job none of them was written for alone.

## Where it comes from

Conservation of water, and of momentum, for waves long compared with the depth:
tides, floods, tsunamis. It assumes the pressure is just the weight of the water
above, a level bed and no friction. Waves travel at `√(gh)` relative to the
water, so deep water overtakes shallow and fronts steepen into **bores**, as in
[Burgers](burgers.md).

## The exact solution

Two depths side by side split into two waves, each a bore or a smooth fan, with
uniform water between:

```js
{{#include lab/shallow-water/exact.mjs:middle}}
```

```js
{{#include lab/shallow-water/exact.mjs:riemann}}
```

The raised patch has no formula. It is compared with the same method on 1600
cells, which shows what a coarser grid costs and cannot catch a mistake in the
method.

## The numerical methods

```js
{{#include lab/shallow-water/solver.mjs:laws}}
```

The two forms agree wherever the water is smooth. Across a bore only the first is
right, because momentum is what is conserved there:

```js
import assert from 'node:assert/strict';
import { study } from './lab/shallow-water/problem.mjs';

const fine = (initial, scheme) => study({ initial, scheme }, 2, [200, 800]).map((row) => row.error);
// Refining helps the right form, and does nothing for the wrong one.
const [right, wrong] = [fine('meeting', 'minmod'), fine('meeting', 'primitive')];
assert.ok(right[1] < right[0] / 3 && wrong[1] > wrong[0] / 1.2);
// Where nothing breaks, both converge.
const smooth = fine('parting', 'primitive');
assert.ok(smooth[1] < smooth[0] / 2);
```

## Boundaries

The dam breaks and streams run on past the ends. The raised patch is in a closed
tank, whose walls reflect it.

## Convergence

The mean error in depth at time 2:

<!-- convergence table -->
| Cells | Dam, limited | Dam, first order | Dam, depth and velocity | Raised patch |
|---|---|---|---|---|
| 100 | 2.77e-3 | 1.31e-2 | 5.68e-3 | 2.88e-3 |
| 200 | 1.33e-3 | 7.84e-3 | 3.85e-3 | 1.19e-3 |
| 400 | 8.18e-4 | 4.90e-3 | 3.19e-3 | 4.70e-4 |
| 800 | 3.95e-4 | 2.80e-3 | 2.89e-3 | 1.71e-4 |
<!-- end convergence table -->

With jumps in the solution no method does better than first order.

## Things to try

1. Break the **dam**: a bore runs down, a fan runs back.
2. Switch to **depth and velocity** and watch the bore drift from the exact one.
3. Break it onto a **dry bed**: the front runs at `2√(gh)`.
4. Watch the **raised patch** split, hit the walls and return.
