# Korteweg-de Vries equation

**[Open the lab](lab/kdv/index.html)**

```text
u_t + 6 u u_x + u_xxx = 0
```

`u` is the height of a long wave on shallow water, in a frame moving with the
speed of small waves, scaled to remove the constants.

## Where it comes from

For water waves that are long compared with the depth and low compared with it,
two small effects remain: taller parts travel faster, `u u_x`, which steepens, as
in [Burgers](burgers.md); and shorter waves travel slower, `u_xxx`, which spreads
them out. Korteweg and de Vries wrote it in 1895 to explain a wave that John
Scott Russell had followed on horseback along a canal.

## Solitons

Where steepening and spreading balance, a lump travels for ever without changing.
Zabusky and Kruskal found in 1965 that two of them pass through each other and
come out as they went in, and named them **solitons**.

```js
{{#include lab/kdv/exact.mjs:solitons}}
```

The lab's ring is not the whole line. There the taller soliton laps the shorter
and they collide again, each time moving both, and the reference counts those
moves:

```js
{{#include lab/kdv/exact.mjs:ring}}
```

The other starts have no formula. Their reference is the spectral scheme below
on a grid twice as fine, with shorter steps. It shares the solver's code, so for
those starts it shows what the grid and the step cost, and cannot catch a mistake
in the scheme itself.

## The numerical methods

The differences Zabusky and Kruskal used:

```js
{{#include lab/kdv/solver.mjs:zk}}
```

Their step is limited by `u_xxx`, to about `Δx³/4`. In [Fourier](fourier.md)
space that term can be done exactly, and what is left allows steps of order `Δx`:

```js
{{#include lab/kdv/solver.mjs:spectral}}
```

The spectral scheme's error falls faster than any power of `Δx`:

```js
import assert from 'node:assert/strict';
import { converge } from './lab/problem.mjs';
import { problem } from './lab/kdv/problem.mjs';

const [coarse, fine] = converge(problem, { initial: 'one' }, 1, [64, 128]);
assert.ok(fine.error < coarse.error / 30);
```

## Convergence

The maximum error at time 1 for two solitons:

<!-- convergence table -->
| Cells | Spectral | Zabusky-Kruskal |
|---|---|---|
| 128 | 5.30e-6 | 1.48e-2 |
| 256 | 1.53e-8 | 3.73e-3 |
| 512 | 4.52e-9 | 9.49e-4 |
<!-- end convergence table -->

The first grid does not resolve the taller soliton.

## Things to try

1. Watch the **two solitons**: the tall one catches the short one, and both come
   out ahead of or behind where they would have been.
2. Release a **lump** and count the solitons it becomes.
3. Lengthen the step until it breaks.
