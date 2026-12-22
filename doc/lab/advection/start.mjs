// The state a run starts from: the initial shape at the nodes, meeting the
// boundary condition.

import { sample } from '../initial.mjs';

export function startState({ profile, boundary, cells, velocity, inflow }) {
  const u = sample(profile, cells);
  if (boundary === 'periodic') u[cells] = u[0];
  else u[velocity > 0 ? 0 : cells] = inflow;
  return u;
}
