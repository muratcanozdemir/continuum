// Drawing a start from the keyboard: where the arrows take the cursor, and what
// raising a line at a place does to it.

/** How far one press moves the cursor, as a fraction of the picture. */
export const STRIDE = 1 / 32;

export const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] };

const within = (v, low, high) => Math.min(Math.max(v, low), high);

/** The cursor [x, y], each from 0 to 1, after an arrow. */
export const moved = ([x, y], [dx, dy]) => [within(x + dx * STRIDE, 0, 1), within(y + dy * STRIDE, 0, 1)];

/** Raises the drawn line by `by` at node i, less to either side, kept in bounds. */
export function raise(drawn, i, by, low, high, half = 8) {
  for (let k = -half; k <= half; k++) {
    const j = i + k;
    if (j < 0 || j >= drawn.length) continue;
    const weight = (1 + Math.cos((Math.PI * k) / (half + 1))) / 2;
    drawn[j] = within(drawn[j] + by * weight, low, high);
  }
  return drawn;
}
