// Drawing on canvases. Colours come from the style sheet, so that the light and
// dark themes are both set in one place.

const PAD = { left: 46, right: 12, top: 12, bottom: 28 };

/** Sizes the backing store to the displayed size and returns a context in CSS pixels. */
function prepare(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const g = canvas.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, width, height);
  const style = getComputedStyle(canvas);
  const colour = (name) => style.getPropertyValue(name).trim();
  return { g, width, height, colour };
}

function frame(g, width, height, colour, xTicks, yTicks, x, y) {
  g.font = '11px system-ui, sans-serif';
  g.strokeStyle = colour('--grid');
  g.fillStyle = colour('--muted');
  g.lineWidth = 1;
  for (const [value, label] of yTicks) {
    g.beginPath();
    g.moveTo(PAD.left, y(value));
    g.lineTo(width - PAD.right, y(value));
    g.stroke();
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText(label, PAD.left - 6, y(value));
  }
  for (const [value, label] of xTicks) {
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(label, x(value), height - PAD.bottom + 6);
  }
}

/** The mapping between a pointer on the profile plot and (position, value). */
export function profileScale(canvas, low, high) {
  const { width, height } = canvas.getBoundingClientRect();
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;
  return {
    x: (s) => PAD.left + s * w,
    y: (v) => PAD.top + ((high - v) / (high - low)) * h,
    position: (px) => Math.min(Math.max((px - PAD.left) / w, 0), 1),
    value: (py) => Math.min(Math.max(high - ((py - PAD.top) / h) * (high - low), low), high),
  };
}

export function drawProfile(canvas, { start, u, reference, length, origin = 0, low, high, band }) {
  const { g, width, height, colour } = prepare(canvas);
  const scale = profileScale(canvas, low, high);
  const quarter = [0, 0.25, 0.5, 0.75, 1];
  frame(
    g,
    width,
    height,
    colour,
    quarter.map((s) => [s, +(origin + s * length).toFixed(2)]),
    quarter.map((q) => low + q * (high - low)).map((v) => [v, v.toFixed(2)]),
    scale.x,
    scale.y,
  );
  const line = (values, name, dash, thickness) => {
    g.strokeStyle = colour(name);
    g.lineWidth = thickness;
    g.setLineDash(dash);
    g.beginPath();
    values.forEach((v, i) => {
      // An unstable run leaves the plot by far; keep the path drawable.
      const shown = Math.min(Math.max(v, low - (high - low)), high + (high - low));
      const px = scale.x(i / (values.length - 1));
      if (i === 0) g.moveTo(px, scale.y(shown));
      else g.lineTo(px, scale.y(shown));
    });
    g.stroke();
    g.setLineDash([]);
  };
  g.save();
  g.beginPath();
  g.rect(PAD.left, 0, width - PAD.left, height - PAD.bottom);
  g.clip();
  // A stretch of the line with something in it, as fractions of the length.
  if (band) {
    g.fillStyle = colour('--initial');
    g.globalAlpha = 0.25;
    g.fillRect(scale.x(band[0]), PAD.top, scale.x(band[1]) - scale.x(band[0]), height - PAD.top - PAD.bottom);
    g.globalAlpha = 1;
  }
  line(start, '--initial', [], 1);
  line(u, '--numerical', [], 2.5);
  line(reference, '--exact', [6, 4], 1.5);
  g.restore();
}

/** The line seen as a strip, coloured from cold to hot. */
export function drawRod(canvas, u, low, high) {
  const { g, width, height } = prepare(canvas);
  const w = width - PAD.left - PAD.right;
  const cells = u.length - 1;
  u.forEach((v, i) => {
    const heat = Math.min(Math.max((v - low) / (high - low), 0), 1);
    g.fillStyle = `hsl(${240 - 240 * heat} 80% ${32 + 28 * heat}%)`;
    const from = PAD.left + (Math.max(i - 0.5, 0) / cells) * w;
    const to = PAD.left + (Math.min(i + 0.5, cells) / cells) * w;
    g.fillRect(from, 0, to - from + 1, height);
  });
}

/** Error against grid spacing on logarithmic axes. */
export function drawConvergence(canvas, rows) {
  const { g, width, height, colour } = prepare(canvas);
  // -log10(dx), so that refining the grid reads left to right.
  const logs = rows.map((row) => [-Math.log10(row.dx), Math.log10(Math.max(row.error, 1e-16))]);
  const x0 = Math.min(...logs.map((p) => p[0]));
  const x1 = Math.max(...logs.map((p) => p[0]));
  const y0 = Math.floor(Math.min(...logs.map((p) => p[1])));
  const y1 = Math.max(Math.ceil(Math.max(...logs.map((p) => p[1]))), y0 + 1);
  const x = (v) => PAD.left + ((v - x0) / (x1 - x0)) * (width - PAD.left - PAD.right - 20) + 10;
  const y = (v) => PAD.top + ((y1 - v) / (y1 - y0)) * (height - PAD.top - PAD.bottom);
  const decades = Array.from({ length: y1 - y0 + 1 }, (_, i) => [y0 + i, `1e${y0 + i}`]);
  frame(g, width, height, colour, rows.map((row, i) => [logs[i][0], `N=${row.n}`]), decades, x, y);
  g.strokeStyle = g.fillStyle = colour('--numerical');
  g.lineWidth = 2;
  g.beginPath();
  logs.forEach(([a, b], i) => (i === 0 ? g.moveTo(x(a), y(b)) : g.lineTo(x(a), y(b))));
  g.stroke();
  for (const [a, b] of logs) {
    g.beginPath();
    g.arc(x(a), y(b), 3.5, 0, 2 * Math.PI);
    g.fill();
  }
}

/**
 * The gain per step and the relative speed of each mode, against radians per
 * node. 1 is what the equation does, for both.
 */
export function drawModes(canvas, rows) {
  const { g, width, height, colour } = prepare(canvas);
  const low = -1;
  const high = 2;
  const x = (theta) => PAD.left + (theta / Math.PI) * (width - PAD.left - PAD.right - 20) + 10;
  const y = (v) => PAD.top + ((high - v) / (high - low)) * (height - PAD.top - PAD.bottom);
  const xTicks = [[0, '0'], [Math.PI / 4, 'π/4'], [Math.PI / 2, 'π/2'], [Math.PI, 'π']];
  frame(g, width, height, colour, xTicks, [-1, 0, 1, 2].map((v) => [v, String(v)]), x, y);
  for (const [key, name, dash] of [
    ['gain', '--numerical', []],
    ['speed', '--exact', [6, 4]],
  ]) {
    g.strokeStyle = colour(name);
    g.lineWidth = 2;
    g.setLineDash(dash);
    g.beginPath();
    rows.forEach((row, i) => {
      const shown = Math.min(Math.max(row[key], low), high);
      if (i === 0) g.moveTo(x(row.theta), y(shown));
      else g.lineTo(x(row.theta), y(shown));
    });
    g.stroke();
  }
  g.setLineDash([]);
}

/**
 * Several curves against radians per node, from 0 to pi. Each series is
 * { values, colour: a CSS variable, dash }, its values evenly spaced over that
 * range, and `top` is the top of the axis.
 */
export function drawCurves(canvas, series, top) {
  const { g, width, height, colour } = prepare(canvas);
  const x = (s) => PAD.left + s * (width - PAD.left - PAD.right - 20) + 10;
  const y = (v) => PAD.top + ((top - v) / top) * (height - PAD.top - PAD.bottom);
  const xTicks = [[0, '0'], [0.25, 'π/4'], [0.5, 'π/2'], [1, 'π']];
  frame(g, width, height, colour, xTicks, [0, 0.5, 1].map((q) => [q * top, (q * top).toPrecision(2)]), x, y);
  for (const { values, colour: name, dash = [] } of series) {
    g.strokeStyle = colour(name);
    g.lineWidth = 2;
    g.setLineDash(dash);
    g.beginPath();
    values.forEach((v, i) => {
      const [px, py] = [x(i / (values.length - 1)), y(Math.min(v, top))];
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.stroke();
  }
  g.setLineDash([]);
}

const STOPS = [[33, 60, 180], [30, 170, 190], [70, 180, 80], [240, 205, 50], [200, 40, 40]];

/** A field of values, `columns` to a row (a square if not said), as colours, from cold at low to hot at high, y upwards. */
export function drawField(canvas, values, low, high, columns = Math.round(Math.sqrt(values.length))) {
  const { g, width, height } = prepare(canvas);
  const rows = values.length / columns;
  const image = new ImageData(columns, rows);
  for (let k = 0; k < values.length; k++) {
    const heat = Math.min(Math.max((values[k] - low) / (high - low), 0), 1) * (STOPS.length - 1);
    const s = Math.min(Math.floor(heat) || 0, STOPS.length - 2);
    const pixel = 4 * ((rows - 1 - Math.floor(k / columns)) * columns + (k % columns));
    // Not a number is something solid.
    const solid = Number.isNaN(values[k]);
    for (let c = 0; c < 3; c++) image.data[pixel + c] = solid ? 40 : STOPS[s][c] + (STOPS[s + 1][c] - STOPS[s][c]) * (heat - s);
    image.data[pixel + 3] = 255;
  }
  const sheet = new OffscreenCanvas(columns, rows);
  sheet.getContext('2d').putImageData(image, 0, 0);
  g.drawImage(sheet, 0, 0, width, height);
}

/**
 * A grid of quadrilaterals whose nodes are at (x, y), `columns` nodes to a row,
 * each filled with the colour of its corners' mean value. `box` is the part of
 * the plane to show: [left, right, bottom, top].
 */
export function drawMesh(canvas, { x, y, values, columns, box, low, high }) {
  const { g, width, height, colour } = prepare(canvas);
  const [left, right, bottom, top] = box;
  const px = (c) => ((x[c] - left) / (right - left)) * width;
  const py = (c) => ((top - y[c]) / (top - bottom)) * height;
  g.lineWidth = 0.5;
  g.strokeStyle = colour('--initial');
  for (let c = 0; c + columns + 1 < x.length; c++) {
    if (c % columns === columns - 1) continue;
    const corners = [c, c + 1, c + columns + 1, c + columns];
    const mean = corners.reduce((sum, k) => sum + values[k], 0) / 4;
    const heat = Math.min(Math.max((mean - low) / (high - low), 0), 1) * (STOPS.length - 1);
    const s = Math.min(Math.floor(heat) || 0, STOPS.length - 2);
    g.fillStyle = `rgb(${[0, 1, 2].map((q) => Math.round(STOPS[s][q] + (STOPS[s + 1][q] - STOPS[s][q]) * (heat - s))).join()})`;
    g.beginPath();
    corners.forEach((k, i) => (i === 0 ? g.moveTo(px(k), py(k)) : g.lineTo(px(k), py(k))));
    g.closePath();
    g.fill();
    g.stroke();
  }
}

/**
 * A mesh of triangles over the square from -1 to 1, each filled with the mean of
 * its corners' values and outlined, so that the mesh can be seen.
 */
export function drawTriangles(canvas, { x, y, triangles }, values, low, high) {
  const { g, width, height, colour } = prepare(canvas);
  const px = (k) => ((x[k] + 1) / 2) * width;
  const py = (k) => ((1 - y[k]) / 2) * height;
  g.lineWidth = 0.25;
  g.strokeStyle = colour('--initial');
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const mean = (values[a] + values[b] + values[c]) / 3;
    const heat = Math.min(Math.max((mean - low) / (high - low), 0), 1) * (STOPS.length - 1);
    const s = Math.min(Math.floor(heat) || 0, STOPS.length - 2);
    g.fillStyle = `rgb(${[0, 1, 2].map((q) => Math.round(STOPS[s][q] + (STOPS[s + 1][q] - STOPS[s][q]) * (heat - s))).join()})`;
    g.beginPath();
    g.moveTo(px(a), py(a));
    g.lineTo(px(b), py(b));
    g.lineTo(px(c), py(c));
    g.closePath();
    g.fill();
    g.stroke();
  }
}

/**
 * Paths in a plane around a black disc. `box` is [left, right, bottom, top] and
 * should be square on a square canvas; `rings` are radii of dashed circles.
 */
export function drawPaths(canvas, { box, paths, discs, rings, dot }) {
  const { g, width, height, colour } = prepare(canvas);
  const [left, right, bottom, top] = box;
  const px = (x) => ((x - left) / (right - left)) * width;
  const py = (y) => ((top - y) / (top - bottom)) * height;
  const circle = (r) => {
    g.beginPath();
    g.ellipse(px(0), py(0), px(r) - px(0), py(0) - py(r), 0, 0, 2 * Math.PI);
  };
  g.fillStyle = '#000';
  g.strokeStyle = colour('--initial');
  g.lineWidth = 1;
  for (const { r } of discs) {
    circle(r);
    g.fill();
    g.stroke();
  }
  g.setLineDash([2, 4]);
  for (const r of rings) {
    circle(r);
    g.stroke();
  }
  for (const path of paths) {
    g.strokeStyle = colour(path.colour);
    g.lineWidth = path.width;
    g.setLineDash(path.dash ?? []);
    g.beginPath();
    path.points.forEach(([x, y], i) => (i === 0 ? g.moveTo(px(x), py(y)) : g.lineTo(px(x), py(y))));
    g.stroke();
  }
  g.setLineDash([]);
  if (dot) {
    g.fillStyle = colour('--numerical');
    g.beginPath();
    g.arc(px(dot[0]), py(dot[1]), 5, 0, 2 * Math.PI);
    g.fill();
  }
}
