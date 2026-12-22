// What a telegraph run starts from: the voltage, and dt times its rate.

import { startState as wave } from '../wave/start.mjs';

const WAVE = { short: 'fixed', open: 'free', periodic: 'periodic' };

export function startState({ profile, motion, boundary, cells, courant, bdt }) {
  // The wave's travelling start gives -+ c V'; a leaking line adds -b V.
  const { u, move } = wave({ profile, motion, boundary: WAVE[boundary], cells, courant });
  return { u, move: move.map((value, i) => value - bdt * u[i]) };
}
