# Physics-informed network

**[Open the lab](lab/neural-network/index.html)**

```text
u_t = α u_xx          0 ≤ x ≤ 1,  u = 0 at both ends,  α = 0.02
```

The [heat equation](heat.md), solved twice: on a grid, and by a neural network
trained to satisfy it.

This is a **capstone** that sets the rest of the book beside another way of doing
things.

## The idea

A network `N(x, t)` is a function with many adjustable numbers. Its derivatives
can be worked out exactly, so how far it is from satisfying the equation can be
measured at any point, and the numbers adjusted to make that small. No grid, and
nothing to solve: only going downhill. Raissi, Perdikaris and Karniadakis named
these physics-informed networks in 2019.

## The network

Two layers of units with `tanh` between. Every unit carries its value and the
three derivatives the equation needs:

```js
{{#include lab/neural-network/network.mjs:forward}}
```

and the slope of the loss in every weight is found by walking back through it:

```js
{{#include lab/neural-network/network.mjs:backward}}
```

```js
{{#include lab/neural-network/network.mjs:adam}}
```

## Training

The equation is asked for at points scattered over the square of `x` and `t`:

```js
{{#include lab/neural-network/problem.mjs:points}}
```

The start and the ends can be asked for in the loss too, with a weight to choose.
It is better to build them into the answer, so that they cannot be got wrong:

```js
{{#include lab/neural-network/problem.mjs:ansatz}}
```

```js
{{#include lab/neural-network/problem.mjs:loss}}
```

## What it is checked against

Each sine in the start only decays:

```js
{{#include lab/neural-network/exact.mjs:modes}}
```

## The comparison

For two waves of different length. Crank-Nicolson is measured at time 0.5 and
the network over all `x` and `t`:

```js
{{#include lab/neural-network/problem.mjs:study}}
```

<!-- convergence table -->
| Method | Numbers to find | Max error |
|---|---|---|
| Crank-Nicolson, 16 cells | 15 a step | 5.17e-3 |
| Crank-Nicolson, 32 cells | 31 a step | 1.30e-3 |
| Crank-Nicolson, 64 cells | 63 a step | 3.27e-4 |
| Crank-Nicolson, 128 cells | 127 a step | 8.18e-5 |
| Network, 500 steps of training | 337 | 6.03e-3 |
| Network, 2000 steps of training | 337 | 1.79e-3 |
| Network, 5000 steps of training | 337 | 1.18e-3 |
| Network with penalties, 5000 steps | 337 | 1.39e-2 |
<!-- end convergence table -->

The network has one answer for every `x` and `t` at once, where the grid method
has numbers at its nodes. That is its promise, and in many dimensions, where
grids grow out of hand, a real one. Here it is thousands of times the work for no
better an answer, and its error stops falling where training stops finding the
way down, not at a rate anyone can promise.

Networks learn long waves first and short ones late, if at all. Six half waves
are easy for 32 cells and defeat this network:

```js
import assert from 'node:assert/strict';
import { study, trained } from './lab/neural-network/problem.mjs';

const [short] = trained({ initial: 'fine' }, [2000]);
assert.ok(short.error > 0.5);
assert.ok(study({ initial: 'fine' }, [32])[0].error < 0.02);
```

## Things to try

1. Play **one half wave** and watch the line find its way to the exact one.
2. Switch to **penalties** and see which of the conditions it gets wrong.
3. Try **a short wave**.
4. Change the width and the learning rate. Nothing tells you in advance which
   will do best.
