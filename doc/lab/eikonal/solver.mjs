// |grad T| = s on an n by n grid: T is when a front starting at the given nodes
// arrives, where it travels at speed 1 / s. A grid is { n, slowness, fixed, wall }.

/** Times not yet known. */
export const UNKNOWN = 100;

// ANCHOR: update
/**
 * The time at a node from the earlier of its neighbours in each direction,
 * (T - a)^2 + (T - b)^2 = (h s)^2, taking the front to come only from where it
 * was sooner (Godunov).
 */
export function update(T, c, { n, slowness, wall }) {
  const w = n + 1;
  const [i, j] = [c % w, Math.floor(c / w)];
  const at = (ok, k) => (ok && !wall[k] ? T[k] : UNKNOWN);
  const a = Math.min(at(i > 0, c - 1), at(i < n, c + 1));
  const b = Math.min(at(j > 0, c - w), at(j < n, c + w));
  const d = slowness[c] / n;
  if (Math.abs(a - b) >= d) return Math.min(a, b) + d;
  return (a + b + Math.sqrt(2 * d * d - (a - b) ** 2)) / 2;
}
// ANCHOR_END: update

const free = (grid, c) => !grid.fixed[c] && !grid.wall[c];

// ANCHOR: sweeping
/** Fast sweeping: Gauss-Seidel passes in four orderings in turn, one each call. */
export function sweeping(grid) {
  const { n } = grid;
  let pass = 0;
  return (T) => {
    const [right, up] = [pass % 4 < 2, pass % 2 === 0];
    for (let q = 0; q <= n; q++) {
      for (let p = 0; p <= n; p++) {
        const c = (up ? q : n - q) * (n + 1) + (right ? p : n - p);
        if (free(grid, c)) T[c] = Math.min(T[c], update(T, c, grid));
      }
    }
    pass++;
  };
}
// ANCHOR_END: sweeping

// ANCHOR: marching
/**
 * Fast marching: settle the earliest unsettled node, then update its neighbours,
 * as in Dijkstra's shortest paths. Each call settles n + 1 nodes.
 */
export function marching(grid) {
  const { n } = grid;
  const w = n + 1;
  const heap = [];
  const settled = new Uint8Array(w * w);
  const push = (entry) => {
    let i = heap.push(entry) - 1;
    for (; i > 0 && heap[(i - 1) >> 1][0] > entry[0]; i = (i - 1) >> 1) heap[i] = heap[(i - 1) >> 1];
    heap[i] = entry;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
        if (child >= heap.length || heap[child][0] >= last[0]) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
    }
    return top;
  };
  let started = false;
  return (T) => {
    if (!started) T.forEach((t, c) => t < UNKNOWN && !grid.wall[c] && push([t, c]));
    started = true;
    for (let count = 0; count < w && heap.length > 0; ) {
      const [, c] = pop();
      if (settled[c]) continue;
      settled[c] = 1;
      count++;
      const [i, j] = [c % w, Math.floor(c / w)];
      for (const [ok, k] of [[i > 0, c - 1], [i < n, c + 1], [j > 0, c - w], [j < n, c + w]]) {
        if (!ok || settled[k] || !free(grid, k)) continue;
        const t = update(T, k, grid);
        if (t < T[k]) {
          T[k] = t;
          push([t, k]);
        }
      }
    }
  };
}
// ANCHOR_END: marching

/** Every node at once from the last values: slow, one cell of progress a call. */
export function jacobi(grid) {
  return (T) => {
    const old = Float64Array.from(T);
    for (let c = 0; c < T.length; c++) if (free(grid, c)) T[c] = Math.min(old[c], update(old, c, grid));
  };
}
