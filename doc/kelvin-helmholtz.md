# Kelvin-Helmholtz instability

**[Open the lab](lab/kelvin-helmholtz/index.html)**

```text
ρ_t + ∇·(ρu) = 0
(ρu)_t + ∇·(ρu u) + ∇p = 0
E_t + ∇·((E + p) u) = 0          on a square that wraps round
```

The equations of [gas dynamics](gas-dynamics.md), in two dimensions. A dye `s`
is carried along, `(ρs)_t + ∇·(ρsu) = 0`, to show which gas is where.

## Where it comes from

Let two streams slide past one another. Where the face between them bulges into
one, that stream has to hurry round the bulge; its pressure drops there, and the
bulge is drawn further out. The face rolls up. Helmholtz saw it in 1868 and
Kelvin worked out when wind raises waves on water by it in 1871. Clouds, the
bands of Jupiter and the edges of jets do it.

The lab leaves out friction, gravity and the pull of a surface.

## Boundaries

All four sides are joined.

## What can be known

While a ripple is small it grows as `e^(σt)`. For a layer whose speed goes as
`U tanh(y/d)`, in a fluid that cannot be squeezed, the fastest growing ripple and
its rate were computed by Michalke:

```js
{{#include lab/kelvin-helmholtz/exact.mjs:michalke}}
```

The lab's layers have the width that puts one such wave across the square, and
its streams are slow beside sound, so that the gas is hardly squeezed. After the
ripple grows large no theory helps; what remains to check is that mass, dye and
momentum are kept.

A ripple of density in gas moving as one is carried along exactly, and measures
the method:

```js
{{#include lab/kelvin-helmholtz/exact.mjs:ripple}}
```

## The numerical methods

[Finite volumes](finite_volumes.md) on a square grid, with limited slopes of
density, velocity, pressure and dye, and Heun's method. At each face:

```js
{{#include lab/kelvin-helmholtz/solver.mjs:flux}}
```

```js
{{#include lab/kelvin-helmholtz/solver.mjs:rate}}
```

On 64 cells a side HLLC has the theory's rate to within a few per cent. First
order smears the layer away before anything can grow:

```js
import assert from 'node:assert/strict';
import { MICHALKE } from './lab/kelvin-helmholtz/exact.mjs';
import { WIDTH, growth } from './lab/kelvin-helmholtz/problem.mjs';

const theory = (MICHALKE.rate * 0.2) / WIDTH;
assert.ok(Math.abs(growth({ scheme: 'hllc' }) / theory - 1) < 0.05);
assert.ok(growth({ scheme: 'first-order' }) < 0);
```

## Convergence

The mean error in the density of the carried ripple at time 0.5:

```js
{{#include lab/kelvin-helmholtz/problem.mjs:study}}
```

<!-- convergence table -->
| Cells | HLLC | First order |
|---|---|---|
| 16 | 6.55e-3 | 6.23e-2 |
| 32 | 1.89e-3 | 4.21e-2 |
| 64 | 5.23e-4 | 2.49e-2 |
<!-- end convergence table -->

## Things to try

1. Play **one roll** and watch the computed line run along the theory's. Keep
   playing to about time 12, when the layers have rolled up and no theory holds.
2. Compare the three schemes at the same time.
3. Start **many ripples** and watch small rolls pair into larger ones.
4. Go from 64 cells to 128: the arms of the rolls get finer, and never stop
   getting finer. There is no viscosity to set a smallest size.
