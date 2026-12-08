// Every number the page uses, with where it came from. This is the only file
// to edit when the data is refreshed: the headline, charts and prose are all
// computed from it. See CLAUDE.md, "Refreshing the data".

export const DATA_AS_OF = '2026-12-08';        // when these numbers were last checked
export const SILICON_MEASURED_THROUGH = 2026.5; // mid-2026: last quarter Epoch has complete

/** FLOP/s per H100-equivalent, 16-bit (NVIDIA's tensor figure halved to exclude sparsity). */
export const FLOPS_PER_H100E = 9.895e14;

// Global live births per calendar year. UN World Population Prospects 2024 via
// Our World in Data; estimates to 2023, medium variant after. (The next UN
// revision was postponed to 2027.)
export const BIRTHS = [
  [2015, 144_333_950], [2020, 134_719_620], [2021, 133_448_840], [2022, 132_475_390],
  [2023, 132_110_264], [2024, 132_405_930], [2025, 132_399_176], [2026, 132_503_470],
  [2030, 133_256_400], [2040, 135_669_000], [2050, 132_555_180], [2060, 127_431_150],
];

// World population, same source (estimates to 2023, medium variant after).
export const POPULATION = [
  [2015, 7_470_491_876], [2020, 7_887_001_289], [2022, 8_021_407_196], [2024, 8_161_972_574],
  [2026, 8_300_678_396], [2030, 8_569_124_917], [2040, 9_177_190_199], [2050, 9_664_378_585],
  [2060, 9_989_232_293],
];

// AI accelerators sold per calendar year, in millions of H100-equivalents.
// Sums of Epoch AI's chip sales dataset (estimates generated 2026-11-24),
// all designers Epoch tracks. 2026 is first-half sales (11.31M) plus a second
// half estimated at Epoch's 2.5x-a-year trend: Q3 8.0M, Q4 9.5M.
export const H100E_SOLD_MILLIONS = [
  [2022, 0.30], [2023, 1.29], [2024, 5.10], [2025, 13.61], [2026, 28.8],
];

/** FLOP/s of AI chips added per calendar year. */
export const AI_CHIPS = H100E_SOLD_MILLIONS.map(([y, m]) => [y, m * 1e6 * FLOPS_PER_H100E]);

// Consumer devices: FLOP/s shipped per calendar year, as units shipped times an
// assumed average peak 32-bit GPU rating per device (plus 0.3 TFLOPS of CPU per
// PC). Units are from IDC (phones, PCs, tablets), Jon Peddie Research (graphics
// cards) and Sony, Nintendo and VGChartz (consoles); 2026 is part forecast.
// The per-device averages are this site's estimates from published chip specs,
// and the total is good to about ±35%. Phone and PC units fall 14% in 2026
// because AI data centres are absorbing memory supply (IDC, Dec 2026).
export const CONSUMER_YEARS = [2022, 2023, 2024, 2025, 2026];
export const CONSUMER_FLOPS = {
  'Graphics cards and laptop GPUs': [6.7e20, 7.6e20, 1.04e21, 1.67e21, 1.80e21],
  Phones: [6.0e20, 7.5e20, 9.6e20, 1.13e21, 1.20e21],
  'PCs (built-in graphics and CPU)': [4.5e20, 4.4e20, 5.5e20, 7.4e20, 7.9e20],
  Consoles: [2.4e20, 2.9e20, 2.5e20, 2.6e20, 1.9e20],
  Tablets: [1.0e20, 0.9e20, 1.2e20, 1.4e20, 1.4e20],
};
const consumerTotals = CONSUMER_YEARS.map((y, i) => [y, Object.values(CONSUMER_FLOPS).reduce((a, row) => a + row[i], 0)]);

/** Yearly multiple of consumer FLOP/s after 2026: units flat to falling, chips improving. */
export const CONSUMER_GROWTH = 1.12;
// Devices sold before 2022 are still in service, so the in-service total needs
// them. They are back-cast at the 2022-23 growth rate; this affects only the
// in-service chart before 2027.
export const CONSUMER_BACKCAST_GROWTH = 1.10;
export const CONSUMER_BACKCAST_YEARS = 5;
const backcast = [];
for (let k = CONSUMER_BACKCAST_YEARS; k >= 1; k--) backcast.push([CONSUMER_YEARS[0] - k, consumerTotals[0][1] / CONSUMER_BACKCAST_GROWTH ** k]);

/** FLOP/s of phones, PCs, consoles and tablets added per calendar year. */
export const CONSUMER = [...backcast, ...consumerTotals];

// Growth in yearly AI chip output after 2026, in performance terms. Year k
// after 2026 multiplies output by long + (start - long) * fade^k. Output rises
// every year in all three; what differs is how fast the yearly multiple, which
// was 3.9x in 2024, 2.7x in 2025 and about 2.1x in 2026, keeps easing.
// Each is anchored on forecasts published in the second half of 2026.
export const SCENARIOS = {
  slow: {
    label: 'Constrained', start: 1.5, long: 1.2, fade: 0.5,
    basis: 'memory, power and permits bind: TrendForce’s +30% AI servers in 2027 and +10% in 2028, IEA power outlook',
  },
  base: {
    label: 'Central', start: 2.1, long: 1.35, fade: 0.65,
    basis: 'NVIDIA’s guidance of about +75% revenue next year, Epoch’s path to 100M NVIDIA H100e in 2028, DIGITIMES units',
  },
  fast: {
    label: 'Arms race', start: 2.6, long: 1.5, fade: 0.7,
    basis: 'SemiAnalysis’s 50 GW of new data centres in 2027 and more in 2028, Goldman’s $1.2T capex case',
  },
};
export const DEFAULT_SCENARIO = 'base';

/** Years a chip stays in service before it is retired (phones about 4, PCs 5 to 6, AI chips 4 to 6). */
export const LIFE_YEARS = 5;

// What one brain is worth, in FLOP/s. The spread is the real uncertainty.
export const BRAINS = [
  { id: 'e13', flops: 1e13, name: 'Low end', source: 'Bottom of Carlsmith’s range from synapse counts' },
  { id: 'e14', flops: 1e14, name: 'Moravec', source: 'Moravec 1998, scaled up from the retina' },
  { id: 'e15', flops: 1e15, name: 'Carlsmith', source: 'Carlsmith 2020: more likely than not enough' },
  { id: 'e16', flops: 1e16, name: 'Kurzweil', source: 'Kurzweil 2001 put it at 2 × 10¹⁶' },
  { id: 'e17', flops: 1e17, name: 'High end', source: 'Top of Carlsmith’s range from synapse counts' },
];
// The site's stated focus is that silicon already leads. That holds at 10^14
// and below, and in watts; it does not yet hold at 10^15. See DECISIONS.md.
export const DEFAULT_BRAIN = 'e14';
export const BRAIN_RANGE = [1e13, 1e17];

/** A brain's power draw in watts (about 20% of the body's resting energy). */
export const BRAIN_WATTS = 20;

// Rated power of the AI chips sold each year, in gigawatts (chip TDP only; the
// data centres around them draw roughly twice this). Epoch AI, same dataset.
// 2026 is first-half 5.89 GW plus an estimated 8.5 GW second half.
export const CHIP_GW_ADDED = [
  [2022, 0.37], [2023, 1.08], [2024, 4.03], [2025, 7.53], [2026, 14.4],
];
/** Yearly gain in chip FLOP/s per watt used to project power from compute. */
export const EFFICIENCY_GAIN = 1.35;

// The passage shown in the "Origin" section, supplied by the site owner. The
// bracketed words are the owner's insertion. The novel is published under
// CC BY-NC-ND, so quote it unaltered and credited. If this is emptied, the page
// falls back to the one-line quotation from chapter 3.
export const STROSS_PASSAGE = `Welcome to the [second decade of the] early twenty-first century, human.

It’s night in Milton Keynes, sunrise in Hong Kong. Moore’s Law rolls inexorably on, dragging humanity toward the uncertain future. The planets of the solar system have a combined mass of approximately 2×10²⁷ kilograms.

Around the world, laboring women produce forty-five thousand babies a day, representing 10²³ MIPS of processing power. Also around the world, fab lines casually churn out thirty million microprocessors a day, representing 10²³ MIPS.

In another ten months, most of the MIPS being added to the solar system will be machine-hosted for the first time. About ten years after that, the solar system’s installed processing power will nudge the critical 1 MIPS per gram threshold—one million instructions per second per gram of matter. After that, singularity—a vanishing point beyond which extrapolating progress becomes meaningless. The time remaining before the intelligence spike is down to single-digit years . . .`;
export const STROSS_PASSAGE_CHAPTER = 2;
export const STROSS_TEXT_URL = 'https://www.antipope.org/charlie/blog-static/fiction/accelerando/accelerando.html';

export const SOURCES = [
  { name: 'Epoch AI, AI chip sales dataset', note: 'H100-equivalents and chip power sold per quarter, by designer', url: 'https://epoch.ai/data/ai-chip-sales' },
  { name: 'Epoch AI, “AI computing capacity additions” (Oct 2026)', note: '2.5× a year since 2024', url: 'https://epoch.ai/data-insights/ai-computing-capacity-additions-doubling' },
  { name: 'Epoch AI, trends', note: 'chip energy efficiency improving 34–40% a year', url: 'https://epoch.ai/trends' },
  { name: 'IDC device forecast (Dec 2026)', note: 'phone, PC and tablet shipments; the 2026 fall blamed on AI demand for memory', url: 'https://www.idc.com/resource-center/blog/smartphones-and-pcs-forecast-to-drop-by-double-digits-in-2027/' },
  { name: 'Jon Peddie Research', note: 'graphics card and PC GPU shipments', url: 'https://www.jonpeddie.com/news/pc-gpu-shipments-declined-3-6-quarter-to-quarter-and-5-0-year-to-year/' },
  { name: 'Sony and Nintendo unit sales', note: 'console shipments', url: 'https://sonyinteractive.com/en/corporate/data.html' },
  { name: 'SemiAnalysis, “Datacenters 2027: The Year of Acceleration” (Oct 2026)', note: '50 GW of new data-centre capacity expected in 2027', url: 'https://newsletter.semianalysis.com/p/datacenters-2027-the-year-of-acceleration' },
  { name: 'TrendForce (Dec 2026)', note: 'AI server shipments up about 30% in 2027 and 10% in 2028', url: 'https://www.eetasia.com/trendforce-cuts-2027-ai-server-growth-forecast-to-30-on-export-controls/' },
  { name: 'Epoch AI, “Huawei’s roadmap to 2031” (Sep 2026)', note: 'NVIDIA from 23M H100e in 2026 to nearly 100M by 2028', url: 'https://epoch.ai/publications/huaweis-roadmap-to-2031' },
  { name: 'UN World Population Prospects 2024, via Our World in Data', note: 'births and population', url: 'https://ourworldindata.org/grapher/births-and-deaths-projected-to-2100' },
  { name: 'Carlsmith (2020), “How much computational power does it take to match the human brain?”', note: '10¹³–10¹⁷ FLOP/s from synapse counts; 10¹⁵ more likely than not enough', url: 'https://www.openphilanthropy.org/research/how-much-computational-power-does-it-take-to-match-the-human-brain/' },
  { name: 'Moravec (1998), “When will computer hardware match the human brain?”', note: '100 million MIPS', url: 'https://www.jetpress.org/volume1/moravec.htm' },
  { name: 'Kurzweil (2001), “The Law of Accelerating Returns”', note: '2 × 10¹⁶ calculations a second', url: 'https://www.writingsbyraykurzweil.com/the-law-of-accelerating-returns' },
  { name: 'Sandberg & Bostrom (2008), Whole Brain Emulation roadmap', note: '10¹⁸ FLOP/s and up for neuron-level simulation; above the range used here', url: 'https://www.futureofhumanityinstitute.org/s/2008-3.pdf' },
  { name: 'Raichle & Gusnard (2002), PNAS', note: 'the brain uses about 20% of the body’s energy, about 20 W', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC124895' },
  { name: 'AI 2027 compute forecast (2025)', note: 'for comparison: 25M H100-equivalents produced in 2026, 60M in 2027', url: 'https://ai-2027.com/research/compute-forecast' },
];

export const MODEL_DATA = {
  births: BIRTHS,
  population: POPULATION,
  ai: AI_CHIPS,
  consumer: { added: CONSUMER, growth: CONSUMER_GROWTH },
  scenarios: SCENARIOS,
  lifeYears: LIFE_YEARS,
  brainWatts: BRAIN_WATTS,
  power: { added: CHIP_GW_ADDED, efficiencyGain: EFFICIENCY_GAIN },
  horizon: 2060,
};
