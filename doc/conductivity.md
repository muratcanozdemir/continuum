# Unknown materials

A rod is heated evenly along its length and its ends are held. Its temperature
is read at many points. How well does each part of it conduct?

**Assumptions.** The steady temperature obeys `−(a u_x)_x = 1` on `0 ≤ x ≤ 1`,
with `u(0) = 0` and `u(1)` given. The conductivity `a` is positive, and the
readings carry random noise of known size.

## Why it is hard

Integrate once: `a u' = c − x` for a constant `c`. So

```text
a = (c − x) / u'
```

which looks like an answer. It asks for the slope of noisy readings, and it
divides by that slope, which is zero at `x = c`. There the flow of heat turns
round, and with no flow through a piece of the rod its conductivity makes no
difference to anything: **where `u' = 0`, the data say nothing about `a`**.

```js
{{#include lab/conductivity/solver.mjs:divide}}
```

Although the equation is linear in `u`, `u` is not linear in `a`, so unlike the
other inverse problems here this one must be solved by trial and correction.

## The forward problem

[Finite elements](finite_elements.md) with `a` constant on each of 50 elements.
The unknown is `m = ln a`, so that no step can make `a` negative:

```js
{{#include lab/conductivity/solver.mjs:forward}}
```

The readings come from quadrature of the first integral instead:

```js
{{#include lab/conductivity/exact.mjs:series}}
```

## The adjoint

To improve a guess one must know how each reading changes with each element.
Changing them one at a time would take a solve for every element. The adjoint
takes one for every reading, or one altogether for a sum of readings:

```js
{{#include lab/conductivity/solver.mjs:adjoint}}
```

## Gauss-Newton and Levenberg-Marquardt

```js
{{#include lab/conductivity/solver.mjs:newton}}
```

Alone, Gauss-Newton runs after the noise, and may run away altogether.
Marquardt's damping keeps each step short where the data are silent, and
stopping once the misfit is down to the noise is a
[regularisation](regularisation.md) in itself. A penalty on the differences of
`m` asks for a material that changes little from place to place, and fills the
silent stretch from its neighbours.

## Two experiments

Hold the right end at another temperature and the flow turns round somewhere
else. What one experiment cannot hear, the other can:

```js
{{#include lab/conductivity/solver.mjs:hearing}}
```

```js
import assert from 'node:assert/strict';
import { measurement, truthOf } from './lab/conductivity/problem.mjs';
import { hearing } from './lab/conductivity/solver.mjs';

const least = (experiment) => {
  const { data } = measurement({ initial: 'wave', experiment, noise: 0.001, seed: 1 });
  return Math.min(...hearing(truthOf('wave').map(Math.log), data).slice(5, -5));
};
assert.ok(least('level') < 0.05);
assert.ok(least('both') > 4 * least('level'));
```

## How they compare

The relative error of the recovered conductivity, with 0.1% noise. Division uses
one experiment, the right end at 0.25 when there are two.

<!-- convergence table -->
| Method | Wave | Wave, two experiments | Layer, two experiments | Poor patch, right end 0.25 |
|---|---|---|---|---|
| Divide by the slope (naive) | 0.115 | 0.061 | 0.174 | 2.627 |
| Gauss-Newton, no penalty | 0.114 | 0.029 | 0.064 | off the scale |
| Levenberg-Marquardt, stopped early | 0.137 | 0.016 | 0.048 | 0.042 |
| Gauss-Newton, smoothing | 0.019 | 0.007 | 0.058 | 0.025 |
| Levenberg-Marquardt, smoothing | 0.019 | 0.007 | 0.058 | 0.025 |
<!-- end convergence table -->

The two smoothed methods reach the same answer, Marquardt in fewer passes.
Smoothing suits a material that varies gently; a layer with sharp faces comes
back with soft ones.

**[Open the lab](lab/conductivity/index.html)**

## Things to try

1. Choose **Divide by the slope** and compare its error with the smoothed
   methods.
2. Take **both experiments**: the shaded, hardly heard stretches of one are
   covered by the other.
3. Drop the penalty (**Gauss-Newton, no penalty**) and see it follow the noise.
4. Turn the regularisation to a hundred times the automatic choice: the material
   comes back far too smooth.
5. Study **a poor patch in the middle** with both ends at 0, where it sits on
   the silent stretch, and then with the right end at 0.25.
