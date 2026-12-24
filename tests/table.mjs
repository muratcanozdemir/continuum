// The convergence tables of the book's pages, computed from the code.
// Run this file to rewrite them.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { convergence as heat } from '../doc/lab/heat/convergence.mjs';
import { convergence as wave } from '../doc/lab/wave/convergence.mjs';
import { convergence as advection } from '../doc/lab/advection/convergence.mjs';
import { convergence as burgers } from '../doc/lab/burgers/convergence.mjs';
import { convergence as telegraph } from '../doc/lab/telegraph/convergence.mjs';
import { converge } from '../doc/lab/problem.mjs';
import { problem as fisher } from '../doc/lab/fisher/problem.mjs';
import { problem as p_allen_cahn } from '../doc/lab/allen-cahn/problem.mjs';
import { problem as p_klein_gordon } from '../doc/lab/klein-gordon/problem.mjs';
import { problem as p_sine_gordon } from '../doc/lab/sine-gordon/problem.mjs';
import { problem as p_fokker_planck } from '../doc/lab/fokker-planck/problem.mjs';
import { problem as p_black_scholes } from '../doc/lab/black-scholes/problem.mjs';
import { problem as p_american } from '../doc/lab/american-options/problem.mjs';
import { problem as p_continuity } from '../doc/lab/continuity/problem.mjs';
import { problem as p_kdv } from '../doc/lab/kdv/problem.mjs';
import { problem as p_membrane } from '../doc/lab/membrane/problem.mjs';
import { problem as p_plate } from '../doc/lab/heat-plate/problem.mjs';
import { problem as p_tracer } from '../doc/lab/tracer/problem.mjs';
import { problem as p_laplace } from '../doc/lab/laplace/problem.mjs';
import { problem as p_poisson } from '../doc/lab/poisson/problem.mjs';
import { problem as p_helmholtz } from '../doc/lab/helmholtz/problem.mjs';
import { problem as p_biharmonic } from '../doc/lab/biharmonic/problem.mjs';
import { problem as p_monge_ampere } from '../doc/lab/monge-ampere/problem.mjs';
import { problem as p_eikonal } from '../doc/lab/eikonal/problem.mjs';
import { problem as p_hamilton_jacobi } from '../doc/lab/hamilton-jacobi/problem.mjs';
import { problem as p_schrodinger } from '../doc/lab/schrodinger/problem.mjs';
import { problem as p_dirac } from '../doc/lab/dirac/problem.mjs';
import { INITIAL } from '../doc/lab/initial.mjs';

export const TABLE = /(<!-- convergence table -->\n)([\s\S]*?)(<!-- end convergence table -->)/;

function markdown(headings, columns, first = 'Cells') {
  const rows = columns[0].map((row, i) => `| ${row.n} | ${columns.map((c) => c[i].error.toExponential(2)).join(' | ')} |`);
  return [`| ${first} | ${headings.join(' | ')} |`, `|---|${headings.map(() => '---|').join('')}`, ...rows, ''].join('\n');
}

import { gridStudy } from '../doc/lab/gray-scott/problem.mjs';

import { gridStudy as separation } from '../doc/lab/cahn-hilliard/problem.mjs';

import { study as channel } from '../doc/lab/shallow-water/problem.mjs';

import { study as vortices } from '../doc/lab/navier-stokes/problem.mjs';

import { study as fields } from '../doc/lab/maxwell/problem.mjs';

import { study as solids } from '../doc/lab/elasticity/problem.mjs';

import { study as paths } from '../doc/lab/geodesics/problem.mjs';

import { study as together } from '../doc/lab/gaussian/panels.mjs';

import { study as traced } from '../doc/lab/characteristics.mjs';

import { study as lattice } from '../doc/lab/lattice.mjs';

import { study as flames } from '../doc/lab/kuramoto-sivashinsky/problem.mjs';

import { study as melting } from '../doc/lab/stefan/problem.mjs';

import { study as tubes } from '../doc/lab/gas-dynamics/problem.mjs';

import { study as streams } from '../doc/lab/kelvin-helmholtz/problem.mjs';

import { study as gridded, trained } from '../doc/lab/neural-network/problem.mjs';

import { study as collisions } from '../doc/lab/lattice-flow/problem.mjs';

import { study as shapes } from '../doc/lab/domains/problem.mjs';

import { study as inverted } from '../doc/lab/inverse.mjs';
import { study as reversed } from '../doc/lab/heat-backwards/problem.mjs';
import { study as located } from '../doc/lab/hidden-source/problem.mjs';
import { study as materials } from '../doc/lab/conductivity/problem.mjs';

export const TABLES = {
  'conductivity.md': () =>
    [
      '| Method | Wave | Wave, two experiments | Layer, two experiments | Poor patch, right end 0.25 |',
      '|---|---|---|---|---|',
      ...materials().map(({ label, errors }) => `| ${label} | ${errors.map((e) => (e < 100 ? e.toFixed(3) : 'off the scale')).join(' | ')} |`),
      '',
    ].join('\n'),
  'hidden-source.md': () =>
    [
      '| Sensors | Two sources, Tikhonov | Two, sparsity | Three, Tikhonov | Three, sparsity |',
      '|---|---|---|---|---|',
      ...located().map(({ label, errors }) => `| ${label} | ${errors.map((e) => e.toFixed(3)).join(' | ')} |`),
      '',
    ].join('\n'),
  'heat-backwards.md': () =>
    [
      '| Method | Gaussian, 1% | Gaussian, 0.1% | Box, 1% | Two peaks, 1% | Sine, 1% |',
      '|---|---|---|---|---|---|',
      ...reversed().map(({ label, errors }) => `| ${label} | ${errors.map((e) => (e < 100 ? e.toFixed(3) : e.toExponential(0))).join(' | ')} |`),
      '',
    ].join('\n'),
  'regularisation.md': () =>
    [
      '| Noise | Plain | Truncated | Tikhonov | Smooth | Landweber | Conjugate gradients | L-curve |',
      '|---|---|---|---|---|---|---|---|',
      ...inverted().map(({ level, ...errors }) => `| ${100 * level}% | ${Object.values(errors).map((e) => e.toFixed(3)).join(' | ')} |`),
      '',
    ].join('\n'),
  'domains.md': () =>
    markdown(
      ['L, uniform', 'L, graded', 'Ring', 'Hole'],
      [['corner', 'uniform'], ['corner', 'graded'], ['ring'], ['hole']].map(([initial, mesh]) => shapes({ initial, mesh }, [4, 8, 16, 32, 64])),
    ),
  'lattice-flow.md': () =>
    markdown(['Regularised', 'BGK', 'Two relaxation times'], ['regularised', 'bgk', 'two-times'].map((collision) => collisions({ collision }))),
  'neural-network.md': () =>
    [
      '| Method | Numbers to find | Max error |',
      '|---|---|---|',
      ...gridded({}).map((row) => `| Crank-Nicolson, ${row.n} cells | ${row.n - 1} a step | ${row.error.toExponential(2)} |`),
      ...trained({}, [500, 2000, 5000]).map((row) => `| Network, ${row.steps} steps of training | ${row.unknowns} | ${row.error.toExponential(2)} |`),
      ...trained({ scheme: 'penalty' }, [5000]).map((row) => `| Network with penalties, ${row.steps} steps | ${row.unknowns} | ${row.error.toExponential(2)} |`),
      '',
    ].join('\n'),
  'kelvin-helmholtz.md': () => markdown(['HLLC', 'First order'], ['hllc', 'first-order'].map((scheme) => streams({ scheme }))),
  'gas-dynamics.md': () =>
    markdown(
      ['Sod, HLLC', 'Sod, first order', 'Ripple, HLLC'],
      [['sod', 'hllc'], ['sod', 'first-order'], ['wave', 'hllc']].map(([initial, scheme]) => tubes({ initial, scheme })),
    ),
  'stefan.md': () =>
    markdown(['Enthalpy, explicit', 'Enthalpy, implicit', 'Front tracking'], ['enthalpy', 'enthalpy-implicit', 'tracking'].map((scheme) => melting({ scheme }))),
  'kuramoto-sivashinsky.md': () =>
    markdown(
      ['ETDRK4', 'Crank-Nicolson, Adams-Bashforth'],
      ['etdrk4', 'cnab2'].map((scheme) => flames({ scheme }, 5, [1, 0.5, 0.25, 0.125, 0.0625])),
      'Steps to time 5',
    ),
  'lattice_boltzmann.md': () => markdown(['Velocity'], [lattice(0.8)]),
  'characteristics.md': () => markdown(['Linear', 'Cubic'], ['linear', 'cubic'].map((order) => traced(order))),
  'gaussian.md': () =>
    [
      '| Equation | 128 cells | 256 cells |',
      '|---|---|---|',
      ...together().map(({ title, errors }) => `| ${title} | ${errors.map((e) => (e < 1e-9 ? 'rounding' : e.toExponential(2))).join(' | ')} |`),
      '',
    ].join('\n'),
  'geodesics.md': () =>
    markdown(['Runge-Kutta', 'Leapfrog', 'Euler'], ['rk4', 'leapfrog', 'euler'].map((scheme) => paths({ scheme })), 'Steps per orbit'),
  'elasticity.md': () => markdown(['Full', 'Selective'], ['full', 'selective'].map((scheme) => solids({ scheme }))),
  'maxwell.md': () =>
    markdown(['Mode', 'Pulse', 'Glass'], ['mode', 'pulse', 'glass'].map((initial) => fields({ initial }, 0.5, [64, 128, 256]))),
  'navier-stokes.md': () => markdown(['Error'], [vortices({})]),
  'shallow-water.md': () =>
    markdown(
      ['Dam, limited', 'Dam, first order', 'Dam, depth and velocity', 'Raised patch'],
      [['dam', 'monotonized-central'], ['dam', 'first-order'], ['dam', 'primitive'], ['hump', 'monotonized-central']].map(([initial, scheme]) => channel({ initial, scheme })),
    ),
  'cahn-hilliard.md': () => markdown(['Error'], [separation({})]),
  'gray-scott.md': () => markdown(['Error'], [gridStudy({})]),
  'heat.md': () =>
    markdown(
      ['FTCS', 'Crank-Nicolson', 'Backward Euler'],
      ['ftcs', 'crank-nicolson', 'backward-euler'].map((scheme) =>
        heat({ scheme, initial: INITIAL.gaussian.f, boundary: 'dirichlet', length: 1, alpha: 0.01, time: 1 }),
      ),
    ),
  'wave.md': () =>
    markdown(
      ['Leapfrog', 'θ = 1/4', 'θ = 1/2'],
      ['leapfrog', 'average-acceleration', 'implicit'].map((scheme) =>
        wave({ scheme, profile: INITIAL.gaussian.f, motion: 'right', boundary: 'fixed', length: 1, speed: 0.5, time: 1 }),
      ),
    ),
  'advection.md': () =>
    markdown(
      ['Upwind', 'Lax-Friedrichs', 'Lax-Wendroff'],
      ['upwind', 'lax-friedrichs', 'lax-wendroff'].map((scheme) =>
        advection({ scheme, profile: INITIAL.gaussian.f, boundary: 'periodic', length: 1, velocity: 0.5, time: 1 }),
      ),
    ),
  'burgers.md': () =>
    markdown(
      ['Godunov', 'Lax-Friedrichs', 'MacCormack'],
      ['godunov', 'rusanov', 'maccormack'].map((scheme) =>
        burgers({ scheme, profile: INITIAL.gaussian.f, boundary: 'periodic', length: 1, time: 0.06 }),
      ),
    ),
  'telegraph.md': () =>
    markdown(
      ['Leapfrog', 'Average acceleration'],
      ['leapfrog', 'average-acceleration'].map((scheme) =>
        telegraph({ scheme, profile: INITIAL.gaussian.f, motion: 'right', boundary: 'open', length: 1, speed: 0.5, a: 0.3, b: 0, time: 1 }),
      ),
    ),
  'fisher.md': () =>
    markdown(
      ['Split', 'Explicit'],
      ['split', 'explicit'].map((scheme) => converge(fisher, { scheme }, 1, [50, 100, 200, 400])),
    ),
  'allen-cahn.md': () =>
    markdown(
      ['Split', 'Semi-implicit', 'Explicit'],
      ['split', 'semi-implicit', 'explicit'].map((scheme) => converge(p_allen_cahn, { scheme, step: 0.01 }, 2, [32, 64, 128, 256])),
    ),
  'klein-gordon.md': () =>
    markdown(
      ['Leapfrog', 'Average acceleration'],
      ['leapfrog', 'average-acceleration'].map((scheme) => converge(p_klein_gordon, { scheme,  }, 1, [64, 128, 256, 512])),
    ),
  'sine-gordon.md': () =>
    markdown(
      ['Leapfrog', 'Semi-implicit'],
      ['leapfrog', 'semi-implicit'].map((scheme) => converge(p_sine_gordon, { scheme,  }, 4, [100, 200, 400, 800])),
    ),
  'fokker-planck.md': () =>
    markdown(
      ['Crank-Nicolson', 'Backward Euler'],
      ['crank-nicolson', 'backward-euler'].map((scheme) => converge(p_fokker_planck, { scheme,  }, 1, [30, 60, 120, 240])),
    ),
  'black-scholes.md': () =>
    markdown(
      ['Crank-Nicolson', 'Implicit'],
      ['crank-nicolson', 'implicit'].map((scheme) => converge(p_black_scholes, { scheme,  }, 1, [40, 80, 160, 320])),
    ),
  'american-options.md': () =>
    markdown(
      ['Brennan-Schwartz', 'Implicit', 'Solve, then raise'],
      ['brennan-schwartz', 'brennan-schwartz-implicit', 'raise'].map((scheme) => converge(p_american, { scheme }, 1, [40, 80, 160, 320])),
    ),
  'continuity.md': () =>
    markdown(
      ['Upwind', 'Minmod', 'Monotonized central'],
      ['upwind', 'minmod', 'monotonized-central'].map((scheme) => converge(p_continuity, { scheme }, 1, [256, 512, 1024, 2048])),
    ),
  'kdv.md': () =>
    markdown(
      ['Spectral', 'Zabusky-Kruskal'],
      ['spectral', 'zabusky-kruskal'].map((scheme) => converge(p_kdv, { scheme,  }, 1, [128, 256, 512])),
    ),
  'heat-plate.md': () =>
    markdown(
      ['Explicit', 'ADI'],
      ['explicit', 'adi'].map((scheme) => converge(p_plate, { scheme, initial: 'gaussian' }, 1, [16, 32, 64, 128])),
    ),
  'tracer.md': () =>
    markdown(
      ['Upwind', 'Linear', 'Cubic'],
      ['upwind', 'linear', 'cubic'].map((scheme) => converge(p_tracer, { scheme }, 0.25, [32, 64, 128])),
    ),
  'membrane.md': () =>
    markdown(
      ['Leapfrog', 'Implicit'],
      ['leapfrog', 'implicit'].map((scheme) => converge(p_membrane, { scheme,  }, 1, [16, 32, 64, 128])),
    ),
  'laplace.md': () =>
    markdown(
      ['Max error'],
      ['multigrid'].map((scheme) => converge(p_laplace, { scheme, initial: 'sine' }, 30, [16, 32, 64, 128])),
    ),
  'poisson.md': () =>
    markdown(
      ['Max error'],
      ['multigrid'].map((scheme) => converge(p_poisson, { scheme, initial: 'gaussian' }, 30, [16, 32, 64, 128])),
    ),
  'helmholtz.md': () =>
    markdown(
      ['Max error'],
      ['direct'].map((scheme) => converge(p_helmholtz, { scheme, k: 12 }, 1, [16, 32, 64, 128])),
    ),
  'biharmonic.md': () =>
    markdown(
      ['Max error'],
      ['preconditioned'].map((scheme) => converge(p_biharmonic, { scheme, initial: 'wave' }, 80, [8, 16, 32, 64])),
    ),
  'monge-ampere.md': () =>
    markdown(
      ['Smooth', 'Sphere'],
      ['exponential', 'sphere'].map((scheme) => converge(p_monge_ampere, { initial: scheme }, 800, [8, 16, 32])),
    ),
  'eikonal.md': () =>
    markdown(
      ['One source', 'Two sources', 'Gradient', 'Wall'],
      ['point', 'two', 'gradient', 'wall'].map((scheme) => converge(p_eikonal, { initial: scheme }, 129, [16, 32, 64, 128])),
    ),
  'hamilton-jacobi.md': () =>
    markdown(
      ['Godunov', 'Lax-Friedrichs', 'ENO'],
      ['godunov', 'lax-friedrichs', 'eno2'].map((scheme) => converge(p_hamilton_jacobi, { scheme,  }, 0.5, [50, 100, 200, 400])),
    ),
  'schrodinger.md': () =>
    markdown(
      ['Crank-Nicolson'],
      ['crank-nicolson'].map((scheme) => converge(p_schrodinger, { scheme, initial: 'free', step: 0.005 }, 5, [256, 512, 1024, 2048])),
    ),
  'dirac.md': () =>
    markdown(
      ['Central', 'Wilson'],
      ['central', 'wilson'].map((scheme) => converge(p_dirac, { scheme, initial: 'packet' }, 5, [256, 512, 1024, 2048])),
    ),
};

export const pagePath = (page) => fileURLToPath(new URL(`../doc/${page}`, import.meta.url));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [page, table] of Object.entries(TABLES)) {
    const path = pagePath(page);
    writeFileSync(path, readFileSync(path, 'utf8').replace(TABLE, (_, open, _old, close) => open + table() + close));
  }
}
