# Triangles

Differences want a grid. [Finite elements](finite_elements.md) on triangles want
only that the shape be cut into triangles that meet side to side, so corners,
holes and curves are no special case. Take `u` to be flat over each triangle and
given by its values at the corners: a sum of **hats**, each 1 at one node and 0
at the others. Then ask, for every inner node's hat `φ`, that

```text
∫ ∇u · ∇φ = ∫ f φ
```

## The mesh

These meshes bend and cut a lattice, which is enough for the shapes here:

```js
{{#include lab/triangles.mjs:mesh}}
```

## Assembly

```js
{{#include lab/triangles.mjs:assemble}}
```

Only neighbouring hats overlap, so each row of the matrix has a handful of
entries, but with no pattern that a formula could give: they are stored with
their column numbers.

## Solving

The matrix is symmetric and positive definite, so both a Gauss-Seidel sweep and
conjugate gradients work, as on a [grid](iterative.md):

```js
{{#include lab/triangles.mjs:solvers}}
```

A solution that is itself flat, or linear, comes out exact on any mesh:

```js
import assert from 'node:assert/strict';
import { assemble, boundary, gradients, latticeMesh } from './lab/triangles.mjs';

const mesh = latticeMesh(6, 6, (i, j) => [i / 6 + 0.03 * Math.sin(i * j), j / 6]);
const held = boundary(mesh);
const exact = mesh.x.map((x, k) => 2 * x - mesh.y[k]);
const u = exact.map((v, k) => (held[k] ? v : 0));
const solve = gradients(assemble(mesh), held);
for (let i = 0; i < 100; i++) solve(u);
u.forEach((v, k) => assert.ok(Math.abs(v - exact[k]) < 1e-10));
```

The lab built on this is [Poisson on other domains](domains.md).
