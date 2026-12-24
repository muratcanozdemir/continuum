// How many steps to take between two pictures, so that the page stays awake.

/** What a frame may spend on stepping, in milliseconds. */
export const BUDGET = 30;

/** No frame takes more steps than this, however cheap they are. */
export const MOST = 2000;

/**
 * Starts at one step and grows, doubling at most, while there is time to spare. `record` is told
 * how long the steps took and how long the reference took to follow them.
 */
export function createPace({ budget = BUDGET, most = MOST } = {}) {
  let allowed = 1;
  return {
    get allowed() {
      return allowed;
    },
    reset() {
      allowed = 1;
    },
    record(count, stepping, following) {
      const spent = stepping + following;
      if (spent <= budget) {
        // Only a frame that used what it was allowed says that more would fit.
        // Twice as many at most, and no more than the time taken says will fit.
        if (count >= allowed) allowed = Math.max(allowed, Math.min(2 * allowed, Math.floor((count * budget) / spent), most));
        return;
      }
      // A reference summed afresh costs the same however few the steps, so the
      // steps themselves are always left half the budget.
      const share = Math.max(budget / spent, stepping > 0 ? budget / 2 / stepping : 0);
      allowed = Math.max(1, Math.min(Math.floor(count * share), most));
    },
  };
}
