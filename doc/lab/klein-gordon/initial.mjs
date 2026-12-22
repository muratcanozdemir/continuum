import { INITIAL } from '../initial.mjs';

export const SHAPES = {
  packet: { label: 'A wave packet', f: (s) => Math.exp(-(((s - 0.3) / 0.08) ** 2)) * Math.cos(2 * Math.PI * 12 * (s - 0.3)) },
  ...INITIAL,
};
