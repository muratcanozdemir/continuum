# Vibrating membrane

**[Open the lab](lab/membrane/index.html)**

```text
u_tt = c² (u_xx + u_yy)          on the unit square
```

`u(x, y, t)` is the displacement of a stretched sheet, a drum head, and `c` the
speed of waves on it. The edges are held, `u = 0`, or free to ride up and down with
no slope across them.

## Where it comes from

The argument for the [string](wave.md), in two directions: tension pulls on every
side of a small patch, and what does not cancel is the curvature. It assumes
small slopes, uniform tension and no damping.

## Modes

The square has standing patterns `sin(mπx) sin(nπy)`, swinging at
`c π √(m² + n²)`. Unlike a string's, these frequencies are not whole multiples of
the lowest, which is why a drum does not sound like a note. With free edges the
patterns are `cos(mπx) cos(nπy)`, the flat one among them. Any start is a sum of
them, and that sum, carried on without end, is the exact solution. The lab cuts
it at 47 waves in each direction:

```js
{{#include lab/modes2d.mjs:modes}}
```

A smooth start, a bump or a single mode, loses nothing to the cut. A start with
sharp edges, the square or one you draw, loses much, for the membrane never
damps the fine waves. For the square, the sum the lab shows and one cut at 127
waves differ by more than 0.1 at time 1. For those starts the lower picture and
**Max error** are only rough, and **Measure** does not show the order of a
scheme.

## The numerical methods

```js
{{#include lab/membrane/solver.mjs:step}}
```

[Grids](grids.md) in two dimensions halve leapfrog's limit on `C²`:

```js
import assert from 'node:assert/strict';
import { isStable } from './lab/membrane/solver.mjs';

assert.ok(isStable(0.7, 'leapfrog') && !isStable(0.72, 'leapfrog'));
assert.ok(isStable(5, 'implicit'));
```

## Convergence

The maximum error at time 1, for a bump with `c = 0.5` and `C = 0.6`:

<!-- convergence table -->
| Cells | Leapfrog | Implicit |
|---|---|---|
| 16 | 5.20e-2 | 1.29e-1 |
| 32 | 1.45e-2 | 4.13e-2 |
| 64 | 3.52e-3 | 1.06e-2 |
| 128 | 8.61e-4 | 2.66e-3 |
<!-- end convergence table -->

## Things to try

1. Release **a bump** and watch rings cross and come back inverted.
2. Choose **one mode** and see its lines of rest stay still.
3. Drag on the upper picture to draw a start. The lower one is the exact solution.
4. Raise `C` above 0.707.
5. Free the edges: what comes back is no longer turned over.
