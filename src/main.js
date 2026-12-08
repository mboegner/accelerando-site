// Page wiring: reads data.js, runs model.js, and writes every figure, chart
// and sentence that contains a number. Nothing numeric is typed into index.html.

import * as D from './data.js';
import { createModel, decimalYear, describeYear } from './model.js';
import { mountChart, sci, sup } from './chart.js';
import { mountField } from './field.js';
import { mountThemes } from './themes.js';

const model = createModel(D.MODEL_DATA);
const $ = (id) => document.getElementById(id);

// "Now" follows the reader's clock but never runs far past the data.
const NOW = Math.min(decimalYear(new Date()), model.lastYear + 2.5);

const params = new URLSearchParams(location.search);
const state = {
  brain: D.BRAINS.some((b) => b.id === params.get('brain')) ? params.get('brain') : D.DEFAULT_BRAIN,
  scenario: D.SCENARIOS[params.get('growth')] ? params.get('growth') : D.DEFAULT_SCENARIO,
};

// ---------- formatting ----------

const pow = (flops) => `10${sup(Math.round(Math.log10(flops)))}`;

function people(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)} billion`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, '')} million`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} thousand`;
  return String(Math.round(n));
}

function times(r) {
  if (r >= 100) return `${Math.round(r / 10) * 10}×`;
  if (r >= 10) return `${Math.round(r)}×`;
  return `${r.toFixed(1)}×`;
}

const percent = (r) => (r < 0.01 ? `${(r * 100).toFixed(1)}%` : `${Math.round(r * 100)}%`);

function perSecond(r) {
  if (r >= 100) return String(Math.round(r));
  if (r >= 10) return r.toFixed(0);
  if (r >= 0.1) return r.toFixed(1);
  return r.toFixed(2);
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** True when a crossing had already happened where the measured series begins. */
const beforeData = (t) => t != null && t <= model.start + 1e-6;

/** "in mid 2025", "before mid 2022" or "after 2060". */
function whenIn(t) {
  if (t == null) return `after ${model.horizon}`;
  return beforeData(t) ? `before ${describeYear(model.start)}` : `in ${describeYear(t)}`;
}
const when = (t) => whenIn(t).replace(/^in /, '');

/** "passed in mid 2025" or "crosses in early 2029", by whether t is behind us. */
function crossed(t, pastVerb = 'passed', futureVerb = 'crosses') {
  if (t == null) return `does not cross before ${model.horizon}`;
  return `${t <= NOW ? pastVerb : futureVerb} ${whenIn(t)}`;
}

function node(tag, cls, text, parent) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  if (parent) parent.appendChild(n);
  return n;
}

function sample(fn, from, to, step = 0.25) {
  const pts = [];
  for (let t = from; t <= to + 1e-9; t += step) { const y = fn(t); if (y > 0) pts.push({ x: t, y }); }
  return pts;
}

// ---------- hero ----------

let secondsRates = { human: 0, silicon: 0 };

const field = mountField($('field'), {
  onTick(elapsed) {
    const h = secondsRates.human * elapsed, s = secondsRates.silicon * elapsed;
    $('count-human').textContent = Math.floor(h).toLocaleString('en-US');
    $('count-silicon').textContent = secondsRates.silicon < 0.5 ? s.toFixed(1) : Math.floor(s).toLocaleString('en-US');
  },
});

function renderHero(snap, brain) {
  const r = snap.ratio;
  const h1 = $('headline');
  h1.textContent = '';
  const em = document.createElement('em');
  if (r >= 1.15) { em.textContent = times(r); h1.append(em, ' more computing power is now manufactured than born'); }
  else if (r > 0.87) { h1.append('As much computing power is now ', em, ' as born'); em.textContent = 'manufactured'; }
  else { em.textContent = times(1 / r); h1.append(em, ' more computing power is still born than manufactured'); }

  // The dek states the assumption and, always, the estimate that disagrees.
  const other = D.BRAINS.find((b) => b.id === (brain.flops <= 1e14 ? 'e15' : 'e14'));
  const otherSnap = model.snapshot(NOW, other.flops, state.scenario);
  const wattsRatio = model.siliconPowerFlow(NOW, state.scenario) / model.brainPowerFlow(NOW);
  const dek = $('dek');
  dek.textContent = '';
  dek.append(
    `Every second about ${perSecond(snap.birthsPerSecond)} babies are born. In that second, new chips worth `,
    node('b', null, `${perSecond(snap.siliconBrainsPerSecond)} brains`),
    ` are switched on, if a brain runs at ${pow(brain.flops)} operations a second (${brain.name === 'Low end' || brain.name === 'High end' ? `the ${brain.name.toLowerCase()} of serious estimates` : `${brain.name}’s estimate`}). `,
    otherSnap.ratio >= 1
      ? `At ${other.name}’s ${pow(other.flops)}, chips ${crossed(otherSnap.flowCrossing, 'passed births', 'pass births')}. `
      : `At ${other.name}’s ${pow(other.flops)}, chips are at ${percent(otherSnap.ratio)} of births and ${crossed(otherSnap.flowCrossing, 'crossed', 'cross')}. `,
    `Counted in watts, chips lead ${times(wattsRatio)}.`,
  );

  secondsRates = { human: snap.birthsPerSecond, silicon: snap.siliconBrainsPerSecond };
  const unit = field.setRates(secondsRates);
  $('field-note').textContent =
    `Each dot is ${unit === 1 ? 'one brain’s' : `${unit} brains’`} worth of computing arriving (${pow(brain.flops)} FLOP/s each): births on the left, new chips on the right. ` +
    `A dot fades after 14 seconds, so the busier side is the faster one.`;

  const kpis = $('kpis');
  kpis.textContent = '';
  const tile = (label, value, sub) => {
    const t = node('div', 'kpi', null, kpis);
    node('div', 'label', label, t);
    node('div', 'kpi-value', value, t);
    node('div', 'kpi-sub', sub, t);
  };
  tile('Born', people(snap.birthsPerYear), `brains a year, ${perSecond(snap.birthsPerSecond)} a second`);
  tile('Switched on', people(snap.siliconBrainsPerYear),
    `brains’ worth of chips a year at ${pow(brain.flops)} FLOP/s each. ${percent(snap.aiFlow / snap.siliconFlow)} is AI accelerators; the rest is phones, PCs and consoles`);
  tile('In watts', times(wattsRatio),
    `new chips draw ${model.siliconPowerFlow(NOW, state.scenario).toFixed(0)} GW a year, newborn brains ${model.brainPowerFlow(NOW).toFixed(1)} GW. No brain estimate needed.`);
  tile(`Second opinion: ${pow(other.flops)}`,
    otherSnap.ratio >= 1 ? times(otherSnap.ratio) : percent(otherSnap.ratio),
    otherSnap.ratio >= 1
      ? `chips over births at ${other.name}’s estimate; ${crossed(otherSnap.flowCrossing)}`
      : `of births at ${other.name}’s estimate; ${crossed(otherSnap.flowCrossing)}`);
}

// ---------- controls ----------

function segmented(container, options, current, onPick) {
  // Rebuilt on every render; keep keyboard focus on the same button.
  const focused = [...container.children].indexOf(document.activeElement);
  container.textContent = '';
  for (const o of options) {
    const b = node('button', null, o.label, container);
    b.type = 'button';
    b.title = o.title ?? '';
    b.setAttribute('aria-pressed', String(o.id === current));
    b.addEventListener('click', () => onPick(o.id));
  }
  if (focused >= 0) container.children[focused]?.focus();
}

/** "2.1× in 2027, 1.8× in 2028 and 1.6× in 2030" for a scenario. */
function multiples(s) {
  const first = model.lastYear + 1;
  const m = (k) => (s.long + (s.start - s.long) * s.fade ** k).toFixed(1);
  return `${m(0)}× in ${first}, ${m(1)}× in ${first + 1} and ${m(3)}× in ${first + 3}`;
}

/** The measured year-on-year multiples of AI chip output, most recent last. */
function measuredMultiples() {
  const rows = D.H100E_SOLD_MILLIONS.slice(-4);
  return rows.slice(1).map(([y, v], i) => `${(v / rows[i][1]).toFixed(1)}× in ${y}`).join(', ');
}

function renderControls(brain) {
  segmented($('brain-seg'), D.BRAINS.map((b) => ({ id: b.id, label: pow(b.flops), title: `${b.name}: ${b.source}` })), state.brain, (id) => set({ brain: id }));
  segmented($('growth-seg'), Object.entries(D.SCENARIOS).map(([id, s]) => ({ id, label: s.label, title: `${multiples(s)}. ${cap(s.basis)}.` })), state.scenario, (id) => set({ scenario: id }));
  const sc = D.SCENARIOS[state.scenario];
  $('control-hint').textContent = `One brain at ${pow(brain.flops)} FLOP/s: ${brain.source}. Build-out “${sc.label}”: AI chip output grows ${multiples(sc)}, after ${measuredMultiples()}. Output rises every year in every setting; only the multiple eases. Anchors: ${sc.basis}.`;
}

// ---------- charts ----------

const C_HUMAN = 'var(--c-human)', C_SILICON = 'var(--c-silicon)';
let charts = null;

function chartSpecs(snap, brain) {
  const sc = state.scenario;
  const [lo, hi] = D.BRAIN_RANGE;
  const cut = D.SILICON_MEASURED_THROUGH;

  const flowFrom = 2022.5, flowTo = 2036;
  const flow = {
    x: [flowFrom, flowTo], now: NOW, log: true, unit: 'FLOP/s added per year',
    yFormat: (v) => sci(v), yTick: (v) => `10${sup(Math.round(Math.log10(v)))}`,
    tableCaption: `Computing power added per year, in FLOP/s, with one brain at ${pow(brain.flops)} FLOP/s`,
    series: [
      { id: 'silicon', name: 'New chips: AI accelerators, phones, PCs, consoles', short: 'New chips', color: C_SILICON, solidUntil: cut, points: sample((t) => model.siliconFlow(t, sc), flowFrom, flowTo) },
      { id: 'human', name: `Newborn brains at ${pow(brain.flops)}`, short: 'Newborn brains', color: C_HUMAN, solidUntil: cut, points: sample((t) => model.brainFlow(t, brain.flops), flowFrom, flowTo) },
    ],
    band: {
      name: `Newborn brains, ${pow(lo)} to ${pow(hi)}`, color: C_HUMAN,
      lo: sample((t) => model.brainFlow(t, lo), flowFrom, flowTo), hi: sample((t) => model.brainFlow(t, hi), flowFrom, flowTo),
    },
    marks: snap.flowCrossing && snap.flowCrossing > flowFrom
      ? [{ x: snap.flowCrossing, y: model.brainFlow(snap.flowCrossing, brain.flops), label: `Chips pass births, ${describeYear(snap.flowCrossing)}` }] : [],
    tipExtra: (t) => {
      const r = model.siliconFlow(t, sc) / model.brainFlow(t, brain.flops);
      const ai = percent(model.aiFlow(t, sc) / model.siliconFlow(t, sc));
      return `${r >= 1 ? `Chips add ${times(r)} what births add` : `Chips add ${percent(r)} of what births add`}. AI accelerators are ${ai} of new chips.`;
    },
  };

  const stockFrom = 2023, stockTo = 2046;
  const stock = {
    x: [stockFrom, stockTo], now: NOW, log: true, unit: 'FLOP/s',
    yFormat: (v) => sci(v), yTick: flow.yTick,
    tableCaption: `Computing power in existence, in FLOP/s, with one brain at ${pow(brain.flops)} FLOP/s`,
    series: [
      { id: 'silicon', name: 'Chips in service', color: C_SILICON, solidUntil: cut, points: sample((t) => model.siliconStock(t, sc), stockFrom, stockTo) },
      { id: 'human', name: `Everyone alive at ${pow(brain.flops)}`, short: 'Everyone alive', color: C_HUMAN, solidUntil: cut, points: sample((t) => model.brainStock(t, brain.flops), stockFrom, stockTo) },
    ],
    band: {
      name: `Everyone alive, ${pow(lo)} to ${pow(hi)}`, color: C_HUMAN,
      lo: sample((t) => model.brainStock(t, lo), stockFrom, stockTo), hi: sample((t) => model.brainStock(t, hi), stockFrom, stockTo),
    },
    marks: snap.stockCrossing && snap.stockCrossing > stockFrom
      ? [{ x: snap.stockCrossing, y: model.brainStock(snap.stockCrossing, brain.flops), label: `Chips match all of us, ${describeYear(snap.stockCrossing)}` }] : [],
    tipExtra: (t) => {
      const r = model.siliconStock(t, sc) / model.brainStock(t, brain.flops);
      return r >= 1 ? `Chips: ${times(r)} all living brains` : `Chips: ${percent(r)} of all living brains`;
    },
  };

  const wFrom = 2022.5, wTo = 2032;
  const wattsCross = model.crossing((t) => model.siliconPowerFlow(t, sc), (t) => model.brainPowerFlow(t), wFrom, wTo);
  const watts = {
    x: [wFrom, wTo], now: NOW, log: false, unit: 'GW added per year',
    yFormat: (v) => `${v.toFixed(1)} GW`, yTick: (v) => String(v),
    tableCaption: 'Power draw added per year, in gigawatts',
    series: [
      { id: 'silicon', name: 'New AI chips (rated power)', short: 'New AI chips', color: C_SILICON, solidUntil: cut, points: sample((t) => model.siliconPowerFlow(t, sc), wFrom, wTo) },
      { id: 'human', name: 'Newborn brains at 20 W', short: 'Newborn brains', color: C_HUMAN, solidUntil: cut, points: sample((t) => model.brainPowerFlow(t), wFrom, wTo) },
    ],
    marks: wattsCross && wattsCross > wFrom ? [{ x: wattsCross, y: model.brainPowerFlow(wattsCross), label: `Chips pass births, ${describeYear(wattsCross)}` }] : [],
    tipExtra: (t) => `Chips draw ${times(model.siliconPowerFlow(t, sc) / model.brainPowerFlow(t))} what births draw`,
  };
  return { flow, stock, watts, wattsCross };
}

function renderCharts(snap, brain) {
  const specs = chartSpecs(snap, brain);
  if (!charts) {
    charts = { flow: mountChart($('chart-flow'), specs.flow), stock: mountChart($('chart-stock'), specs.stock), watts: mountChart($('chart-watts'), specs.watts) };
  } else {
    charts.flow.update(specs.flow); charts.stock.update(specs.stock); charts.watts.update(specs.watts);
  }
  const sc = state.scenario;
  const [lo, hi] = D.BRAIN_RANGE;

  const aiOverConsumer = model.crossing((t) => model.aiFlow(t, sc), (t) => model.consumerFlow(t), model.start, model.horizon);
  const take = (id, parts) => { const p = $(id); p.textContent = ''; p.append(...parts); };
  take('flow-take', [
    node('b', null, snap.ratio >= 1
      ? `At ${pow(brain.flops)} FLOP/s a brain, yearly chip output ${crossed(snap.flowCrossing, 'passed yearly births', 'passes yearly births')} and now runs at ${times(snap.ratio)} it.`
      : `At ${pow(brain.flops)} FLOP/s a brain, yearly chip output is ${percent(snap.ratio)} of yearly births and ${crossed(snap.flowCrossing, 'passed them', 'passes them')}.`),
    ` AI accelerators are ${percent(snap.aiFlow / snap.siliconFlow)} of new chips by computing power, having passed phones, PCs and consoles combined ${whenIn(aiOverConsumer)}. The band is why this is an estimate: at ${pow(lo)} the lines ${crossed(model.flowCrossing(lo, sc), 'crossed', 'cross')}; at ${pow(hi)} they ${crossed(model.flowCrossing(hi, sc), 'crossed', 'cross').replace(/^does not cross/, 'do not cross')}.`,
  ]);

  const stockShare = snap.siliconStock / snap.brainStock;
  take('stock-take', [
    node('b', null, `Chips in service now equal about ${people(snap.siliconStock / brain.flops)} brains at ${pow(brain.flops)}, or ${percent(stockShare)} of the ${people(model.people(NOW))} people alive.`),
    ` On this path they match all of us ${whenIn(snap.stockCrossing)}. Chips are assumed to retire after ${D.LIFE_YEARS} years.`,
  ]);

  const wNow = model.siliconPowerFlow(NOW, sc), bNow = model.brainPowerFlow(NOW);
  take('watts-take', [
    node('b', null, `AI chips are being switched on at ${wNow.toFixed(0)} GW a year, ${times(wNow / bNow)} the ${bNow.toFixed(1)} GW of the brains being born.`),
    ` Chips passed births on this measure in ${describeYear(specs.wattsCross)}. This is the AI chips’ rated power only: the data centres around them draw roughly twice as much, and phones, PCs and consoles are not counted here.`,
  ]);
}

// ---------- the range ----------

const RANGE = [2022, 2052];

function renderVerdicts() {
  const sc = state.scenario;
  const box = $('verdicts');
  const focused = [...box.children].indexOf(document.activeElement);
  box.textContent = '';
  const pos = (t) => `${((Math.min(Math.max(t, RANGE[0]), RANGE[1]) - RANGE[0]) / (RANGE[1] - RANGE[0])) * 100}%`;
  const firsts = [];
  for (const b of D.BRAINS) {
    const f = model.flowCrossing(b.flops, sc), s = model.stockCrossing(b.flops, sc);
    firsts.push(f);
    const row = node('button', 'verdict', null, box);
    row.type = 'button';
    row.setAttribute('aria-pressed', String(b.id === state.brain));
    row.addEventListener('click', () => set({ brain: b.id }));
    const name = node('div', 'verdict-name', null, row);
    node('b', null, pow(b.flops), name);
    node('span', null, b.name, name);
    const track = node('div', 'verdict-track', null, row);
    node('i', 'verdict-now', null, track).style.left = pos(NOW);
    const fEnd = f ?? RANGE[1], sEnd = s ?? RANGE[1];
    const span = node('i', 'verdict-span', null, track);
    span.style.left = pos(fEnd);
    span.style.width = `calc(${pos(sEnd)} - ${pos(fEnd)})`;
    if (f != null && f <= RANGE[1]) node('i', 'verdict-dot flow', null, track).style.left = pos(f);
    if (s != null && s <= RANGE[1]) node('i', 'verdict-dot stock', null, track).style.left = pos(s);
    const read = node('div', 'verdict-read', null, row);
    read.append('Births: ', node('b', null, when(f)), ' · all of us: ', node('b', null, when(s)));
    row.setAttribute('aria-label', `${pow(b.flops)} FLOP/s, ${b.name}. New chips pass births ${whenIn(f)}; chips in service pass all living brains ${whenIn(s)}.`);
  }
  if (focused >= 0) box.children[focused]?.focus();
  const axis = $('verdict-axis');
  axis.textContent = '';
  node('div', null, null, axis);
  const ticks = node('div', null, null, axis);
  for (let y = 2025; y <= RANGE[1]; y += 5) node('span', null, String(y), ticks).style.left = pos(y);
  node('div', null, null, axis);

  const steps = [];
  for (let i = 1; i < firsts.length; i++) {
    if (firsts[i] != null && firsts[i - 1] != null && !beforeData(firsts[i - 1])) steps.push(firsts[i] - firsts[i - 1]);
  }
  const p = $('range-take');
  p.textContent = '';
  p.append(
    node('b', null, `At the low end of the range new chips passed new brains ${whenIn(firsts[0])}; at the high end they ${firsts.at(-1) != null && firsts.at(-1) <= NOW ? 'did' : 'do'} so ${whenIn(firsts.at(-1))}.`),
    steps.length ? ` Each tenfold increase in the brain estimate delays the date by ${Math.round(Math.min(...steps))} to ${Math.round(Math.max(...steps))} years: fewer while chip output is multiplying fast, more as the multiple eases. The vertical line is today.` : '',
  );
}

// ---------- method ----------

function renderMethod(snap) {
  const prose = $('prose');
  prose.textContent = '';
  const col = (title, paragraphs) => {
    const d = node('div', null, null, prose);
    node('h3', null, title, d);
    for (const parts of paragraphs) node('p', null, null, d).append(...parts);
  };
  const [lo, hi] = D.BRAIN_RANGE;
  const defaultBrain = D.BRAINS.find((b) => b.id === D.DEFAULT_BRAIN);
  const e15 = model.snapshot(NOW, 1e15, state.scenario);
  col('What is compared', [
    [node('b', null, 'Born: '), `the ${people(snap.birthsPerYear)} children born this year, each credited with one brain at the chosen estimate.`],
    [node('b', null, 'Switched on: '), `the AI accelerators sold this year, which Epoch AI counts in H100-equivalents, converted at ${sci(D.FLOPS_PER_H100E, 2)} FLOP/s each (16-bit), plus the phones, PCs, graphics cards, consoles and tablets sold, at their peak graphics rating.`],
    [`The device figure is this site’s own estimate, units shipped times a typical chip, and is good to about a third either way. It rates devices at 32-bit and AI chips at 16-bit, so the two are not strictly like for like.`],
  ]);
  col('Why the answer is a range', [
    [`Estimates of what a brain computes run from ${pow(lo)} to ${pow(hi)} FLOP/s in Joseph Carlsmith’s 2020 review, which judged ${pow(1e15)} more likely than not to be enough.`],
    [`This page opens at ${defaultBrain.name}’s ${pow(defaultBrain.flops)}, where chips already lead. At ${pow(1e15)} they are at ${percent(e15.ratio)} of births and ${crossed(e15.flowCrossing, 'crossed', 'cross')}. The watts chart needs no brain estimate at all.`],
  ]);
  col('What this is not', [
    ['A FLOP is not a thought, and nothing here measures intelligence. A brain takes about 25 years to finish wiring and then runs for decades on 20 watts; a chip is retired after about five years.'],
    [`Everything right of today’s line is a scenario, not a forecast. Chip output rises every year in all three; they differ in how fast the yearly multiple keeps easing. AI chip sales are measured to mid-2026 and the second half is estimated from Epoch’s trend.`],
  ]);

  const rows = [
    ['Births', `${people(snap.birthsPerYear)} a year`, 'UN World Population Prospects 2024, medium variant'],
    ['AI chips sold, 2022–2026', D.H100E_SOLD_MILLIONS.map(([y, m]) => `${y}: ${m}M`).join(' · '), 'H100-equivalents, Epoch AI. 2026 includes an estimated second half'],
    ['One H100-equivalent', `${sci(D.FLOPS_PER_H100E, 2)} FLOP/s`, '16-bit, sparsity excluded. Epoch’s own unit is 8-bit operations, twice this'],
    [`Devices sold, ${D.CONSUMER_YEARS[0]}–${D.CONSUMER_YEARS.at(-1)}`, D.CONSUMER_YEARS.map((y, i) => `${y}: ${sci(Object.values(D.CONSUMER_FLOPS).reduce((a, r) => a + r[i], 0))}`).join(' · '), `FLOP/s, 32-bit peak graphics rating. In ${D.CONSUMER_YEARS.at(-1)}: ${Object.entries(D.CONSUMER_FLOPS).map(([k, r]) => `${k.toLowerCase()} ${sci(r.at(-1))}`).join(', ')}. Site estimate, about ±35%`],
    ['Device output after 2026', `${D.CONSUMER_GROWTH}× a year`, 'Units flat or falling (IDC), chips improving. Before 2022, back-cast at 1.1× a year for the in-service total only'],
    ['One brain', `${pow(lo)} to ${pow(hi)} FLOP/s`, `Carlsmith 2020. The page opens at ${pow(defaultBrain.flops)}`],
    ['AI chip output after 2026', Object.values(D.SCENARIOS).map((s) => `${s.label}: ${multiples(s)}`).join(' · '), `Yearly multiple, easing toward ${Object.values(D.SCENARIOS).map((s) => `${s.long}×`).join(' / ')}. Anchored on forecasts from late 2026`],
    ['Chip service life', `${D.LIFE_YEARS} years`, 'Used only for chips in service. Phones last about 4 years, PCs 5 to 6'],
    ['Brain power', `${D.BRAIN_WATTS} W`, 'Raichle & Gusnard 2002'],
    ['Chip efficiency gain', `${D.EFFICIENCY_GAIN}× a year`, 'Epoch AI; turns projected AI compute into projected watts'],
  ];
  const table = $('assumptions');
  table.textContent = '';
  const head = node('tr', null, null, node('thead', null, null, table));
  for (const h of ['Assumption', 'Value', 'Basis']) node('th', null, h, head);
  const body = node('tbody', null, null, table);
  for (const r of rows) { const tr = node('tr', null, null, body); r.forEach((c) => node('td', null, c, tr)); }
  $('assumptions-note').textContent = `${rows.length} numbers drive everything above`;

  const list = $('sources');
  list.textContent = '';
  for (const s of D.SOURCES) {
    const li = node('li', null, null, list);
    const a = node('a', null, s.name, li);
    a.href = s.url; a.rel = 'noopener';
    li.append(`: ${s.note}.`);
  }
  $('sources-note').textContent = `${D.SOURCES.length} sources`;

  const lineage = $('lineage');
  lineage.textContent = '';
  const q = node('blockquote', null, '“Most of the thinking power on the planet is now manufactured rather than born.”', lineage);
  node('footer', null, 'Charles Stross, Accelerando (2005)', q);
  const p = node('p', 'takeaway', null, lineage);
  const foom = node('a', null, 'foom.ist', null); foom.href = 'https://foom.ist/'; foom.rel = 'noopener';
  p.append('Stross wrote that line as fiction. This page asks when it becomes true. It reworks the comparison made by ', foom,
    ' with data to late 2026. Earlier versions of the idea: Moravec (1998) and Kurzweil (2001) on one machine against one brain, and Hilbert and López (2011), who measured all the world’s general-purpose computers in 2007 at 6.4 × 10¹⁸ instructions a second.');

  const checked = new Date(`${D.DATA_AS_OF}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  $('foot-updated').textContent = `Data checked ${checked}. Chip sales measured to mid-2026.`;
  $('asof').textContent = `Live estimate · data checked ${checked}`;
}

// ---------- state ----------

function render() {
  const brain = D.BRAINS.find((b) => b.id === state.brain);
  const snap = model.snapshot(NOW, brain.flops, state.scenario);
  renderHero(snap, brain);
  renderControls(brain);
  renderCharts(snap, brain);
  renderVerdicts();
  renderMethod(snap);
}

function set(patch) {
  Object.assign(state, patch);
  const q = new URLSearchParams(location.search);
  state.brain === D.DEFAULT_BRAIN ? q.delete('brain') : q.set('brain', state.brain);
  state.scenario === D.DEFAULT_SCENARIO ? q.delete('growth') : q.set('growth', state.scenario);
  const qs = q.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
  render();
}

mountThemes($('themes'), $('theme-name'), () => field.recolor());
render();
