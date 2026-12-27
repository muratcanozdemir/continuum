# Schrödinger equation

**[Open the lab](lab/schrodinger/index.html)**

```text
i ψ_t = -ψ_xx / 2 + V(x) ψ
```

`|ψ(x, t)|²` is the probability of finding a particle at `x`. Units are such that
`ħ` and its mass are 1.

This is a **capstone**: [Fourier](fourier.md) transforms,
[tridiagonal solves](linear_solvers.md) and [operator splitting](integrators.md).

## Where it comes from

The energy of a particle is its motion plus its potential `V`. Make energy
`i ∂t` and momentum `-i ∂x`, and that sentence becomes the equation. It assumes
speeds far below that of light; [Dirac](dirac.md) drops that. It looks like the
[heat equation](heat.md) with an imaginary time, and behaves like a wave: packets
spread, reflect, interfere and pass through walls that would stop a ball.

## What is known exactly

A Gaussian packet in empty space:

```js
{{#include lab/schrodinger/exact.mjs:free}}
```

In a parabolic well, it swings without spreading:

```js
{{#include lab/schrodinger/exact.mjs:well}}
```

The line is either joined in a ring or closed by walls, where `ψ = 0`. Both have
exact free packets too, made of copies of the one on the whole line:

```js
{{#include lab/schrodinger/exact.mjs:images}}
```

A barrier has no formula in time, but what finally gets through is known:

```js
{{#include lab/schrodinger/exact.mjs:barrier}}
```

So the reference beside the barrier run is split-step with a quarter of the step.
That is one of the solvers under test, and it cannot catch a mistake in it.

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/schrodinger/problem.mjs';

// Energy 2, barrier 4: a ball would bounce every time.
const run = simulate(problem, { height: 4 });
run.advance(750);
assert.ok(Math.abs(run.measure().beyond - run.problem.theory) < 0.002);
assert.ok(run.measure().beyond > 0.4);
```

## The numerical methods

```js
{{#include lab/schrodinger/solver.mjs:split}}
```

```js
{{#include lab/schrodinger/solver.mjs:crank-nicolson}}
```

Split-step needs a ring, so between walls it is given one twice as long:

```js
{{#include lab/schrodinger/solver.mjs:walls}}
```

And the obvious method, which does not work:

```js
{{#include lab/schrodinger/solver.mjs:explicit}}
```

## Convergence

The largest error in `ψ` for a free packet at time 5 with Crank-Nicolson.
Split-step has no error there beyond rounding.

<!-- convergence table -->
| Cells | Crank-Nicolson |
|---|---|
| 256 | 1.89e-1 |
| 512 | 4.80e-2 |
| 1024 | 1.21e-2 |
| 2048 | 3.07e-3 |
<!-- end convergence table -->

## Things to try

1. Watch the packet split at the **barrier** and interfere with its own echo.
2. Raise the barrier above the energy `k²/2`: some still gets through.
3. In the **well**, nothing spreads.
4. Choose **explicit Euler** and watch the total probability.
5. With **nothing in the way**, wait: on a ring the packet comes back from the
   other side, and between walls it turns round and interferes with itself.
