# Grids in two dimensions

A field on a rectangle is kept as one array, row after row:

```js
{{#include lab/grid2d.mjs:field}}
```

Much of what is done in one dimension carries over by doing it to every row and
then to every column:

```js
{{#include lab/grid2d.mjs:lines}}
```

```js
{{#include lab/grid2d.mjs:laplacian2d}}
```

Each direction brings the error of the [second difference](differences.md), so
the sum is second order in both spacings.

## Implicit steps without a large system

An implicit step in two dimensions links each node to four neighbours, and the
matrix is no longer tridiagonal. Taking one direction at a time keeps it so:

```js
{{#include lab/grid2d.mjs:adi}}
```

The explicit step is stable only for `rx + ry ≤ 1/2`, twice as strict as on a
line. This one has no limit:

```js
import assert from 'node:assert/strict';
import { adiStep, field } from './lab/grid2d.mjs';

const hot = (x, y) => (Math.abs(x - 0.5) < 0.2 && Math.abs(y - 0.5) < 0.2 ? 1 : 0);
let u = field(20, 20, hot);
for (let i = 0; i < 50; i++) u = adiStep(u, 50, 50, 'dirichlet');
assert.ok(Math.max(...u.data.map(Math.abs)) <= 1);
```

Each step costs a few operations for each node, as an explicit one does, and is
second order in time. Stable is not the same as accurate: with a very long step
the sharp features ring, as with Crank-Nicolson on a line.

Used by [heat on a plate](heat-plate.md), the [vibrating membrane](membrane.md)
and [Gray-Scott](gray-scott.md).
To solve for a whole field at once there are the [iterative
solvers](iterative.md).
