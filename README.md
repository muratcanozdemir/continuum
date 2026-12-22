# Continuum

Interactive demonstrations of partial differential equations, each with the
numerical method that solves it, an exact solution to check the method against,
and a page that explains both. No dependencies; everything runs in the browser.

**Read and play:** <https://muratcanozdemir.github.io/continuum/>

| Equation | What it shows | Status |
|---|---|---|
| [Heat](doc/heat.md) | diffusion; explicit, Crank-Nicolson and backward Euler; three kinds of boundary; stability and convergence | done |
| [Wave](doc/wave.md) | finite speed, reflection, travelling and struck strings; leapfrog and two implicit schemes; energy, phase error | done |
| Advection | transport and numerical dispersion | planned |
| Burgers | steepening and shocks | planned |

## Development

Node.js 22 or newer, [mdBook](https://github.com/rust-lang/mdBook), and Chrome
for the browser test. `make help` lists the targets; `make ci` runs what CI runs.

```sh
make test      # solvers, exact solution and the book's claims
make browser   # the built lab, driven in headless Chrome
make serve     # preview the site
```

The lab is in `doc/lab/`, the pages in `doc/`, and the tests in `tests/`.
[CONTRIBUTING.md](CONTRIBUTING.md) says how to add an equation.

## License

[MIT](LICENSE)
