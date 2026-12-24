# Fisher-KPP equation

**[Open the lab](lab/fisher/index.html)**

```text
u_t = D u_xx + r u (1 - u)
```

`u(x, t)` is how full a place is, from 0 for empty to 1 for as full as it gets.
`D` spreads it and `r` makes it grow.

## Where it comes from

Members of a population move about at random, which is [diffusion](heat.md), and
multiply where they are, ever more slowly as the place fills: the logistic law.
Fisher wrote it down for a gene spreading; Kolmogorov, Petrovsky and Piskunov
analysed it in the same year, 1937.

## Fronts

Neither part moves anything in a direction, yet together they send a front into
empty ground. From any start that is zero far ahead, its speed tends to
`2√(rD)`. Fronts with a more gentle tail can go faster, and one of them has a
formula:

```js
{{#include lab/fisher/exact.mjs:front}}
```

## Boundaries

Closed ends (no flux), ends held where they start, or a ring.

## The numerical methods

Growth alone can be solved exactly:

```js
{{#include lab/fisher/solver.mjs:reaction}}
```

```js
{{#include lab/fisher/solver.mjs:step}}
```

The [splitting](integrators.md) is second order and keeps `u` between 0 and 1
where the diffusion does. The explicit step is first order in time and needs
`D Δt/Δx² + r Δt/4 ≤ 1/2`.

## What it is checked against

The front, where the start is the front and the line has ends. The formula is
for the whole line, so on a short domain or with a wide front the ends show up as
an error that no grid removes. For any other start, and on a ring, the reference
is a different method on a finer grid. It shares two parts with the schemes it
checks, the [second difference](differences.md) and the module of
[integrators](integrators.md), though it uses a different one from it. A mistake in the difference would not show here;
the front formula shares neither.

```js
{{#include lab/fisher/exact.mjs:reference}}
```

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/fisher/problem.mjs';

const run = simulate(problem, { cells: 200 });
run.advance(100);
assert.ok(run.measure().error < 0.01);
```

## Convergence

The maximum error at time 1 for the exact front with `D = 0.0005` and `r = 5`,
the time step shrinking with `Δx`:

<!-- convergence table -->
| Cells | Split | Explicit |
|---|---|---|
| 50 | 9.43e-3 | 9.40e-2 |
| 100 | 2.65e-3 | 5.00e-2 |
| 200 | 6.69e-4 | 2.60e-2 |
| 400 | 1.68e-4 | 1.32e-2 |
<!-- end convergence table -->

## Things to try

1. Start from **a few in the middle** and watch two fronts form and leave.
2. Raise `D` fourfold: the fronts double their speed and width.
3. Take the explicit scheme and a fine grid until it breaks.
