# Linear solvers

An implicit step in one dimension links each node only to its two neighbours, so
its matrix is zero except on three diagonals. Elimination then needs one pass
down and one back, `O(N)` rather than `O(N³)`:

```js
{{#include lab/tridiagonal.mjs:thomas}}
```

On a ring the first and last nodes are neighbours, which puts a number in two
corners. The Sherman-Morrison formula treats them as a small correction to a
tridiagonal matrix, at the price of a second solve:

```js
{{#include lab/tridiagonal.mjs:cyclic}}
```

Neither pivots. That is safe for the matrices here, whose diagonal outweighs the
rest of its row.

```js
import assert from 'node:assert/strict';
import { solveTridiagonal } from './lab/tridiagonal.mjs';

// 2x - y = 1, -x + 2y - z = 0, -y + 2z = 1
const off = Float64Array.of(-1, -1, -1);
const x = solveTridiagonal(off, Float64Array.of(2, 2, 2), off, Float64Array.of(1, 0, 1));
assert.deepEqual([...x].map((v) => +v.toFixed(12)), [1, 1, 1]);
```
