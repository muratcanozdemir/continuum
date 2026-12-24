# Continuum

Interactive demonstrations of partial differential equations, each with the
numerical method that solves it, an exact or independent reference to check the method against,
and a page that explains both. No dependencies; everything runs in the browser.
Chrome is the supported browser.

**Read and play:** <https://muratcanozdemir.github.io/continuum/>

[![Nine equations started from the same bump, each plotted beside its reference](doc/images/gaussian.png)](https://muratcanozdemir.github.io/continuum/lab/gaussian/index.html)

[![The Navier-Stokes lab: eddies shed behind a cylinder](doc/images/navier-stokes.png)](https://muratcanozdemir.github.io/continuum/lab/navier-stokes/index.html)

A lab's settings are kept in its address, so a link can open it in a chosen state:
for example, the [heat equation going unstable](https://muratcanozdemir.github.io/continuum/lab/heat/index.html#initial=box&r=-0.097).

Built as parts that fit together: foundations, then equations, then capstones
made from both. [The roadmap](doc/roadmap.md) lists all of them.

| Foundation | What it is |
|---|---|
| [Differences and boundaries](doc/differences.md) | the second difference under Dirichlet, Neumann and periodic ends, and its implicit solve |
| [Linear solvers](doc/linear_solvers.md) | tridiagonal and cyclic systems in linear time |
| [Time integrators](doc/integrators.md) | Euler, Heun, Runge-Kutta 4, Strang splitting and where each is stable |
| [Fourier](doc/fourier.md) | the fast transform and spectral derivatives |
| [Finite volumes](doc/finite_volumes.md) | conservation laws with HLL fluxes, slope limiters and three boundaries |
| [Grids in two dimensions](doc/grids.md) | fields, the five-point Laplacian, alternating-direction implicit steps |
| [Iterative solvers](doc/iterative.md) | over-relaxation, conjugate gradients and multigrid |
| [Staggered grids](doc/staggered.md) | two quantities that drive each other, half a cell and half a step apart |
| [Finite elements](doc/finite_elements.md) | hat functions on uneven nodes, assembled and solved |
| [Triangles](doc/triangles.md) | linear elements on triangle meshes of any shape, assembled into a sparse matrix |
| [The method of characteristics](doc/characteristics.md) | following paths back: semi-Lagrangian steps of any length |
| [Lattice Boltzmann](doc/lattice_boltzmann.md) | a viscous fluid from particles that collide and move on |
| [Regularisation](doc/regularisation.md) | inverting noisy data: truncation, Tikhonov, early stopping and how to choose their strength |
| [Measuring convergence](doc/convergence.md) | norms of the error and the observed order |

### Diffusion

| Equation | What it shows |
|---|---|
| [Heat](doc/heat.md) | diffusion; explicit, Crank-Nicolson and backward Euler; three kinds of boundary; stability and convergence |
| [Heat on a plate](doc/heat-plate.md) | a hot region on a cold square; explicit and alternating-direction schemes; held or insulated edges; exact series |
| [Fokker-Planck](doc/fokker-planck.md) | probability drifting and spreading; Chang-Cooper finite volumes; exact Ornstein-Uhlenbeck solution |
| [Black-Scholes](doc/black-scholes.md) | option values; three schemes; the formula and the expectation; ringing at a jump |
| [American options](doc/american-options.md) | when to exercise: a free boundary; Brennan-Schwartz, projected SOR and simpler schemes against a tree; the perpetual option |
| [Stefan](doc/stefan.md) | melting and freezing, where the boundary is itself unknown; enthalpy and front-tracking methods; Neumann’s exact solution |

### Waves

| Equation | What it shows |
|---|---|
| [Wave](doc/wave.md) | finite speed, reflection, travelling and struck strings; leapfrog and two implicit schemes; energy, phase error |
| [Vibrating membrane](doc/membrane.md) | a square drum head; leapfrog and an alternating-direction implicit scheme; exact modes |
| [Telegraph](doc/telegraph.md) | a damped wave on a transmission line; distortion and the distortionless line; two schemes, three ends |
| [Klein-Gordon](doc/klein-gordon.md) | dispersive waves with a mass; packet speed against crest speed; exact modes |

### Transport

| Equation | What it shows |
|---|---|
| [Advection](doc/advection.md) | transport, numerical diffusion and dispersion; upwind, Lax-Friedrichs, Lax-Wendroff and the unstable centred scheme; periodic and inflow |
| [Continuity](doc/continuity.md) | conservation of mass in a flow of varying speed; finite volumes with limiters; exact along the paths |
| [Tracer in a flow](doc/tracer.md) | dye carried round, sheared and swirled in two dimensions; upwind and semi-Lagrangian schemes; paths traced back |

### Nonlinear waves and fronts

| Equation | What it shows |
|---|---|
| [Burgers](doc/burgers.md) | steepening, shocks and rarefactions; Godunov, Lax-Friedrichs, MacCormack and a non-conservative scheme; viscosity; Cole-Hopf exact solution |
| [Korteweg-de Vries](doc/kdv.md) | solitons; Zabusky-Kruskal and Fourier spectral schemes; exact one and two solitons |
| [Sine-Gordon](doc/sine-gordon.md) | kinks, breathers and collisions; leapfrog and a semi-implicit scheme; four exact solutions |
| [Eikonal](doc/eikonal.md) | arrival times of fronts; fast marching and fast sweeping; bending rays and diffraction through a gap |
| [Hamilton-Jacobi](doc/hamilton-jacobi.md) | corners from smooth starts; Godunov, Lax-Friedrichs, ENO and central schemes; the Hopf-Lax formula |
| [Kuramoto-Sivashinsky](doc/kuramoto-sivashinsky.md) | order breaking into chaos; exponential time stepping against a mode-by-mode reference; history in space and time |

### Reaction and diffusion

| Equation | What it shows |
|---|---|
| [Fisher-KPP](doc/fisher.md) | a population front; split and explicit schemes; an exact front and a finer reference |
| [Allen-Cahn](doc/allen-cahn.md) | two phases and moving walls; split, semi-implicit and explicit schemes; an exact wall; free energy |
| [Gray-Scott](doc/gray-scott.md) | spots, stripes and mazes; explicit and semi-implicit schemes; uniform states and decay rates as checks |
| [Cahn-Hilliard](doc/cahn-hilliard.md) | two substances separating and coarsening; a Fourier spectral scheme; total kept, energy falling |

### Equilibrium

| Equation | What it shows |
|---|---|
| [Laplace's](doc/laplace.md) | steady temperature; Jacobi, Gauss-Seidel, SOR, conjugate gradients and multigrid, sweep by sweep; exact harmonic functions |
| [Poisson's](doc/poisson.md) | sources inside; the sweeps of the Laplace lab; exact sine modes; paint your own source |
| [Poisson on other domains](doc/domains.md) | an L, a ring and a square with a hole on triangle meshes; a corner that costs accuracy and a mesh that wins it back |
| [Helmholtz](doc/helmholtz.md) | driven vibration and resonance; sweeps that diverge, conjugate gradients and a direct solve; exact sine modes |
| [Biharmonic](doc/biharmonic.md) | a clamped or simply supported plate; sweeps and conjugate gradients, preconditioned or not; textbook deflections |
| [Monge-Ampère](doc/monge-ampere.md) | a fully nonlinear equation; convex and concave solutions; a stencil sweep and repeated Poisson solves |

### Capstones

| Equation | What it shows |
|---|---|
| [Shallow water](doc/shallow-water.md) | dam breaks and bores; HLL finite volumes against the exact Riemann solution; what goes wrong without momentum |
| [Gas dynamics](doc/gas-dynamics.md) | shock tubes: shocks, contacts and fans; HLL and HLLC finite volumes against the exact Riemann solution |
| [Kelvin-Helmholtz](doc/kelvin-helmholtz.md) | two streams of gas rolling up; the growth rate of linear theory and an exact carried ripple |
| [Navier-Stokes and Euler](doc/navier-stokes.md) | flow past a cylinder, a lid-driven box and fading vortices; projection on a staggered grid |
| [Lattice Boltzmann flow](doc/lattice-flow.md) | the same flows from colliding particles; three collisions, beside the projection method |
| [Maxwell](doc/maxwell.md) | glass, slits and a lens on Yee’s grid; energy and divergence kept exactly; Fresnel and cavity modes |
| [Schrödinger](doc/schrodinger.md) | packets, tunnelling and a well; split-step, Crank-Nicolson and an unstable explicit scheme; exact packets and transmission |
| [Dirac](doc/dirac.md) | Klein’s paradox, trembling motion and fermion doubling; exact Fourier stepping and two difference schemes |
| [Elasticity](doc/elasticity.md) | a loaded beam and two kinds of wave with finite elements; locking; beam theory and exact modes |
| [Geodesics](doc/geodesics.md) | orbits that precess, light that bends and a horizon; exact angles; Euler, leapfrog and Runge-Kutta |
| [Physics-informed network](doc/neural-network.md) | a neural network trained on the heat equation, against Crank-Nicolson: accuracy, cost and the waves it cannot learn |
| [One Gaussian, many equations](doc/gaussian.md) | nine of the labs run side by side from one start, each beside its reference |

### Inverse problems

| Problem | What it shows |
|---|---|
| [Heat backwards](doc/heat-backwards.md) | the start from a noisy later temperature; why it is lost and eight ways to regain some of it; the wave equation for contrast |
| [Hidden sources](doc/hidden-source.md) | heat sources from a few sensors; smallest against sparsest; where the sensors must be |
| [Unknown materials](doc/conductivity.md) | the conductivity of a rod from its temperature; adjoint gradients, Gauss-Newton and Levenberg-Marquardt; where the data say nothing |

## Development

Node.js 22 or newer, [mdBook](https://github.com/rust-lang/mdBook), and Chrome
for the browser test. `make help` lists the targets; `make ci` runs what CI runs.

```sh
make test      # solvers, exact solution and the book's claims
make browser   # the built labs, driven in headless Chrome
make serve     # preview the site
```

The labs are in `doc/lab/`, the pages in `doc/`, and the tests in `tests/`.
[CONTRIBUTING.md](CONTRIBUTING.md) says how to add an equation.

## License

[MIT](LICENSE)
