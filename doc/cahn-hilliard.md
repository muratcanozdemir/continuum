# Cahn-Hilliard equation

**[Open the lab](lab/cahn-hilliard/index.html)**

```text
c_t = ∇²(c³ - c - ε² ∇²c)          on a square that wraps round
```

`c` says which of two substances is where: `1` one, `-1` the other.

## Where it comes from

Quench an alloy, or shake oil into water, and the mixture separates. Its free
energy has two wells, at `c = ±1`, and a price `ε²|∇c|²/2` for boundaries
between them. Matter flows down the gradient of the energy's derivative, and is
neither made nor lost: the outer `∇²` says so. That is the difference from
[Allen-Cahn](allen-cahn.md), which has the same energy and does not keep the
total. First the mixture breaks into fine patches, then the patches grow, large
ones at the expense of small.

## What can be known

There is no formula for the patterns. There is one for the first moments: a small
ripple of wavenumber `k` about `c = 0` grows like `e^(σt)`,
`σ = k² - ε²k⁴`. The total is constant and the energy never rises:

```js
{{#include lab/cahn-hilliard/solver.mjs:energy}}
```

## The numerical methods

[Fourier](fourier.md) modes in both directions make the derivatives exact:

```js
{{#include lab/cahn-hilliard/solver.mjs:step}}
```

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/cahn-hilliard/problem.mjs';

const run = simulate(problem, { cells: 32, mean: 0.2 });
const before = run.measure();
run.advance(100);
const after = run.measure();
assert.ok(Math.abs(after.mass - before.mass) < 1e-12);
assert.ok(after.energy < before.energy);
```

## Convergence

The picture beside the run is the semi-implicit scheme with a quarter of the
step. It is the solver's own code, so it shows what the longer step costs, and
cannot catch a mistake in the scheme.

The same start at time 0.005 against a grid of 128. Once the boundaries are
resolved, a spectral method's error falls faster than any power of the spacing:

<!-- convergence table -->
| Cells | Error |
|---|---|
| 16 | 3.57e-1 |
| 32 | 2.63e-2 |
| 64 | 5.92e-5 |
<!-- end convergence table -->

## Things to try

1. Start **nearly uniform** and watch it separate and then coarsen.
2. Move the mean off zero and get drops instead of a maze.
3. With **two drops**, watch the small one feed the large one.
4. Choose the **explicit** scheme.

The two pictures differ most at boundaries, where a small delay in time moves
a steep edge: a shorter step brings them together.
