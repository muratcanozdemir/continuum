# Roadmap

Three layers. **Foundations** are the methods behind the equations, each a
module with a page and tests of its own, shared by the labs or showing the method
at its simplest. **Equations** each take the foundations
they need and add a lab. **Capstones** are the large problems, made from both.
A box is ticked when the thing is published with its page, tests and, for an
equation, its lab.

## Foundations

- [x] [Differences and boundaries](differences.md)
- [x] [Linear solvers](linear_solvers.md): tridiagonal and cyclic
- [x] [Measuring convergence](convergence.md)
- [x] [Time integrators](integrators.md): Runge-Kutta and operator splitting
- [x] [Fourier series and the fast Fourier transform](fourier.md): spectral derivatives
- [x] [Finite volumes](finite_volumes.md): HLL fluxes and slope limiters
- [x] [Grids in two dimensions](grids.md): the Laplacian and alternating directions
- [x] [Iterative solvers](iterative.md): over-relaxation, conjugate gradients, multigrid
- [x] [Staggered grids](staggered.md)
- [x] [The method of characteristics](characteristics.md): semi-Lagrangian stepping
- [x] [Lattice Boltzmann](lattice_boltzmann.md): a fluid from colliding particles
- [x] [Finite elements](finite_elements.md), in one dimension; the elasticity capstone extends them to two
- [x] [Finite elements on triangles](triangles.md): shapes that no square grid fits
- [x] [Regularisation](regularisation.md): answers from noisy data that hold still

## Equations

Diffusion

- [x] [Heat](heat.md)
- [x] [Heat, on a plate](heat-plate.md)
- [x] [Fokker-Planck, which is also the Kolmogorov forward equation](fokker-planck.md)
- [x] [Black-Scholes](black-scholes.md)
- [x] [American options](american-options.md): Black-Scholes with an unknown exercise boundary
- [x] [Stefan](stefan.md): melting, with a boundary that is itself unknown

Waves

- [x] [Wave](wave.md), on a string
- [x] [Wave, on a membrane](membrane.md)
- [x] [Telegraph](telegraph.md)
- [x] [Klein-Gordon](klein-gordon.md)

Transport

- [x] [Advection](advection.md)
- [x] [Continuity](continuity.md)
- [x] [A tracer in a flow](tracer.md), in two dimensions

Nonlinear waves and fronts

- [x] [Burgers](burgers.md)
- [x] [Korteweg-de Vries](kdv.md)
- [x] [Sine-Gordon](sine-gordon.md)
- [x] [Eikonal](eikonal.md)
- [x] [Hamilton-Jacobi](hamilton-jacobi.md)
- [x] [Kuramoto-Sivashinsky](kuramoto-sivashinsky.md): chaos from a short equation

Reaction and diffusion

- [x] [Fisher-KPP](fisher.md)
- [x] [Allen-Cahn](allen-cahn.md)
- [x] [Gray-Scott](gray-scott.md)
- [x] [Cahn-Hilliard](cahn-hilliard.md)

Equilibrium

- [x] [Laplace](laplace.md)
- [x] [Poisson](poisson.md)
- [x] [Poisson on other domains](domains.md): inward corners and holes
- [x] [Helmholtz](helmholtz.md)
- [x] [Biharmonic](biharmonic.md)
- [x] [Monge-Ampère](monge-ampere.md)

## Capstones

- [x] [Shallow water: a channel, from finite volumes](shallow-water.md)
- [x] [Gas dynamics: shock tubes, the compressible Euler equations](gas-dynamics.md)
- [x] [Kelvin-Helmholtz: rolls where two streams of gas meet](kelvin-helmholtz.md)
- [x] [Navier-Stokes, with Euler: flow round an obstacle](navier-stokes.md)
- [x] [Lattice Boltzmann: the same flows from colliding particles](lattice-flow.md)
- [x] [Maxwell, with the electromagnetic wave equation: fields on a staggered grid](maxwell.md)
- [x] [Schrödinger: a packet meeting a barrier](schrodinger.md)
- [x] [Dirac](dirac.md)
- [x] [Elasticity, moving and static: a loaded beam, from finite elements](elasticity.md)
- [x] [Einstein: geodesics in a curved spacetime, which is where a browser can start](geodesics.md)
- [x] [A neural network against a classical solver: accuracy and cost](neural-network.md)
- [x] [One Gaussian, many equations: the same start under each, side by side](gaussian.md)

## Inverse problems

Working back from noisy measurements to their cause, with
[regularisation](regularisation.md).

- [x] [Heat backwards](heat-backwards.md): the start, from a later temperature
- [x] [A hidden source](hidden-source.md), from a few sensors
- [x] [An unknown material](conductivity.md): the conductivity, from the temperature
