# Finite elements

Differences approximate the equation. Finite elements approximate the solution:
take it to be a sum of simple shapes, here **hats**, one at each node, falling to
zero at its neighbours. Then ask that the equation hold on average against each
hat. For `-(a u')' = f` this moves one derivative onto the hat:

```text
∫ a u' φ' dx = ∫ f φ dx
```

Only neighbouring hats overlap, so the system is tridiagonal:

```js
{{#include lab/fem.mjs:assemble}}
```

The nodes need not be evenly spaced, and `a` may jump from one element to the
next, which a difference of `a u'` cannot take. In one dimension with constant
`a` the values at the nodes come out exact:

```js
import assert from 'node:assert/strict';
import { solve } from './lab/fem.mjs';

const nodes = [0, 0.1, 0.15, 0.4, 0.8, 1];
const u = solve(nodes, { f: () => 2 });
nodes.forEach((x, i) => assert.ok(Math.abs(u[i] - x * (1 - x)) < 1e-12));
```

The [elasticity](elasticity.md) capstone takes the same idea to two dimensions,
with bilinear squares in place of hats.
