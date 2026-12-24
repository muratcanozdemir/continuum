// Telling whoever is waiting how far a study has got.

let report = () => {};

/** `to(done, total)` is called before each grid of a study from here on. */
export const onProgress = (to) => (report = to);

/** `items.map(f)`, saying before each item how many are behind it. */
export const eachGrid = (items, f) =>
  items.map((item, i) => {
    report(i, items.length);
    return f(item);
  });
