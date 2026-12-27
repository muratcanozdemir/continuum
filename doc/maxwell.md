# Maxwell's equations

**[Open the lab](lab/maxwell/index.html)**

```text
Hx_t = -Ez_y
Hy_t =  Ez_x
ε Ez_t = Hy_x - Hx_y
```

Waves whose electric field points out of the plane, in units where light in
vacuum has speed 1. `ε` is what the material is: its refractive index is `√ε`.

This is a **capstone**: [staggered grids](staggered.md) in two dimensions.

## Where it comes from

Faraday: a changing magnetic field turns the electric one. Ampère and Maxwell:
and the other way round. Put one in the other and each component obeys the
**electromagnetic wave equation**, `ε E_tt = ∇²E`, which is the
[membrane](membrane.md). Metal holds `E` at zero.

## Yee's grid

`E` on the nodes, each part of `H` half way between them, `E` and `H` half a step
apart in time. Every derivative is then a centred difference:

```js
{{#include lab/maxwell/solver.mjs:magnetic}}
```

```js
{{#include lab/maxwell/solver.mjs:electric}}
```

Two things hold exactly, not just nearly: `div H` stays zero, and this energy
stays the same.

```js
{{#include lab/maxwell/solver.mjs:energy}}
```

And the grid's `E` is exactly the leapfrog solution of the wave equation:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem as yee } from './lab/maxwell/problem.mjs';
import { problem as membrane } from './lab/membrane/problem.mjs';

const fields = simulate(yee, { initial: 'mode', cells: 32, courant: 0.5 });
const sheet = simulate(membrane, { initial: 'mode', cells: 32, courant: 0.5, speed: 1 });
fields.advance(50);
sheet.advance(50);
assert.ok(sheet.u.every((v, k) => Math.abs(v - fields.u[k]) < 1e-12));
```

## What it is checked against

A mode of a metal box, and a released pulse as a sum of all of them:

```js
{{#include lab/maxwell/exact.mjs:mode}}
```

A flat pulse meeting glass:

```js
{{#include lab/maxwell/exact.mjs:fresnel}}
```

The slits and the lens have no formula, and the glass has none once the echo
reaches the wall: there the lab compares with the same method on a grid twice as
fine, which cannot catch a mistake in the method.

## Convergence

The largest error in `E` at time 0.5:

<!-- convergence table -->
| Cells | Mode | Pulse | Glass |
|---|---|---|---|
| 64 | 9.58e-4 | 1.82e-2 | 1.48e-1 |
| 128 | 2.32e-4 | 4.40e-3 | 6.18e-2 |
| 256 | 5.80e-5 | 1.09e-3 | 1.44e-2 |
<!-- end convergence table -->

A sharp pulse, only a few cells wide, travels at slightly the wrong speed on the
grid, so its error falls slowly until the cells are small.

## Things to try

1. Send the flat pulse into **glass** and watch a third of it return, inverted.
2. Watch the **two slits** interfere.
3. Follow the pulse through the **lens** and see it focus.
4. Raise `cΔt/h` above 0.707.
