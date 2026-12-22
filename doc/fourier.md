# Fourier series and the fast transform

On a ring, any state on `n` nodes is a sum of `n` waves `exp(ikx)`. Each is its
own derivative times `ik`, so in that basis differentiation is multiplication,
and a linear equation with constant coefficients falls apart into one ordinary
equation per wave. The exact solutions of the [heat](heat.md) equation are built
this way.

## The transform

Summing the definition costs `O(n²)`. The transform of an even-numbered set is
made of the transforms of its two halves, which gives `O(n log n)`:

```js
{{#include lab/fft.mjs:fft}}
```

## Spectral derivatives

```js
{{#include lab/fft.mjs:spectral}}
```

For a smooth periodic function the error falls faster than any power of `Δx`,
where a finite difference has a fixed order. Sixteen points give the derivative
of `exp(sin x)` to six figures; the second-order
[difference](differences.md) has two:

```js
import assert from 'node:assert/strict';
import { derivative } from './lab/fft.mjs';

const n = 16;
const x = Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n);
const worst = (d) => Math.max(...x.map((v, i) => Math.abs(d[i] - Math.cos(v) * Math.exp(Math.sin(v)))));
const u = x.map((v) => Math.exp(Math.sin(v)));
const centred = x.map((v, i) => (u[(i + 1) % n] - u[(i + n - 1) % n]) / ((4 * Math.PI) / n));
assert.ok(worst(derivative(u, 2 * Math.PI)) < 1e-6);
assert.ok(worst(centred) > 0.01);
```

A jump loses all of this: the series overshoots it by the same fraction however
many terms are taken.
