# Finite elements

Differences approximate the equation. Finite elements approximate the solution:
take it to be a sum of simple shapes, here **hats**, one at each node, falling to
zero at its neighbours. Then ask that the equation hold on average against each
hat. For `-(a u')' = f` this moves one derivative onto the hat:

```text
∫ a u' φ' dx = ∫ f φ dx
```

The boundary terms from integrating by parts vanish, because the hats used are
those of the inner nodes; the values at the two ends are given. This **weak
form** asks only for one derivative of `u`, which a sum of hats has.

An element of length `h` with constant `a` adds `a/h` to the diagonal entry of
each of its two nodes and `-a/h` between them. Only neighbouring hats overlap, so
the system is tridiagonal:

```js
{{#include lab/fem.mjs:assemble}}
```

The integrals are taken at two Gauss points in each element, exactly for a
cubic. The nodes need not be evenly spaced, and `a` may jump from one element to
the next, provided the jump is at a node: a plain difference of `a u'` needs care
there. In one dimension with constant `a`, and `f` simple enough to be
integrated exactly, the values at the nodes come out exact:

```js
import assert from 'node:assert/strict';
import { solve } from './lab/fem.mjs';

const nodes = [0, 0.1, 0.15, 0.4, 0.8, 1];
const u = solve(nodes, { f: () => 2 });
nodes.forEach((x, i) => assert.ok(Math.abs(u[i] - x * (1 - x)) < 1e-12));
```

In two dimensions the hats can stand on [triangles](triangles.md), which fit any
shape; the [elasticity](elasticity.md) capstone uses bilinear squares instead.

Between the nodes the answer is a straight line, so there the error is second
order in `h`, and its slope only first order. Nodes may be crowded where the
solution bends most.
