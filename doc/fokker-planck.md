# Fokker-Planck equation

**[Open the lab](lab/fokker-planck/index.html)**

```text
p_t = ∂x[θ (x - μ) p] + D p_xx
```

`p(x, t)` is the probability density of where something is. It is pulled towards
`μ` at rate `θ` and jostled with diffusivity `D`. The same equation is called the
**Kolmogorov forward equation**.

## Where it comes from

Follow one particle: `dX = -θ (X - μ) dt + √(2D) dW`, a drift and a random kick.
Ask not where it is but how likely each place is, and the answer obeys the
equation above. It moves probability about and never makes or loses any.

With `θ = 0` it is the [heat equation](heat.md). With a pull it settles to a
Gaussian about `μ` of variance `D/θ`, where drift and jostling balance.

## Boundaries

No probability crosses the ends.

## The exact solution

A particle that starts at `y` is, at time `t`, spread as a Gaussian, so the
solution is the initial density smeared by those:

```js
{{#include lab/fokker-planck/exact.mjs:kernel}}
```

This is the solution on the whole line, while the grid lets nothing through its
ends. Where the pull is weak, the diffusivity large or the centre near an end,
the probability reaches an end, the two part, and refining the grid no longer
reduces the difference.

## The numerical method

Finite volumes, with the face value chosen by Chang and Cooper so that the grid's
steady state is exactly the equation's:

```js
{{#include lab/fokker-planck/solver.mjs:operator}}
```

```js
{{#include lab/fokker-planck/solver.mjs:step}}
```

Following many particles one by one gives the same answer, more noisily:

```js
import assert from 'node:assert/strict';
import { spread } from './lab/fokker-planck/exact.mjs';

// 4000 particles from x = -1.5, pull 1 towards 0, D = 0.3, to time 1.
let seed = 11;
const uniform = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
let xs = Array.from({ length: 4000 }, () => -1.5);
for (let i = 0; i < 100; i++) xs = xs.map((x) => x - x * 0.01 + Math.sqrt(2 * 0.3 * 0.01) * normal());
const mean = xs.reduce((a, b) => a + b) / xs.length;
const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
const exact = spread(-1.5, 1, { pull: 1, centre: 0, D: 0.3 });
assert.ok(Math.abs(mean - exact.mean) < 0.03 && Math.abs(variance - exact.variance) < 0.02);
```

## Convergence

The maximum error at time 1, starting on the left:

<!-- convergence table -->
| Cells | Crank-Nicolson | Backward Euler |
|---|---|---|
| 30 | 1.44e-2 | 4.73e-2 |
| 60 | 3.60e-3 | 2.30e-2 |
| 120 | 9.01e-4 | 1.08e-2 |
| 240 | 2.26e-4 | 5.25e-3 |
<!-- end convergence table -->

## Things to try

1. Watch the mean drift to `μ` and the spread settle at `√(D/θ)`.
2. Set the pull to 0: it spreads for ever, up to the ends.
3. Start in **two places** and see them merge.
4. Choose the explicit scheme and a long step.
