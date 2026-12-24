# Hidden sources

A square plate, its edges held at zero, is heated somewhere inside. Sensors at a
few places read the steady temperature. Where is the heat coming from?

**Assumptions.** The temperature obeys [Poisson's equation](poisson.md),
`−(u_xx + u_yy) = f`, with `u = 0` on the edges. The readings carry random noise
of known size.

## Why it is hard

There are 961 places on the grid where a source might be, and a few dozen
numbers to say which. Infinitely many sets of sources give exactly those
readings. Some things no number of sensors can tell: outside a round source, its
temperature is that of a point source of the same strength, so its size is not in
the readings.

```js
import assert from 'node:assert/strict';
import { exactTemperature } from './lab/hidden-source/exact.mjs';

const source = [{ x: 0.3, y: 0.6, strength: 1 }];
const [small, large] = [0.02, 0.04].map((width) => exactTemperature(source, width));
assert.ok(Math.abs(small(0.7, 0.3) - large(0.7, 0.3)) < 1e-9); // far off, alike
assert.ok(small(0.3, 0.6) > 1.2 * large(0.3, 0.6)); // on the source, not
```

So the answer is chosen by what one is willing to believe about the sources.

## The matrix

Each reading depends on every source. The five-point equations are symmetric, so
the weights in a reading are the temperature that a source at the sensor would
make:

```js
{{#include lab/hidden-source/solver.mjs:matrix}}
```

The readings themselves come from the sine series of the square, with each source
a small Gaussian, so that they owe nothing to the grid:

```js
{{#include lab/hidden-source/exact.mjs:series}}
```

## The smallest sources: Tikhonov

The penalty of [regularisation](regularisation.md) picks, of all the sources that
fit, those with the least sum of squares:

```js
{{#include lab/hidden-source/solver.mjs:tikhonov}}
```

A sum of squares is less for many weak values than for one strong one, and a
source near a sensor does the most there for its size. So the answer is a smear
that leans towards the sensors: with sensors only round the rim, it puts the heat
round the rim.

## The fewest sources: sparsity

A penalty on the sum of the absolute values does not mind a value being strong,
only there being strength. Its answers are zero almost everywhere:

```js
{{#include lab/hidden-source/solver.mjs:sparse}}
```

Each patch of the answer is then read as one source:

```js
{{#include lab/hidden-source/solver.mjs:find}}
```

## How they compare

The mean distance from each true source to the nearest one found, on a plate of
side 1, with 25 sensors and 1% noise. A grid cell is 0.031.

<!-- convergence table -->
| Sensors | Two sources, Tikhonov | Two, sparsity | Three, Tikhonov | Three, sparsity |
|---|---|---|---|---|
| Spread evenly | 0.023 | 0.002 | 0.062 | 0.002 |
| Round the rim | 0.127 | 0.002 | 0.073 | 0.036 |
| Left half only | 0.293 | 0.008 | 0.339 | 0.078 |
| Scattered at random | 0.100 | 0.004 | 0.212 | 0.004 |
<!-- end convergence table -->

With sensors spread or scattered over the plate, sparsity places the sources to
a small part of a cell. It is being told the truth: they really are few and
small. Where the sensors leave a region unwatched, the middle or one side, it can fit the readings just as well with sources in the
wrong places, and nothing in the fit says so. The strengths it finds are a little
low, since the penalty draws every value towards zero.

**[Open the lab](lab/hidden-source/index.html)**

## Things to try

1. Place the sensors **round the rim**: Tikhonov moves the heat towards them.
2. Watch the **left half only**: Tikhonov reports one source where there are two.
3. Choose **a close pair**, which Tikhonov runs together and sparsity tells
   apart.
4. Raise the noise to 10%: sparsity may report a source that is not there.
5. Press **Measure** to see what more sensors buy.
