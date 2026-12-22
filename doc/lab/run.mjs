// The stepping of one run: its state, its clock, and when to give up.

// Past this size the run has blown up and more steps say nothing.
export const BLOW_UP = 1e6;

/** Wraps a state and the function that advances it by one time step of dt. */
export function createRun(start, next, dt) {
  let u = start;
  let steps = 0;
  let blownUp = false;
  return {
    dt,
    get u() {
      return u;
    },
    get steps() {
      return steps;
    },
    get time() {
      return steps * dt;
    },
    get blownUp() {
      return blownUp;
    },
    advance(count = 1) {
      for (let i = 0; i < count && !blownUp; i++) {
        u = next(u);
        steps++;
        blownUp = !u.every((v) => Math.abs(v) < BLOW_UP);
      }
    },
  };
}
