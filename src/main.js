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
  // The headline states the verdict for the chosen estimate, so it changes
  // wording, not just numbers, when chips lead, trail or tie.
  const r = snap.ratio;
  const h1 = $('headline');
  const em = document.createElement('em');
  if (r >= 1.15) { em.textContent = times(r); h1.replaceChildren(em, ' more computing power is now manufactured than born'); }
  else if (r > 0.87) { em.textContent = 'manufactured'; h1.replaceChildren('As much computing power is now ', em, ' as born'); }
  else { em.textContent = times(1 / r); h1.replaceChildren(em, ' more computing power is still born than manufactured'); }

  const other = D.BRAINS.find((b) => b.id === (brain.flops <= 1e14 ? 'e15' : 'e14'));
  const otherSnap = model.snapshot(NOW, other.flops, state.scenario);
  const brainSource = brain.id === 'e13' || brain.id === 'e17'
    ? `the ${brain.name.toLowerCase()} of Carlsmith’s range`
    : `${brain.name}’s estimate`;
  $('dek').replaceChildren(
    `Each second about ${perSecond(snap.birthsPerSecond)} babies are born and new chips add ${perSecond(snap.siliconBrainsPerSecond)} brains’ worth of computing. `,
    `The chip figure includes AI accelerators and chips in consumer devices. It assumes ${pow(brain.flops)} floating-point operations per second (FLOP/s) per brain, based on ${brainSource}. `,
    `At ${other.name}’s ${pow(other.flops)} FLOP/s, the same hardware adds `,
    node('b', null, `${perSecond(otherSnap.siliconBrainsPerSecond)} brain equivalents a second`),
    '.',
  );

  secondsRates = { human: snap.birthsPerSecond, silicon: snap.siliconBrainsPerSecond };
  const unit = field.setRates(secondsRates);
  $('field-note').textContent =
    `Each dot represents ${unit === 1 ? 'one birth or one brain equivalent' : `${unit} births or ${unit} brain equivalents`}. Counters run at estimated rates.`;

  const kpis = $('kpis');
  kpis.textContent = '';
  const tile = (label, value, sub) => {
    const t = node('div', 'kpi', null, kpis);
    node('div', 'label', label, t);
    node('div', 'kpi-value', value, t);
    node('div', 'kpi-sub', sub, t);
  };
  const chipPower = model.siliconPowerFlow(NOW, state.scenario);
  const brainPower = model.brainPowerFlow(NOW);
  tile('Births', people(snap.birthsPerYear), 'births worldwide per year');
  tile('Chips manufactured', people(snap.siliconBrainsPerYear),
    `brain equivalents per year. AI accelerators account for ${percent(snap.aiFlow / snap.siliconFlow)} of that capacity.`);
  tile('Rated AI chip power', times(chipPower / brainPower),
    `the power estimated for newborn brains. A year’s AI chip output totals ${chipPower.toFixed(0)} GW.`);
  tile(`At ${pow(other.flops)} FLOP/s per brain`,
    otherSnap.ratio >= 1 ? times(otherSnap.ratio) : percent(otherSnap.ratio),
    `${otherSnap.ratio < 1 ? 'of ' : ''}the computing power estimated for newborn brains. Annual chip capacity ${crossed(otherSnap.flowCrossing, 'matched births', 'matches births')}.`);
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
      { id: 'silicon', name: 'New chips in AI accelerators and consumer devices', short: 'New chips', color: C_SILICON, solidUntil: cut, points: sample((t) => model.siliconFlow(t, sc), flowFrom, flowTo) },
      { id: 'human', name: `Newborn brains at ${pow(brain.flops)}`, short: 'Newborn brains', color: C_HUMAN, solidUntil: cut, points: sample((t) => model.brainFlow(t, brain.flops), flowFrom, flowTo) },
    ],
    band: {
      name: `Newborn brains, ${pow(lo)} to ${pow(hi)}`, color: C_HUMAN,
      lo: sample((t) => model.brainFlow(t, lo), flowFrom, flowTo), hi: sample((t) => model.brainFlow(t, hi), flowFrom, flowTo),
    },
    marks: snap.flowCrossing && snap.flowCrossing > flowFrom
      ? [{ x: snap.flowCrossing, y: model.brainFlow(snap.flowCrossing, brain.flops), label: `Chips match births, ${describeYear(snap.flowCrossing)}` }] : [],
    tipExtra: (t) => {
      const r = model.siliconFlow(t, sc) / model.brainFlow(t, brain.flops);
      const ai = percent(model.aiFlow(t, sc) / model.siliconFlow(t, sc));
      const share = r >= 1 ? times(r) : `${percent(r)} of`;
      return `New chips add ${share} the estimated compute of newborn brains. AI accelerators account for ${ai} of new chip capacity.`;
    },
  };

  const stockFrom = 2023, stockTo = 2046;
  const stock = {
    x: [stockFrom, stockTo], now: NOW, log: true, unit: 'FLOP/s',
    yFormat: (v) => sci(v), yTick: flow.yTick,
    tableCaption: `Total computing power in FLOP/s, with one brain at ${pow(brain.flops)} FLOP/s`,
    series: [
      { id: 'silicon', name: 'Chips in service', color: C_SILICON, solidUntil: cut, points: sample((t) => model.siliconStock(t, sc), stockFrom, stockTo) },
      { id: 'human', name: `Living brains at ${pow(brain.flops)}`, short: 'Living brains', color: C_HUMAN, solidUntil: cut, points: sample((t) => model.brainStock(t, brain.flops), stockFrom, stockTo) },
    ],
    band: {
      name: `Living brains, ${pow(lo)} to ${pow(hi)}`, color: C_HUMAN,
      lo: sample((t) => model.brainStock(t, lo), stockFrom, stockTo), hi: sample((t) => model.brainStock(t, hi), stockFrom, stockTo),
    },
    marks: snap.stockCrossing && snap.stockCrossing > stockFrom
      ? [{ x: snap.stockCrossing, y: model.brainStock(snap.stockCrossing, brain.flops), label: `Totals match, ${describeYear(snap.stockCrossing)}` }] : [],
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
    tableCaption: 'Rated AI chip power and estimated brain power added per year, in gigawatts',
    series: [
      { id: 'silicon', name: 'New AI chips (rated power)', short: 'New AI chips', color: C_SILICON, solidUntil: cut, points: sample((t) => model.siliconPowerFlow(t, sc), wFrom, wTo) },
      { id: 'human', name: `Newborn brains at ${D.BRAIN_WATTS} W`, short: 'Newborn brains', color: C_HUMAN, solidUntil: cut, points: sample((t) => model.brainPowerFlow(t), wFrom, wTo) },
    ],
    marks: wattsCross && wattsCross > wFrom ? [{ x: wattsCross, y: model.brainPowerFlow(wattsCross), label: `Power matches, ${describeYear(wattsCross)}` }] : [],
    tipExtra: (t) => `Rated AI chip power is ${times(model.siliconPowerFlow(t, sc) / model.brainPowerFlow(t))} the estimated power of newborn brains`,
  };
  return { flow, stock, watts };
}

function renderCharts(snap, brain) {
  const specs = chartSpecs(snap, brain);
  if (!charts) {
    charts = { flow: mountChart($('chart-flow'), specs.flow), stock: mountChart($('chart-stock'), specs.stock), watts: mountChart($('chart-watts'), specs.watts) };
  } else {
    charts.flow.update(specs.flow); charts.stock.update(specs.stock); charts.watts.update(specs.watts);
  }
  const sc = state.scenario;

  const aiOverConsumer = model.crossing((t) => model.aiFlow(t, sc), (t) => model.consumerFlow(t), model.start, model.horizon);
  const take = (id, parts) => { const p = $(id); p.textContent = ''; p.append(...parts); };
  const flowShare = snap.ratio >= 1 ? times(snap.ratio) : `${percent(snap.ratio)} of`;
  take('flow-take', [
    node('b', null, `At ${pow(brain.flops)} FLOP/s per brain, new chips add ${flowShare} the estimated compute of newborn brains.`),
    ` AI accelerators ${crossed(aiOverConsumer, 'overtook consumer devices', 'overtake consumer devices')} in annual compute additions.`,
  ]);

  const stockShare = snap.siliconStock / snap.brainStock;
  take('stock-take', [
    node('b', null, `Chips in service have the estimated compute of about ${people(snap.siliconStock / brain.flops)} brains, or ${percent(stockShare)} of the total for all living brains.`),
    snap.stockCrossing == null
      ? ` The chip total stays lower through ${model.horizon} in this scenario.`
      : ` The totals ${crossed(snap.stockCrossing, 'matched', 'match')} in this scenario.`,
    ` “In service” means every chip sold in the last ${D.LIFE_YEARS} years, the working life assumed here.`,
  ]);

  const wNow = model.siliconPowerFlow(NOW, sc), bNow = model.brainPowerFlow(NOW);
  $('watts-intro').textContent =
    `For each year, the chart compares the rated power of newly manufactured AI chips with an allowance of ${D.BRAIN_WATTS} watts per birth.`;
  take('watts-take', [
    node('b', null, `At current rates, a year’s AI chip output totals ${wNow.toFixed(0)} GW of rated power, compared with ${bNow.toFixed(1)} GW for newborn brains.`),
    ' Facility power also includes cooling and other equipment.',
  ]);
}

// ---------- the range ----------

const RANGE = [2022, 2052];

function renderVerdicts() {
  const sc = state.scenario;
  const [low, high] = D.BRAIN_RANGE;
  $('range-intro').textContent =
    `It depends on what a brain is worth, and published estimates span a factor of ${(high / low).toLocaleString('en-US')}. Each row gives two dates for one estimate. Select a row to apply it across the page.`;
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
    node('div', null, 'Per year: ', read).append(node('b', null, when(f)));
    node('div', null, 'In total: ', read).append(node('b', null, when(s)));
    row.setAttribute('aria-label', `${pow(b.flops)} FLOP/s, ${b.name}. A year’s new chips match that year’s newborn brains ${whenIn(f)}. All working chips match everyone alive ${whenIn(s)}.`);
  }
  if (focused >= 0) box.children[focused]?.focus();
  const axis = $('verdict-axis');
  axis.textContent = '';
  node('div', null, null, axis);
  const ticks = node('div', null, null, axis);
  for (let y = 2025; y <= RANGE[1]; y += 5) node('span', null, String(y), ticks).style.left = pos(y);
  node('div', null, null, axis);

  // The heading states the spread: the earliest and latest yearly crossing.
  const earliest = firsts[0], latest = firsts.at(-1);
  let title = 'The crossing date depends on the brain';
  if (earliest != null && earliest <= NOW) {
    if (latest == null) title = `Already crossed, or not before ${model.horizon}`;
    else if (latest <= NOW) title = 'Already crossed, on every estimate';
    else title = `Already crossed, or ${Math.round(latest - NOW)} years away`;
  }
  $('range-title').textContent = title;

  const steps = [];
  for (let i = 1; i < firsts.length; i++) {
    if (firsts[i] != null && firsts[i - 1] != null && !beforeData(firsts[i - 1])) steps.push(firsts[i] - firsts[i - 1]);
  }
  const p = $('range-take');
  p.textContent = steps.length
    ? `In this scenario, a tenfold increase in the brain estimate moves the per-year crossing ${Math.round(Math.min(...steps))} to ${Math.round(Math.max(...steps))} years later. The vertical line marks today.`
    : 'The vertical line marks today.';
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
  col('What counts', [
    [`We estimate AI chip manufacturing from Epoch AI’s sales data. Each H100-equivalent contributes ${sci(D.FLOPS_PER_H100E, 2)} FLOP/s at 16-bit precision.`],
    ['For phones, PCs, graphics cards, consoles and tablets, we multiply shipments by a typical chip’s peak 32-bit graphics performance. The resulting estimate has a margin of roughly one third in either direction.'],
  ]);
  col('Brain estimates', [
    [`One brain equivalent is the computing power assigned to one brain at the selected FLOP/s estimate. We multiply that estimate by annual births or by the total population, depending on the chart.`],
    [`Joseph Carlsmith’s 2020 review gives a range of ${pow(lo)} to ${pow(hi)} FLOP/s. The page opens at ${defaultBrain.name}’s estimate of ${pow(defaultBrain.flops)} FLOP/s.`],
  ]);
  col('Service life and projections', [
    [`The in-service total includes the last ${D.LIFE_YEARS} years of chip output.`],
    ['Epoch AI’s sales data runs through mid-2026. We use its trend to estimate the rest of that year, then project chip output using the selected growth scenario.'],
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
  // The owner can paste a longer passage into STROSS_PASSAGE; until then the
  // single line is shown and the earlier passage is described.
  const passage = D.STROSS_PASSAGE.trim();
  const q = node('blockquote', passage ? 'long' : null, passage || '“Most of the thinking power on the planet is now manufactured rather than born.”', lineage);
  node('footer', null, `Charles Stross, Accelerando (2005), chapter ${passage ? D.STROSS_PASSAGE_CHAPTER : 3}`, q);
  const earlier = node('p', 'takeaway', null, lineage);
  const text = node('a', null, 'free to read online', null); text.href = D.STROSS_TEXT_URL; text.rel = 'noopener';
  earlier.append(
    'An earlier passage, in chapter 2, makes the comparison this page charts. Stross counts the babies born in a day and the microprocessors made in a day, puts each at about 10²³ MIPS, and says that within ten months most new computing power will be “machine-hosted”. ',
    'About a decade after that, in his telling, the solar system’s thinking mass passes one MIPS per gram. The novel is ', text, '.',
  );
  const p = node('p', 'takeaway', null, lineage);
  const foom = node('a', null, 'foom.ist', null); foom.href = 'https://foom.ist/'; foom.rel = 'noopener';
  p.append('The site takes its name from Stross’s novel and builds on the comparison at ', foom, '.');

  const checked = new Date(`${D.DATA_AS_OF}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  $('foot-updated').textContent = `Data checked ${checked}.`;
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
