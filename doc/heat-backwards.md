# Heat backwards

A rod's temperature is measured some time after it was set going. What was it at
the start?

**Assumptions.** The rod has length 1 and obeys the [heat equation](heat.md),
`u_t = α u_xx`, with both ends held at zero. The time `t` and `α` are known,
and the measurement is wrong by random noise of known size.

## Why it is hard

The start is a sum of sine waves, and each decays at its own rate:

```text
u(x, t) = Σ a_k exp(−α k² π² t) sin(kπx)
```

Forward, this is kind: the fine waves die and what is left is smooth. Backward,
each must be multiplied up again by `exp(α k² π² t)`. With `αt = 0.01` the
first wave is multiplied by 1.1, the sixth by 35 and the twentieth by more than
10¹⁷, and the noise, which holds some of every wave, with them. A wave of the
same size as the others stands above noise of relative size `δ` only if
`exp(−α k² π² t) > δ`: with 1% noise, the first six.

```js
import assert from 'node:assert/strict';
import { modesAboveNoise } from './lab/heat-backwards/problem.mjs';

assert.equal(modesAboveNoise(0.01, 0.01), 6);
assert.equal(modesAboveNoise(0.01, 0.0001), 9); // a hundred times less noise, three more waves
```

No method can bring back what the noise has covered. Each of those below puts
something else in its place.

## The forward problem

The methods are given the measurement and a forward solver, here Crank-Nicolson
on 64 cells, written out as a matrix `A`:

```js
{{#include lab/heat-backwards/solver.mjs:forward}}
```

The measurement is made from the sine series instead, so that it does not come
from the thing being inverted.

## The naive ways

Run the explicit scheme with a negative time step:

```js
{{#include lab/heat-backwards/solver.mjs:march}}
```

It multiplies the finest wave by about `1 + 4α|Δt|/Δx²` at every step. Solving
`A x = b` exactly does no better: it divides the noise by the smallest singular
values of `A`.

## Regularised ways

**Truncation, Tikhonov, Landweber and conjugate gradients** are the methods of
the page on [regularisation](regularisation.md), applied to `A`. Their strength
is set by the discrepancy principle: fit the measurement as closely as its noise
allows and no closer. The smooth form of Tikhonov penalises the second
differences.

**Quasi-reversibility** changes the equation instead. Lattès and Lions added a
term that makes backward running possible; in the form Showalter gave it,

```text
(1 − ε ∂²/∂x²) u_t = α u_xx
```

and a wave of wavenumber `k` run backwards grows by
`exp(α k² t / (1 + ε k²))`, which never exceeds `exp(α t / ε)`:

```js
{{#include lab/heat-backwards/solver.mjs:quasi}}
```

Here the discrepancy principle fails, and the bound chooses `ε` instead:

```js
{{#include lab/heat-backwards/solver.mjs:choice}}
```

**Total variation** expects jumps. A penalty on the squares of the differences
prefers ten small steps to one large one, and so rounds off every corner. A
penalty on their absolute values charges both the same:

```js
{{#include lab/heat-backwards/solver.mjs:variation}}
```

## How they compare

The error of the recovered start, relative to its size, with `αt = 0.01`:

<!-- convergence table -->
| Method | Gaussian, 1% | Gaussian, 0.1% | Box, 1% | Two peaks, 1% | Sine, 1% |
|---|---|---|---|---|---|
| March backwards (naive) | 6e+28 | 6e+27 | 6e+28 | 5e+28 | 8e+28 |
| Solve exactly (naive) | 3e+15 | 3e+14 | 3e+15 | 3e+15 | 4e+15 |
| Truncated modes | 0.108 | 0.061 | 0.312 | 0.267 | 0.001 |
| Tikhonov | 0.105 | 0.068 | 0.311 | 0.272 | 0.009 |
| Tikhonov, smooth | 0.112 | 0.066 | 0.313 | 0.272 | 0.002 |
| Landweber, stopped early | 0.114 | 0.091 | 0.313 | 0.276 | 0.001 |
| Conjugate gradients, stopped early | 0.095 | 0.062 | 0.311 | 0.281 | 0.001 |
| Quasi-reversibility | 0.328 | 0.290 | 0.373 | 0.507 | 0.078 |
| Total variation | 0.232 | 0.189 | 0.192 | 0.346 | 0.042 |
<!-- end convergence table -->

The five from truncation to conjugate gradients differ little: all keep about
the same waves and lose the
rest, and it is the start that decides how much that costs. A single sine wave
comes back almost whole. A box keeps an error near 0.3 however it is filtered,
for its jumps live in the fine waves, and only total variation, told that there
are jumps, does much better; on smooth shapes the same belief makes it flat
where it should curve. Quasi-reversibility dims waves it could have kept.

Less noise helps very slowly: a hundredth of the noise buys three more waves.

## The wave equation, for contrast

The [wave equation](wave.md) loses nothing as it runs, so running it backwards
is no harder than running it forwards. From the string at two instants:

```js
{{#include lab/heat-backwards/solver.mjs:wave}}
```

Noise in the measurement comes through at one and a half to three times its own
size, whatever the shape, and needs no regularising.

**[Open the lab](lab/heat-backwards/index.html)**

## Things to try

1. Choose **March backwards** and see how little is left of the start.
2. Recover **a box** with Tikhonov, then with total variation: the corners come
   back only when the method is told to expect them.
3. Turn the regularisation far below the automatic choice, and the noise takes
   over; far above it, and the start is flattened away.
4. Let more time pass before the measurement: less can be recovered.
5. **Run it forward** and compare the fit. A good answer and a useless one can
   both explain the measurement.
