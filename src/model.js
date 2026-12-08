// Pure model logic: no DOM, shared by the browser and the Node tests.
//
// Everything is a function of decimal year t (2026.5 = mid-2026).
//   flow  = capacity coming online, in FLOP/s added per year
//   stock = capacity that exists and is switched on, in FLOP/s
// A calendar-year total in data.js is treated as the rate at mid-year.

export const SECONDS_PER_YEAR = 365.25 * 24 * 3600;

/** Piecewise interpolation through [x, y] anchors, clamped at both ends. */
export function interp(anchors, x, { log = false } = {}) {
  const n = anchors.length;
  if (x <= anchors[0][0]) return anchors[0][1];
  if (x >= anchors[n - 1][0]) return anchors[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (anchors[mid][0] <= x) lo = mid; else hi = mid;
  }
  const [x0, y0] = anchors[lo], [x1, y1] = anchors[hi];
  const t = (x - x0) / (x1 - x0);
  return log ? Math.exp(Math.log(y0) + t * (Math.log(y1) - Math.log(y0))) : y0 + t * (y1 - y0);
}

/** Decimal year for a Date. */
export function decimalYear(date) {
  const y = date.getUTCFullYear();
  const start = Date.UTC(y, 0, 1), end = Date.UTC(y + 1, 0, 1);
  return y + (date.getTime() - start) / (end - start);
}

/**
 * createModel(data) -> the functions the page draws from.
 *
 * data = {
 *   births:      [[year, births that year]],
 *   population:  [[year, people alive]],
 *   ai:          [[year, FLOP/s of AI accelerators added that year]]
 *   consumer:    { added: [[year, FLOP/s of phones, PCs and consoles added]], growth }
 *                growth is the yearly multiple after the last anchor
 *   scenarios:   { id: { start, long, fade } }   yearly multiple of AI output after the last anchor:
 *                                                long + (start - long) * fade^k in year k
 *   lifeYears:   years a chip stays in service
 *   brainWatts, power: { added: [[year, GW of AI chips added]], efficiencyGain }
 * }
 *
 * "Silicon" is AI accelerators plus consumer devices. The watts lens is AI chips only.
 */
export function createModel(data) {
  const mid = (rows) => rows.map(([y, v]) => [y + 0.5, v]);
  const births = mid(data.births);
  const population = mid(data.population);
  const lastYear = data.ai.at(-1)[0];
  const horizon = data.horizon ?? 2060;

  function extend(history, scenario, untilYear) {
    const rows = history.map((r) => r.slice());
    let [year, value] = rows.at(-1);
    for (let k = 0; year < untilYear; k++) {
      const multiple = scenario.long + (scenario.start - scenario.long) * scenario.fade ** k;
      year += 1; value *= multiple;
      rows.push([year, value]);
    }
    return mid(rows);
  }

  const aiSeries = {};
  for (const [id, s] of Object.entries(data.scenarios)) aiSeries[id] = extend(data.ai, s, horizon);
  const consumerSeries = data.consumer
    ? extend(data.consumer.added, { start: data.consumer.growth, long: data.consumer.growth, fade: 1 }, horizon)
    : null;
  const powerHistory = data.power ? mid(data.power.added) : null;

  /** First moment with measured AI chip sales; crossings are searched from here. */
  const start = aiSeries[Object.keys(aiSeries)[0]][0][0];
  const earliest = Math.min(start, consumerSeries ? consumerSeries[0][0] : start);

  const birthsPerYear = (t) => interp(births, t);
  const people = (t) => interp(population, t);

  /** FLOP/s of AI accelerators switched on per year, at time t. */
  function aiFlow(t, scenario) {
    const series = aiSeries[scenario];
    return t < series[0][0] ? 0 : interp(series, t, { log: true });
  }

  /** FLOP/s of phones, PCs and consoles switched on per year, at time t. */
  function consumerFlow(t) {
    return !consumerSeries || t < consumerSeries[0][0] ? 0 : interp(consumerSeries, t, { log: true });
  }

  /** FLOP/s of all counted silicon switched on per year, at time t. */
  const siliconFlow = (t, scenario) => aiFlow(t, scenario) + consumerFlow(t);

  /** FLOP/s of silicon in service at time t: everything added in the last lifeYears. */
  function siliconStock(t, scenario, life = data.lifeYears) {
    const from = Math.max(t - life, earliest);
    if (t <= from) return 0;
    const steps = Math.max(8, Math.ceil((t - from) * 8));
    const h = (t - from) / steps;
    // Simpson's rule on the flow, which is smooth in log space.
    let sum = siliconFlow(from, scenario) + siliconFlow(t, scenario);
    for (let i = 1; i < steps; i++) sum += siliconFlow(from + i * h, scenario) * (i % 2 ? 4 : 2);
    return (sum * h) / 3;
  }

  const brainFlow = (t, flops) => birthsPerYear(t) * flops;
  const brainStock = (t, flops) => people(t) * flops;

  /** First t in [from, to] where a(t) >= b(t); null if it never happens; `from` if already true. */
  function crossing(a, b, from, to) {
    const f = (t) => Math.log(a(t)) - Math.log(b(t));
    if (f(from) >= 0) return from;
    const step = 0.25;
    for (let t = from; t < to; t += step) {
      if (f(t + step) >= 0) {
        let lo = t, hi = t + step;
        for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (f(m) >= 0) hi = m; else lo = m; }
        return hi;
      }
    }
    return null;
  }

  /**
   * When new silicon per year first matched new brains per year. A result equal
   * to `start` means it had already happened when the measured series begins.
   */
  const flowCrossing = (flops, scenario) =>
    crossing((t) => siliconFlow(t, scenario), (t) => brainFlow(t, flops), start, horizon);

  /** When silicon in service first matches every living brain. */
  const stockCrossing = (flops, scenario) =>
    crossing((t) => siliconStock(t, scenario), (t) => brainStock(t, flops), start, horizon);

  /** The numbers the hero shows for one moment. */
  function snapshot(t, flops, scenario) {
    const silicon = siliconFlow(t, scenario), brains = brainFlow(t, flops);
    return {
      t,
      birthsPerSecond: birthsPerYear(t) / SECONDS_PER_YEAR,
      siliconBrainsPerSecond: silicon / flops / SECONDS_PER_YEAR,
      siliconFlow: silicon,
      aiFlow: aiFlow(t, scenario),
      consumerFlow: consumerFlow(t),
      brainFlow: brains,
      ratio: silicon / brains,
      siliconBrainsPerYear: silicon / flops,
      birthsPerYear: birthsPerYear(t),
      siliconStock: siliconStock(t, scenario),
      brainStock: brainStock(t, flops),
      flowCrossing: flowCrossing(flops, scenario),
      stockCrossing: stockCrossing(flops, scenario),
    };
  }

  // The watts lens needs no estimate of what a brain computes.
  const brainPowerFlow = (t) => (birthsPerYear(t) * data.brainWatts) / 1e9;          // GW added per year
  // Measured AI chip power to the last anchor; after it, power follows AI
  // compute, discounted by the yearly gain in FLOP/s per watt.
  function siliconPowerFlow(t, scenario) {
    if (!powerHistory || t < powerHistory[0][0]) return 0;
    const [lastT, lastGW] = powerHistory.at(-1);
    if (t <= lastT) return interp(powerHistory, t, { log: true });
    const growth = aiFlow(t, scenario) / aiFlow(lastT, scenario);
    return (lastGW * growth) / data.power.efficiencyGain ** (t - lastT);
  }

  return {
    lastYear, horizon, start, birthsPerYear, people, aiFlow, consumerFlow, siliconFlow, siliconStock,
    brainFlow, brainStock, flowCrossing, stockCrossing, snapshot, brainPowerFlow, siliconPowerFlow, crossing,
  };
}

/** 2027.3 -> "early 2027"; used wherever a crossing date is shown. */
export function describeYear(t) {
  if (t == null) return 'not before 2060';
  const year = Math.floor(t), part = t - year;
  const when = part < 1 / 3 ? 'early' : part < 2 / 3 ? 'mid' : 'late';
  return `${when} ${year}`;
}
