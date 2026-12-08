// A small SVG line chart: one shared y-axis (log or linear), lines that turn
// dashed where they become projections, an optional uncertainty band, a "now"
// rule, annotated points, and a crosshair tooltip that lists every series.
// Colours come from CSS custom properties, so a theme change needs no redraw.

const NS = 'http://www.w3.org/2000/svg';
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

export const sup = (n) => String(n).split('').map((c) => SUP[c] ?? c).join('');

/** 1.3e23 -> "1.3 × 10²³" */
export function sci(v, digits = 1) {
  if (!isFinite(v) || v <= 0) return '0';
  let e = Math.floor(Math.log10(v));
  let m = v / 10 ** e;
  if (Number(m.toFixed(digits)) >= 10) { m /= 10; e += 1; }
  const ms = m.toFixed(digits).replace(/\.0+$/, '');
  return ms === '1' ? `10${sup(e)}` : `${ms} × 10${sup(e)}`;
}

function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

function html(tag, cls, text, parent) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
}

/** Value of a series at x, interpolated between its points (log-aware). */
function valueAt(points, x, log) {
  if (x < points[0].x || x > points[points.length - 1].x) return null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (x <= b.x) {
      const t = (x - a.x) / (b.x - a.x || 1);
      return log ? 10 ** (Math.log10(a.y) + t * (Math.log10(b.y) - Math.log10(a.y))) : a.y + t * (b.y - a.y);
    }
  }
  return points[points.length - 1].y;
}

function niceLinearTicks(min, max, count = 5) {
  const span = max - min;
  const step0 = 10 ** Math.floor(Math.log10(span / count));
  const step = [1, 2, 5, 10].map((m) => m * step0).find((s) => span / s <= count) ?? step0 * 10;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

/**
 * mountChart(container, spec) -> { update(spec) }
 *
 * spec = {
 *   x: [min, max], now, log, yDomain?: [min, max],
 *   yFormat(v), yTick?(v), xFormat?(x), unit,
 *   series: [{ id, name, color: 'var(--c-x)', points: [{x, y}], solidUntil? }],
 *   band?:  { name, color, lo: [{x, y}], hi: [{x, y}] },
 *   marks?: [{ x, y, label, sub? }],
 *   tableCaption
 * }
 */
export function mountChart(container, initial) {
  container.classList.add('chart');
  container.textContent = '';
  const legend = html('div', 'chart-legend', null, container);
  const plot = html('div', 'chart-plot', null, container);
  const svg = el('svg', { role: 'img', tabindex: '0' }, plot);
  const tip = html('div', 'chart-tip', null, plot);
  tip.hidden = true;
  const details = html('details', 'chart-table', null, container);
  html('summary', null, 'View as table', details);
  const tableWrap = html('div', 'chart-table-scroll', null, details);

  let spec = initial;
  let geom = null;
  let focusX = null;

  function draw() {
    const W = Math.max(300, plot.clientWidth);
    const narrow = W < 560;
    const H = narrow ? 320 : Math.min(460, Math.round(W * 0.5));
    const m = { top: 18, right: narrow ? 14 : 26, bottom: 34, left: narrow ? 46 : 58 };
    const iw = W - m.left - m.right, ih = H - m.top - m.bottom;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.textContent = '';
    svg.setAttribute('aria-label', spec.tableCaption ?? 'Chart');

    const [x0, x1] = spec.x;
    const all = spec.series.flatMap((s) => s.points).concat(spec.band ? [...spec.band.lo, ...spec.band.hi] : [])
      .filter((p) => p.x >= x0 && p.x <= x1 && p.y > 0);
    let [y0, y1] = spec.yDomain ?? [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))];
    const log = !!spec.log;
    let ticks;
    if (log) {
      const lo = Math.floor(Math.log10(y0)), hi = Math.ceil(Math.log10(y1));
      y0 = 10 ** lo; y1 = 10 ** hi;
      const every = Math.max(1, Math.ceil((hi - lo) / (narrow ? 5 : 7)));
      ticks = [];
      for (let e = hi; e >= lo; e -= every) ticks.push(10 ** e);
    } else {
      y0 = Math.min(0, y0);
      ticks = niceLinearTicks(y0, y1 * 1.08, 5);
      y1 = Math.max(y1 * 1.08, ticks[ticks.length - 1]);
    }
    const sx = (x) => m.left + ((x - x0) / (x1 - x0)) * iw;
    const sy = log
      ? (y) => m.top + (1 - (Math.log10(Math.max(y, y0)) - Math.log10(y0)) / (Math.log10(y1) - Math.log10(y0))) * ih
      : (y) => m.top + (1 - (y - y0) / (y1 - y0)) * ih;
    geom = { W, H, m, iw, ih, sx, sy, x0, x1, log };

    // Grid and axes: solid hairlines.
    const grid = el('g', { class: 'c-grid' }, svg);
    for (const t of ticks) {
      const y = sy(t);
      el('line', { x1: m.left, x2: W - m.right, y1: y, y2: y }, grid);
      const label = el('text', { x: m.left - 8, y: y + 4, 'text-anchor': 'end', class: 'c-tick' }, svg);
      label.textContent = (spec.yTick ?? spec.yFormat)(t);
    }
    const xStep = [1, 2, 5, 10].find((st) => (x1 - x0) / st <= (narrow ? 5 : 9)) ?? 10;
    for (let x = Math.ceil(x0 / xStep) * xStep; x <= x1; x += xStep) {
      const t = el('text', { x: sx(x), y: H - m.bottom + 20, 'text-anchor': 'middle', class: 'c-tick' }, svg);
      t.textContent = spec.xFormat ? spec.xFormat(x) : x;
      el('line', { x1: sx(x), x2: sx(x), y1: H - m.bottom, y2: H - m.bottom + 5, class: 'c-axis' }, svg);
    }
    el('line', { x1: m.left, x2: W - m.right, y1: H - m.bottom, y2: H - m.bottom, class: 'c-axis' }, svg);

    // Projection zone: a quiet wash to the right of "now".
    if (spec.now != null && spec.now > x0 && spec.now < x1) {
      el('rect', { x: sx(spec.now), y: m.top, width: W - m.right - sx(spec.now), height: ih, class: 'c-future' }, svg);
      el('line', { x1: sx(spec.now), x2: sx(spec.now), y1: m.top, y2: H - m.bottom, class: 'c-now' }, svg);
      const nt = el('text', { x: sx(spec.now) + 6, y: m.top + 11, class: 'c-note' }, svg);
      nt.textContent = 'projected →';
    }

    const clipId = `clip-${Math.random().toString(36).slice(2, 8)}`;
    const cp = el('clipPath', { id: clipId }, el('defs', {}, svg));
    el('rect', { x: m.left, y: m.top, width: iw, height: ih }, cp);
    const inRange = (p) => p.x >= x0 - 1e-9 && p.x <= x1 + 1e-9 && p.y > 0;
    const path = (pts) => pts.filter(inRange).map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');

    if (spec.band) {
      const lo = spec.band.lo.filter(inRange), hi = spec.band.hi.filter(inRange);
      const d = path(hi) + lo.slice().reverse().map((p) => `L${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('') + 'Z';
      el('path', { d, class: 'c-band', style: `fill:${spec.band.color}`, 'clip-path': `url(#${clipId})` }, svg);
    }

    for (const s of spec.series) {
      const g = el('g', { 'clip-path': `url(#${clipId})` }, svg);
      const cut = s.solidUntil ?? Infinity;
      const solid = s.points.filter((p) => p.x <= cut + 1e-9);
      const dashed = s.points.filter((p) => p.x >= cut - 1e-9);
      if (solid.length > 1) el('path', { d: path(solid), class: 'c-line', style: `stroke:${s.color}` }, g);
      if (dashed.length > 1) el('path', { d: path(dashed), class: 'c-line c-proj', style: `stroke:${s.color}` }, g);
    }

    // Direct labels at the right-hand end; nudged apart if they would collide.
    const ends = spec.series.map((s) => {
      const p = s.points.filter(inRange).at(-1);
      return p && { s, y: sy(p.y) };
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
    const endBoxes = [];
    for (const e of ends) {
      const yy = Math.min(Math.max(e.y, m.top + 10), H - m.bottom - 6);
      const t = el('text', { x: W - m.right - 6, y: yy - 7, 'text-anchor': 'end', class: 'c-label' }, svg);
      t.textContent = e.s.short ?? e.s.name;
      const tw = t.textContent.length * 7.2;
      endBoxes.push({ x0: W - m.right - 6 - tw, x1: W - m.right, y0: yy - 20, y1: yy });
    }

    for (const mk of spec.marks ?? []) {
      if (mk.x < x0 || mk.x > x1 || !(mk.y > 0)) continue;
      const cx = sx(mk.x), cy = sy(mk.y);
      el('circle', { cx, cy, r: 6, class: 'c-mark' }, svg);
      const tw = mk.label.length * 7.6;
      // Prefer above-right; go left if it would run off the plot, below if it would sit on an end label.
      const left = cx + 12 + tw > W - m.right;
      const tx = cx + (left ? -12 : 12);
      const bx0 = left ? tx - tw : tx, bx1 = left ? tx : tx + tw;
      const hits = (ty) => endBoxes.some((b) => bx0 < b.x1 && bx1 > b.x0 && ty - 13 < b.y1 && ty + 3 > b.y0);
      let ty = cy - 16;
      if (ty < m.top + 14 || hits(ty)) ty = cy + 28;
      const t = el('text', { x: tx, y: ty, 'text-anchor': left ? 'end' : 'start', class: 'c-mark-label' }, svg);
      t.textContent = mk.label;
    }

    // Crosshair layer (drawn last, hidden until used).
    const hover = el('g', { class: 'c-hover', visibility: 'hidden' }, svg);
    el('line', { y1: m.top, y2: H - m.bottom, class: 'c-cross' }, hover);
    for (const s of spec.series) el('circle', { r: 4.5, class: 'c-dot', style: `fill:${s.color}`, 'data-id': s.id }, hover);
    geom.hover = hover;

    drawLegend();
    drawTable();
    if (focusX != null) show(focusX);
  }

  function drawLegend() {
    legend.textContent = '';
    for (const s of spec.series) {
      const item = html('span', 'chart-key', null, legend);
      const sw = html('i', 'key-line', null, item);
      sw.style.background = s.color;
      html('span', null, s.name, item);
    }
    if (spec.band) {
      const item = html('span', 'chart-key', null, legend);
      const sw = html('i', 'key-band', null, item);
      sw.style.background = spec.band.color;
      html('span', null, spec.band.name, item);
    }
    if (spec.series.some((s) => s.solidUntil != null)) {
      const item = html('span', 'chart-key', null, legend);
      html('i', 'key-dash', null, item);
      html('span', null, 'Projection', item);
    }
  }

  function drawTable() {
    tableWrap.textContent = '';
    const table = html('table', null, null, tableWrap);
    html('caption', null, spec.tableCaption ?? '', table);
    const hr = html('tr', null, null, html('thead', null, null, table));
    html('th', null, 'Year', hr);
    for (const s of spec.series) html('th', null, `${s.name}${spec.unit ? ` (${spec.unit})` : ''}`, hr);
    const tb = html('tbody', null, null, table);
    const step = spec.tableStep ?? 5;
    const years = [];
    for (let x = Math.ceil(spec.x[0] / step) * step; x <= spec.x[1]; x += step) years.push(x);
    if (spec.now != null) { const ny = Math.floor(spec.now); if (!years.includes(ny)) years.push(ny); years.sort((a, b) => a - b); }
    for (const x of years) {
      const tr = html('tr', null, null, tb);
      html('td', null, String(x), tr);
      for (const s of spec.series) {
        const v = valueAt(s.points, x, spec.log);
        html('td', null, v == null ? '–' : spec.yFormat(v), tr);
      }
    }
  }

  function show(x) {
    if (!geom) return;
    const { sx, sy, hover, W, m } = geom;
    x = Math.min(Math.max(x, spec.x[0]), spec.x[1]);
    x = Math.round(x * 4) / 4;
    focusX = x;
    hover.setAttribute('visibility', 'visible');
    const px = sx(x);
    const line = hover.querySelector('line');
    line.setAttribute('x1', px); line.setAttribute('x2', px);
    tip.textContent = '';
    const head = html('div', 'tip-head', null, tip);
    const whole = Math.floor(x), q = Math.round((x - whole) * 4);
    head.textContent = `${whole}${q ? ` Q${q + 1}` : ''}${spec.now != null && x > spec.now ? ' · projected' : ''}`;
    for (const s of spec.series) {
      const v = valueAt(s.points, x, spec.log);
      const dot = hover.querySelector(`[data-id="${s.id}"]`);
      if (v == null || !(v > 0)) { dot.setAttribute('visibility', 'hidden'); continue; }
      dot.setAttribute('visibility', 'inherit');
      dot.setAttribute('cx', px); dot.setAttribute('cy', sy(v));
      const row = html('div', 'tip-row', null, tip);
      const k = html('i', 'key-line', null, row); k.style.background = s.color;
      html('b', null, spec.yFormat(v), row);
      html('span', null, s.short ?? s.name, row);
    }
    if (spec.tipExtra) {
      const extra = spec.tipExtra(x);
      if (extra) html('div', 'tip-extra', extra, tip);
    }
    tip.hidden = false;
    const tw = tip.offsetWidth;
    const leftSide = px + 14 + tw > W - 4;
    tip.style.left = `${leftSide ? Math.max(4, px - 14 - tw) : px + 14}px`;
    tip.style.top = `${m.top + 4}px`;
  }

  function hide() {
    focusX = null;
    tip.hidden = true;
    geom?.hover?.setAttribute('visibility', 'hidden');
  }

  function fromPointer(ev) {
    const r = svg.getBoundingClientRect();
    const { m, iw, x0, x1 } = geom;
    return x0 + ((ev.clientX - r.left - m.left) / iw) * (x1 - x0);
  }

  svg.addEventListener('pointermove', (ev) => show(fromPointer(ev)));
  svg.addEventListener('pointerdown', (ev) => show(fromPointer(ev)));
  svg.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') hide(); });
  svg.addEventListener('focus', () => { if (focusX == null) show(spec.now ?? spec.x[1]); });
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (ev) => {
    const d = { ArrowLeft: -1, ArrowRight: 1, PageUp: -5, PageDown: 5 }[ev.key];
    if (ev.key === 'Escape') { hide(); return; }
    if (!d) return;
    ev.preventDefault();
    show((focusX ?? spec.now ?? spec.x[0]) + d);
  });

  new ResizeObserver(() => draw()).observe(plot);
  draw();
  return { update(next) { spec = next; draw(); } };
}
