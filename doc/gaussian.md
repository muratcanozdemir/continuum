# One Gaussian, many equations

**[Open the lab](lab/gaussian/index.html)**

The same start, on a line whose ends are joined:

```js
{{#include lab/gaussian/panels.mjs:start}}
```

and nine answers to what happens next.

This is a **capstone** of the book itself: each panel is the run of another lab,
with that lab's solver and reference.

| Equation | What it does with the bump | Page |
|---|---|---|
| `u_t + c u_x = 0` | carries it | [Advection](advection.md) |
| `u_t = α u_xx` | spreads and lowers it | [Heat](heat.md) |
| `u_tt = c² u_xx` | splits it in two | [Wave](wave.md) |
| `u_tt + a u_t = c² u_xx` | splits it, fading | [Telegraph](telegraph.md) |
| `u_tt = c² u_xx - m² u` | splits it and leaves a wake | [Klein-Gordon](klein-gordon.md) |
| `u_t + u u_x = 0` | steepens it into a shock | [Burgers](burgers.md) |
| `u_t = D u_xx + r u (1 - u)` | grows it into two fronts | [Fisher-KPP](fisher.md) |
| `u_t + 6 u u_x + u_xxx = 0` | breaks it into solitons | [Korteweg-de Vries](kdv.md) |
| `i ψ_t = -ψ_xx / 2` | spreads `\|ψ\|` while it turns | [Schrödinger](schrodinger.md) |

The equations have different units, so the shared clock gives each its own pace.

## The same start, told apart

```js
import assert from 'node:assert/strict';
import { start } from './lab/gaussian/panels.mjs';

const panels = Object.fromEntries(start().map((panel) => [panel.key, panel]));
for (const key of ['heat', 'wave']) panels[key].to(1);
// Heat lowers the bump; the wave makes two of half the height.
assert.ok(Math.max(...panels.heat.now()) < 0.5);
assert.ok(Math.abs(Math.max(...panels.wave.now()) - 0.5) < 0.02);
```

## How close each comes

The mean distance from the reference at the end of the shared clock. The
references are exact solutions, except for Fisher-KPP and KdV, where they are
far finer computations by the same schemes, which cannot catch a mistake in
them.

<!-- convergence table -->
| Equation | 128 cells | 256 cells |
|---|---|---|
| Advection | 1.92e-3 | 4.80e-4 |
| Heat | 3.90e-5 | 1.09e-5 |
| Wave | 2.89e-4 | 7.40e-5 |
| Telegraph | 2.60e-4 | 6.58e-5 |
| Klein-Gordon | 7.61e-4 | 1.92e-4 |
| Burgers | 4.63e-3 | 2.32e-3 |
| Fisher-KPP | 8.32e-5 | 2.29e-5 |
| Korteweg-de Vries | 3.13e-5 | 2.51e-6 |
| Schrödinger | rounding | rounding |
<!-- end convergence table -->

Where the answer has a shock, the error only halves with the grid. Split-step is
exact for a free Schrödinger packet, so only rounding is left.

## Things to try

1. Narrow the Gaussian: heat flattens it sooner, KdV makes less of it.
2. Drag the clock and compare **wave** with **Klein-Gordon**: the mass leaves a
   wake.
3. Watch **heat** against **Schrödinger**: one `i` turns smoothing into spreading
   that never loses anything.
