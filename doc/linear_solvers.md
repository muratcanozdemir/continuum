# Linear solvers

An implicit step in one dimension links each node only to its two neighbours, so
its matrix is zero except on three diagonals. Elimination then needs one pass
down and one back, `O(N)` rather than `O(N³)`:

```js
{{#include lab/tridiagonal.mjs:thomas}}
```

This is Gaussian elimination that skips the zeros. The pass down leaves each row
with a 1 on the diagonal and one number `c[i]` to its right; the pass back
substitutes from the last unknown up. Memory is `O(N)` as well.

On a ring the first and last nodes are neighbours, which puts a number in two
corners. The Sherman-Morrison formula treats them as a small correction to a
tridiagonal matrix, at the price of a second solve. Write the matrix as
`T + u vᵀ`, where `T` is tridiagonal and `u` and `v` are zero except at the two
ends. With `T y = rhs` and `T z = u`,

```text
x = y - z (v·y) / (1 + v·z)
```

```js
{{#include lab/tridiagonal.mjs:cyclic}}
```

Neither pivots. That is safe for the matrices here, whose diagonal outweighs the
rest of its row. A matrix without that property can be perfectly solvable and
still stop these: a zero on the diagonal is divided by. The ring needs at least
three unknowns, or its corners fall on the diagonals beside the main one.

Used by the implicit steps of [differences and boundaries](differences.md), and
through them by most equations in one dimension; directly by
[Black-Scholes](black-scholes.md), [American options](american-options.md) (which
also bends the algorithm to respect a floor), [Fokker-Planck](fokker-planck.md), the
[Stefan problem](stefan.md), [unknown materials](conductivity.md) and
[finite elements](finite_elements.md). In two
dimensions the matrix is no longer tridiagonal: see
[grids](grids.md) and [iterative solvers](iterative.md).

```js
import assert from 'node:assert/strict';
import { solveTridiagonal } from './lab/tridiagonal.mjs';

// 2x - y = 1, -x + 2y - z = 0, -y + 2z = 1
const off = Float64Array.of(-1, -1, -1);
const x = solveTridiagonal(off, Float64Array.of(2, 2, 2), off, Float64Array.of(1, 0, 1));
assert.deepEqual([...x].map((v) => +v.toFixed(12)), [1, 1, 1]);
```
