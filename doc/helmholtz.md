# Helmholtz equation

**[Open the lab](lab/helmholtz/index.html)**

```text
-(u_xx + u_yy) - k² u = f          on the unit square, u = 0 on its edges
```

## Where it comes from

Drive a [drum head](membrane.md) at one frequency and, once it has settled into
swinging in step with the drive, its shape obeys this equation, with `k` the
frequency over the wave speed. The same equation describes sound in a room,
radio waves in a cavity and the steady states of the Schrödinger equation.

## Resonance

The square rings by itself at `k = π √(p² + q²)`. Drive it there and there is no
steady answer: the response grows without bound as `k` approaches.

## The exact solution

As for [Poisson](poisson.md), split the source into sine modes, but divide each
by `π²(p² + q²) - k²`. That can be negative, and it can be nearly zero.

## The numerical methods

For `k` above `π√2 ≈ 4.4` the matrix has eigenvalues of both signs, and the
sweeps that solve Laplace's equation **diverge**:

```js
{{#include lab/helmholtz/solver.mjs:sweep}}
```

Squaring the matrix makes it positive again, slowly:

```js
{{#include lab/helmholtz/solver.mjs:cgnr}}
```

On a square the grid has sine modes of its own, and solving in them is exact and
immediate:

```js
{{#include lab/helmholtz/solver.mjs:direct}}
```

## Pollution

The grid's resonances are not quite the true ones, and the gap grows with `k`. A
grid that is fine enough at low frequency is not at high:

```js
import assert from 'node:assert/strict';
import { converge } from './lab/problem.mjs';
import { problem } from './lab/helmholtz/problem.mjs';

const relative = (k) => {
  const exact = problem({ k }, 32).reference();
  const size = exact.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  return converge(problem, { k }, 1, [32])[0].error / size;
};
assert.ok(relative(30) > 5 * relative(3));
```

## Convergence

The maximum error for a bump of source at `k = 12`:

<!-- convergence table -->
| Cells | Max error |
|---|---|
| 16 | 3.99e-1 |
| 32 | 7.96e-2 |
| 64 | 1.90e-2 |
| 128 | 4.72e-3 |
<!-- end convergence table -->

## Things to try

1. Sweep `k` slowly upward and watch the patterns change and swell.
2. Set `k = 9`, near the resonance at 8.9.
3. Choose **Gauss-Seidel** with `k = 3`, then with `k = 12`.
4. Paint a source.
