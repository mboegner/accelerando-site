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
export const SILICON = H100E_SOLD_MILLIONS.map(([y, m]) => [y, m * 1e6 * FLOPS_PER_H100E]);

// Growth in yearly chip output after 2026. Year k after 2026 multiplies output
// by long + (start - long) * fade^k: a fast start that eases toward a floor.
export const SCENARIOS = {
  slow: {
    label: 'Slows', start: 1.5, long: 1.2, fade: 0.6,
    hint: '1.5× next year, easing to 1.2×: roughly what today’s 2030 power forecasts allow',
  },
  base: {
    label: 'Eases', start: 2.0, long: 1.35, fade: 0.6,
    hint: '2× next year, easing to 1.35× a year, the pace of chip efficiency alone',
  },
  fast: {
    label: 'Holds', start: 2.5, long: 1.6, fade: 0.85,
    hint: 'the 2.5× a year of 2024–26 continues, easing only slowly',
  },
};
export const DEFAULT_SCENARIO = 'base';

/** Years an AI chip stays in service before it is retired. */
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

export const SOURCES = [
  { name: 'Epoch AI, AI chip sales dataset', note: 'H100-equivalents and chip power sold per quarter, by designer', url: 'https://epoch.ai/data/ai-chip-sales' },
  { name: 'Epoch AI, “AI computing capacity additions” (Oct 2026)', note: '2.5× a year since 2024', url: 'https://epoch.ai/data-insights/ai-computing-capacity-additions-doubling' },
  { name: 'Epoch AI, trends', note: 'chip energy efficiency improving 34–40% a year', url: 'https://epoch.ai/trends' },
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
  silicon: SILICON,
  scenarios: SCENARIOS,
  lifeYears: LIFE_YEARS,
  brainWatts: BRAIN_WATTS,
  power: { added: CHIP_GW_ADDED, efficiencyGain: EFFICIENCY_GAIN },
  horizon: 2060,
};
