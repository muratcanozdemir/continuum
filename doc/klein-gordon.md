# Klein-Gordon equation

**[Open the lab](lab/klein-gordon/index.html)**

```text
u_tt = c² u_xx - m² u
```

Here `m` is a frequency. In physics it is `mc²/ħ` for a particle of mass `m`.

## Where it comes from

Put the relativistic relation between energy and momentum,
`E² = p²c² + m²c⁴`, into quantum mechanics by reading `E` as `iħ ∂_t` and `p` as
`-iħ ∂_x`. The same equation describes a string that sits on an elastic bed,
which pulls every point back towards rest. It assumes no interaction: it is
linear.

## Dispersion

A wave `exp(i(kx - ωt))` solves it when `ω² = c²k² + m²`. Unlike the
[wave equation](wave.md), different wavelengths travel at different speeds, so a
pulse comes apart. A packet of waves about `k` travels at the slope of that
curve, always below `c`, while its crests move faster than `c`:

```js
{{#include lab/klein-gordon/solver.mjs:dispersion}}
```

The lab draws the frequency of the equation and of the scheme together.

## The exact solution

Mode by mode, with the [fast transform](fourier.md). It takes one thing from the
code it checks: the dispersion relation `frequency`, `ω² = c²k² + m²`, is the
solver module's. It is therefore a check of the schemes, not of that formula.

```js
{{#include lab/spectral.mjs:evolve}}
```

```js
{{#include lab/klein-gordon/exact.mjs:exact}}
```

## The numerical methods

The [telegraph equation](telegraph.md) has a damping term `(a + b) V_t` and a
spring term `a b V`. Switch the damping off and set the spring to `m²`, and its
two schemes and its energy apply here unchanged. Leapfrog needs
`C² + (mΔt)²/4 ≤ 1`, and both schemes keep the energy exactly.

```js
import assert from 'node:assert/strict';
import { groupSpeed, frequency } from './lab/klein-gordon/solver.mjs';

const [k, c, m] = [24 * Math.PI, 0.5, 30];
assert.ok(groupSpeed(k, c, m) < c && frequency(k, c, m) / k > c);
assert.equal((groupSpeed(k, c, m) * (frequency(k, c, m) / k)).toFixed(12), (c * c).toFixed(12));
```

## Convergence

The maximum error at time 1 for the packet sent right on a ring, `c = 0.5`,
`m = 10`. On the coarsest grids the implicit scheme delays the packet so far
that its error is as large as the wave, and refining does not yet help:

<!-- convergence table -->
| Cells | Leapfrog | Average acceleration |
|---|---|---|
| 64 | 6.58e-1 | 9.86e-1 |
| 128 | 1.69e-1 | 1.11e+0 |
| 256 | 4.42e-2 | 3.49e-1 |
| 512 | 1.10e-2 | 9.10e-2 |
<!-- end convergence table -->

## Things to try

1. Raise `m` and watch the packet slow while its crests race through it.
2. Set `m = 0`: it is the wave equation.
3. Release a **Gaussian** and see it shed ripples.
4. Compare the two curves of frequency as `C` changes.
