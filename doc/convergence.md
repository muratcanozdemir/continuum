# Measuring convergence

A method of order `p` has an error that behaves like `Δx^p` once the grid is fine
enough. Solving on two grids and comparing both with an exact solution gives `p`:

```js
{{#include lab/measure.mjs:order}}
```

The exact solution must share no code with the method, or an error common to
both would not show.

It follows from two such errors: `e₁/e₂ = (Δx₁/Δx₂)^p`, so
`p = log(e₁/e₂) / log(Δx₁/Δx₂)`. The time step must shrink with the grid too, or
its error stays behind and is all that is seen.

## Which error

```js
{{#include lab/measure.mjs:norms}}
```

The largest difference is the stricter. Where the solution has a jump, no grid
places it better than to a cell, and the largest difference never falls; its
integral does. The [Burgers equation](burgers.md) is measured that way.

```js
import assert from 'node:assert/strict';
import { observedOrder } from './lab/measure.mjs';

const rows = [{ dx: 0.1, error: 4e-2 }, { dx: 0.05, error: 1e-2 }];
assert.equal(observedOrder(rows).toFixed(2), '2.00');
```

An order below what the theory says usually means a mistake at a boundary, or a
grid too coarse to show it. One above usually means the leading error happens to
cancel for that start and that time.

## When there is no order to find

The error stops falling, or the figure means nothing, when

- the method is exact for that case, and only rounding is left, which the labs
  say in place of a number;
- the reference is not the answer to the same problem, such as a formula for the
  whole line compared with a short domain;
- the reference is itself a computation, and no more accurate than what it checks;
- the step is unstable. The labs' studies shorten it until it is not.
