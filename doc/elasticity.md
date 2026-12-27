# Elasticity

**[Open the lab](lab/elasticity/index.html)**

```text
u_tt = μ ∇²u + (λ + μ) ∇(∇·u) + f
```

`u(x, y, t)` is how far each point of a solid has moved, `λ` and `μ` its stiffness
and `f` what pushes on it. Density and Young's modulus are 1. Leave out `u_tt` and
it is **Navier's equation** of a body at rest.

This is a **capstone**: [finite elements](finite_elements.md) in two dimensions,
[conjugate gradients](iterative.md) and leapfrog.

## Where it comes from

Newton's law, with a stress that is proportional to strain: Hooke. It assumes
small movements. A solid carries two kinds of wave, squeezing at `√(λ + 2μ)` and
shearing at `√μ`, which is how an earthquake announces itself twice.

## Finite elements

Lamé's two constants come from Young's modulus and Poisson's ratio, differently for a
thin sheet and a thick body:

```js
{{#include lab/elasticity/solver.mjs:materials}}
```

The body is cut into squares, in each of which `u` is bilinear. Each gives an
8 by 8 stiffness:

```js
{{#include lab/elasticity/solver.mjs:element}}
```

At rest, `K u = f`:

```js
{{#include lab/elasticity/solver.mjs:cg}}
```

In motion, with the mass gathered at the nodes:

```js
{{#include lab/elasticity/solver.mjs:leapfrog}}
```

## What it is checked against

A beam, by the engineers' theory, which is itself an approximation:

```js
{{#include lab/elasticity/exact.mjs:beam}}
```

Standing waves of each kind, exact:

```js
{{#include lab/elasticity/exact.mjs:waves}}
```

and a displacement chosen in advance with the force that makes it:

```js
{{#include lab/elasticity/exact.mjs:manufactured}}
```

The push in the middle has no formula. It is compared with the same elements and
leapfrog with a quarter of the time step, which shows only what the step costs.

## Locking

A bilinear element cannot bend without also shearing, so a fully integrated beam
comes out too stiff. Taking the shear at the centre only mends it:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/elasticity/problem.mjs';

const tip = (scheme) => {
  const run = simulate(problem, { scheme, cells: 4 });
  run.advance(200);
  return run.measure().tip;
};
assert.ok(tip('full') < tip('selective'));
assert.ok(Math.abs(tip('selective') - 0.534) < 0.01);
```

## Convergence

The largest error for the square with a known answer:

<!-- convergence table -->
| Cells | Full | Selective |
|---|---|---|
| 8 | 3.82e-2 | 4.14e-2 |
| 16 | 9.40e-3 | 1.02e-2 |
| 32 | 2.34e-3 | 2.54e-3 |
| 64 | 5.85e-4 | 6.33e-4 |
<!-- end convergence table -->

## Things to try

1. Solve the **beam** and see where it is most stressed.
2. Take 2 cells across the depth and compare the two integrations.
3. **Push** the middle and show the change of volume, then the rotation: the two
   waves leave at different speeds.
4. Raise the Courant number past 0.9.
