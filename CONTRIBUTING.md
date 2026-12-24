# Adding to Continuum

[The roadmap](doc/roadmap.md) lists what is here and what comes next. Before
writing a helper, look at the foundations and use or extend what is there.

## An equation

`make ci` runs what CI runs. An equation is done when it has all of these.

1. **The solver** in `doc/lab/<name>/`, with no dependencies and no access to the page,
   so that Node can test it.
2. **An exact or independent reference** that shares no code with the solver.
   Where it does share some, a comment in the reference and a sentence on the page
   say what, and what the comparison therefore cannot catch.
3. **Tests** in `tests/`: what the scheme conserves, where it is stable and where
   it is not, and its observed order of convergence.
4. **The study** in `doc/lab/<name>/study.mjs`, where the page has a Measure
   button: a default export from the settings to the rows, run in a worker, so
   with no access to the page. It goes through its grids with `eachGrid`, which
   is how the page knows how far it has got.
5. **The lab page**, exposing initial conditions, domain, parameters, time
   evolution, the reference beside the numerical solution, stability and
   convergence. Boundary conditions are a control where the choice teaches
   something; where the problem or its cases fix them, the page says what they
   are. Extend `tests/browser.mjs` to drive it.
6. **The book page** in `doc/<name>.md`, with an entry in `doc/SUMMARY.md`:
   definition, assumptions, derivation, interpretation and method. Include code
   from the lab with `{{#include lab/file.mjs:anchor}}`, marked in the source by
   `// ANCHOR: anchor` and `// ANCHOR_END: anchor`. Numbers quoted from the code
   are checked by a test. It ends with things to try in the lab, and the lab's
   `index.html` has a description of its own.
7. **A place in the lists**: its family in `doc/lab/catalogue.mjs`, and the same
   place in `doc/lab/index.html`, `doc/SUMMARY.md` and the tables of `README.md`
   and `doc/introduction.md`. The page loads `../nav.mjs`, and links the main
   site's `/theme/v1/` tokens and top bar as the other labs do.

## A foundation

A module beside the equation folders in `doc/lab/`, a page under Foundations in
`doc/SUMMARY.md` that includes it, tests in `tests/foundations.test.mjs`, and a
row in the README. It comes before the first equation that needs it.

## Layout

Each equation has a folder in `doc/lab/` with its page and what only it needs:
usually a solver, a problem that describes its cases and its exact solution. What
they share is beside the folders. `app.mjs` runs a lab's page, with `keys.mjs` for drawing from the keyboard, `plot.mjs`
and `plane.mjs` to draw, `url.mjs` to keep the settings in the address and
`nav.mjs` to move between labs. `run.mjs` steps a run, `pace.mjs` says how many steps a frame can take,
`measure.mjs` compares,
`measuring.mjs` runs a study in `worker.mjs` and `progress.mjs` reports it,
and `problem.mjs` runs and refines a problem described on a grid.
`stationary.mjs` and `stationary-ui.mjs` serve the equilibrium labs,
`initial.mjs` and `plane.mjs` have the starting shapes, `modes2d.mjs` and
`spectral.mjs` sum exact solutions mode by mode, and `catalogue.mjs` is the list
of labs. The rest are the foundations. Add the new lab's table to `tests/table.mjs`.
