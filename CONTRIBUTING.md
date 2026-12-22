# Adding an equation

`make ci` runs what CI runs. An equation is done when it has all of these.

1. **The solver** in `doc/lab/`, with no dependencies and no access to the page,
   so that Node can test it.
2. **An exact or independent reference** that shares no code with the solver.
3. **Tests** in `tests/`: what the scheme conserves, where it is stable and where
   it is not, and its observed order of convergence.
4. **The lab page**, exposing initial conditions, boundary conditions, domain,
   parameters, time evolution, the reference beside the numerical solution,
   stability and convergence. Extend `tests/browser.mjs` to drive it.
5. **The book page** in `doc/<name>.md`, with an entry in `doc/SUMMARY.md`:
   definition, assumptions, derivation, interpretation and method. Include code
   from the lab with `{{#include lab/file.mjs:anchor}}`, marked in the source by
   `// ANCHOR: anchor` and `// ANCHOR_END: anchor`. Numbers quoted from the code
   are checked by a test.
6. **The tables** in `README.md` and `doc/introduction.md`.

The lab is laid out for one equation so far. Share what the second one needs
when it needs it, not before.
