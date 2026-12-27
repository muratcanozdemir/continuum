# Regularisation

A forward problem asks what a cause brings about: the temperature that a start
leads to, or the integral of a function. An **inverse problem** asks what cause
brought about what was measured. Many of them are **ill-posed**: causes that
differ greatly have effects that hardly differ at all, so the noise in a
measurement, however small, can swamp the answer. To regularise is to ask for
less than an exact fit, and get an answer that holds still.

## Where the noise goes

Take the problem as `A x = b`, with `x` the cause and `b` the data. The
**singular value decomposition** splits `A` into patterns: each `v[k]` among the
causes shows in the data as the pattern `u[k]`, shrunk by `s[k]`.

```js
{{#include lab/inverse.mjs:svd}}
```

The exact solution is the sum of `(u[k]·b / s[k]) v[k]`. Noise puts something
into every `u[k]`, and division by a small `s[k]` blows it up. Truncation,
Tikhonov and Landweber's iteration, below, add up these terms with weights, the
**filter factors**, that run from 1 for large `s` to 0 for small. The penalty on
differences and conjugate gradients do not:

```js
{{#include lab/inverse.mjs:filters}}
```

**Truncation** cuts off sharply. **Tikhonov** fades out, weight
`s² / (s² + λ²)`, which is what comes of asking for a fit and a small `x` at
once. A small `x` is not the only thing one might know about the cause. A penalty
on its differences asks instead for a smooth one:

```js
{{#include lab/inverse.mjs:penalty}}
```

## Stopping early

**Landweber's** iteration goes downhill on the misfit. After `j` steps of size
`w` its filter factors are `1 − (1 − w s²)^j`: the large singular values are
taken in almost at once, the small ones only after many steps. So the number of
steps does what `λ` does.

```js
{{#include lab/inverse.mjs:landweber}}
```

**Conjugate gradients** reaches the same kind of answer in far fewer steps. Its
filter factors depend on the data, so no weights fixed beforehand describe it.

```js
{{#include lab/inverse.mjs:cgls}}
```

## How much

Too little regularisation lets the noise through, too much flattens the answer.
If the size of the noise is known, fit no closer than that:

```js
{{#include lab/inverse.mjs:discrepancy}}
```

If it is not, plot the size of the answer against its misfit for many `λ`. The
curve has the shape of an L, and its corner is a fair choice:

```js
{{#include lab/inverse.mjs:lcurve}}
```

## An example

The running integral is measured with noise, and the function is wanted back:

```js
{{#include lab/inverse.mjs:example}}
```

The singular values of this matrix are known by formula,
`h / (2 sin((2k − 1)π / (4n + 2)))`. The smallest is under a hundredth of the
largest, mild as inverse problems go, and still the plain solution is ruinous:

```js
import assert from 'node:assert/strict';
import { byDiscrepancy, differentiation, misfit, naive, noise, norm, svd, tikhonov } from './lab/inverse.mjs';

const { A, truth, exact } = differentiation(100);
const parts = svd(A);
const e = noise(exact, 0.01);
const b = exact.map((v, i) => v + e[i]);
const error = (x) => norm(x.map((v, i) => v - truth[i])) / norm(truth);
const lambda = byDiscrepancy((l) => misfit(A, tikhonov(parts, b, l), b), norm(e));

assert.ok(error(naive(parts, b)) > 0.5); // 1% noise, over 50% error
assert.ok(error(tikhonov(parts, b, lambda)) < 0.12);
```

The error of each method, relative to the function, on 100 cells. From
truncated to conjugate gradients they are told the size of the noise; the L-curve
is not, and the plain solution has no use for it. The fifth column penalises the
second differences.

<!-- convergence table -->
| Noise | Plain | Truncated | Tikhonov | Smooth | Landweber | Conjugate gradients | L-curve |
|---|---|---|---|---|---|---|---|
| 10% | 6.714 | 0.180 | 0.208 | 0.177 | 0.154 | 0.199 | 0.257 |
| 1% | 0.671 | 0.085 | 0.106 | 0.030 | 0.088 | 0.085 | 0.177 |
| 0.1% | 0.067 | 0.044 | 0.038 | 0.005 | 0.040 | 0.037 | 0.043 |
<!-- end convergence table -->

The plain solution's error is in proportion to the noise, with a factor of about
67: cells half as wide would double it. The penalty on second differences does far
better than the rest once the noise is small, because the function sought is
smooth and the penalty says so. The L-curve needs no knowledge of the noise, and
pays for it.
