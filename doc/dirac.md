# Dirac equation

**[Open the lab](lab/dirac/index.html)**

```text
i ψ_t = (-i σx ∂x + m σz + V) ψ          ψ = (a, b)
```

The electron at any speed, on a line, with `ħ = c = 1`.

This is a **capstone**: [Fourier](fourier.md) transforms and
[operator splitting](integrators.md), with [Schrödinger](schrodinger.md) as its
slow limit.

## Where it comes from

Relativity asks that energy, momentum and mass satisfy `E² = p² + m²`. Dirac
wanted an equation of first order in time that does, and found it needs a `ψ`
with more than one part. It then has waves of negative energy too, which he read
as antiparticles.

## What is known exactly

With no mass, `a + b` only travels right and `a - b` only left. With mass, a
packet that starts with `a = b` does not move steadily but trembles:

```js
{{#include lab/dirac/exact.mjs:zitter}}
```

A step higher than the particle's energy plus its mass does not stop it. This is
Klein's paradox:

```js
{{#include lab/dirac/exact.mjs:klein}}
```

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/dirac/problem.mjs';

// Energy about 2.2, step 4: most of the packet goes through.
const run = simulate(problem, { height: 4 });
run.advance(500);
assert.ok(run.problem.theory > 0.7);
assert.ok(Math.abs(run.measure().beyond - run.problem.theory) < 0.01);
```

## The numerical methods

For each wavenumber the free equation is two by two and can be solved outright:

```js
{{#include lab/dirac/solver.mjs:step}}
```

A grid changes what the derivative does to a wave:

```js
{{#include lab/dirac/solver.mjs:symbols}}
```

Central differences give the finest wave the energy of a still one and the wrong
direction: **fermion doubling**, a real difficulty in computing particle physics.
Wilson's term cures it, at the price of one order of accuracy.

## Convergence

The reference in the lab is split-step, which for a free packet is exact for
every wave the grid holds, and with the step is taken with a quarter of the time
step. It cannot catch a mistake in split-step itself; the massless and trembling
formulae above are what the tests hold it against.

The largest error in `ψ` for a free packet at time 5:

<!-- convergence table -->
| Cells | Central | Wilson |
|---|---|---|
| 256 | 2.19e-1 | 4.11e-1 |
| 512 | 5.95e-2 | 2.37e-1 |
| 1024 | 1.50e-2 | 1.26e-1 |
| 2048 | 3.76e-3 | 6.45e-2 |
<!-- end convergence table -->

## Things to try

1. Send the packet at the **step** and raise the step: it stops, then passes again.
2. Set the mass to 0: the step does nothing at all.
3. Watch the **trembling** packet's mean position.
4. Run the packet **too fine for the grid** with central differences: it goes
   backwards.
