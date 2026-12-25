# Differences and boundaries

Almost every equation here has a `u_xx` in it. On nodes `Δx` apart it is

```text
u_xx ≈ (u[i-1] - 2u[i] + u[i+1]) / Δx²,     with an error of order Δx²
```

At the two ends there is a neighbour missing, and the boundary condition says
what to put there:

| Kind | Condition | The missing neighbour |
|---|---|---|
| Dirichlet | `u` is given | none needed: the end never changes |
| Neumann | `u_x = 0` | a mirror of the one inside |
| Periodic | the line is a ring | the node at the other end |

```js
{{#include lab/stencil.mjs:laplacian}}
```

## Where it comes from

Taylor's series on both sides of a node, added, leaves

```text
u(x - Δx) - 2u(x) + u(x + Δx) = Δx² u'' + Δx⁴ u'''' / 12 + ...
```

The odd terms cancel, so the error after dividing by `Δx²` is `Δx² u'''' / 12`:
halve the spacing and it falls fourfold. This needs `u` to have four
derivatives. At a jump or a corner the order is lower.

A mirrored end keeps the order, because the mirror is a centred difference for
`u_x = 0`. A one-sided difference there would not.

## Taking it at the new time

An implicit scheme evaluates the difference at the time it is stepping to, and
so has a system to solve, `(1 - k D2) x = rhs`:

```js
{{#include lab/stencil.mjs:implicit}}
```

The matrix has `1 + 2k` on its diagonal and `-k` beside it. For `k > 0` the
diagonal outweighs the rest of its row, so there is always one answer, and the
[linear solvers](linear_solvers.md) find it without pivoting.

## What it does to a wave

On a ring, `cos(θi)` is turned into itself times `-4 sin²(θ/2)`, where the true
second derivative would give `-θ²`. Here `θ = k Δx` is the phase a wave gains
from one node to the next. A long wave is taken almost exactly, with a relative
error of about `θ² / 12`; the zigzag, `θ = π`, gets `-4` in place of `-π²`. The
stability and dispersion of the difference schemes in the equation pages come
from this number:

```js
import assert from 'node:assert/strict';
import { secondDifference } from './lab/stencil.mjs';

const theta = (2 * Math.PI * 3) / 24;
const u = Float64Array.from({ length: 25 }, (_, i) => Math.cos(theta * i));
const factor = -4 * Math.sin(theta / 2) ** 2;
for (let i = 0; i <= 24; i++) {
  assert.ok(Math.abs(secondDifference(u, i, 'periodic') - factor * u[i]) < 1e-12);
}
```

Used by the [heat](heat.md), [heat on a plate](heat-plate.md), [wave](wave.md),
[membrane](membrane.md),
[telegraph](telegraph.md), [sine-Gordon](sine-gordon.md),
[Fisher-KPP](fisher.md), [Allen-Cahn](allen-cahn.md) and
[Gray-Scott](gray-scott.md) equations.
