import type { FilingStatus } from '../types';
import { ladder } from './ladder';
import type { LocalityRules, LocalityYearTables, StateRules, StateYearTables } from './types';

const MD_BOOKLET_2025 =
  'Comptroller of Maryland, 2025 Maryland Resident Tax Booklet (Maryland Tax Rate Schedules, Form 502CG)';
const MD_BOOKLET_2024 = 'Comptroller of Maryland, 2024 Maryland Resident Tax Booklet (Maryland Tax Rate Schedules)';

const BASE_RATES = [0.02, 0.03, 0.04, 0.0475, 0.05, 0.0525, 0.055, 0.0575];

// Schedule I is single and married filing separately. Schedule II is joint and head of household.
// The 2025 schedules add a 6.25% bracket and a 6.5% bracket.
const scheduleI2024 = ladder(BASE_RATES, [0, 1000, 2000, 3000, 100000, 125000, 150000, 250000]);
const scheduleII2024 = ladder(BASE_RATES, [0, 1000, 2000, 3000, 150000, 175000, 225000, 300000]);
const scheduleI2025 = ladder(
  [...BASE_RATES, 0.0625, 0.065],
  [0, 1000, 2000, 3000, 100000, 125000, 150000, 250000, 500000, 1000000],
);
const scheduleII2025 = ladder(
  [...BASE_RATES, 0.0625, 0.065],
  [0, 1000, 2000, 3000, 150000, 175000, 225000, 300000, 600000, 1200000],
);

// The table holds the 2025 flat standard deduction. The 2024 amount depends on income, so it holds the 2024 maximum.
const MD_2025: StateYearTables = {
  year: 2025,
  source: MD_BOOKLET_2025,
  ordinaryBrackets: { single: scheduleI2025, mfs: scheduleI2025, mfj: scheduleII2025, hoh: scheduleII2025 },
  standardDeduction: { single: 3350, mfs: 3350, mfj: 6700, hoh: 6700 },
};
const MD_2024: StateYearTables = {
  year: 2024,
  source: MD_BOOKLET_2024,
  ordinaryBrackets: { single: scheduleI2024, mfs: scheduleI2024, mfj: scheduleII2024, hoh: scheduleII2024 },
  standardDeduction: { single: 2700, mfs: 2700, mfj: 5450, hoh: 5450 },
};

const PERCENT_STANDARD_DEDUCTION_YEAR = 2024;
const PERCENT_OF_AGI = 0.15;
const MINIMUM_STANDARD_DEDUCTION: Record<FilingStatus, number> = { single: 1800, mfs: 1800, mfj: 3650, hoh: 3650 };

const PERSONAL_EXEMPTION = 3200;
/** Federal AGI where each exemption falls to $1,600, $800, and $0: single and separate, then joint and head of household. */
const EXEMPTION_AGI_STEPS: Record<FilingStatus, readonly [number, number, number]> = {
  single: [100_000, 125_000, 150_000],
  mfs: [100_000, 125_000, 150_000],
  mfj: [150_000, 175_000, 200_000],
  hoh: [150_000, 175_000, 200_000],
};

function exemptionPerPerson(filingStatus: FilingStatus, agi: number): number {
  const [full, half, quarter] = EXEMPTION_AGI_STEPS[filingStatus];
  if (agi <= full) return PERSONAL_EXEMPTION;
  if (agi <= half) return PERSONAL_EXEMPTION / 2;
  if (agi <= quarter) return PERSONAL_EXEMPTION / 4;
  return 0;
}

const CAPITAL_GAIN_SURTAX_YEAR = 2025;
const CAPITAL_GAIN_SURTAX_AGI = 350_000;
const CAPITAL_GAIN_SURTAX_RATE = 0.02;

const flatCounty = (code: string, name: string, rate2025: number, rate2024: number): LocalityRules => {
  const yearTables = (year: number, rate: number): LocalityYearTables => {
    const flat = ladder([rate], [0]);
    return {
      year,
      source: year === 2025 ? MD_BOOKLET_2025 : MD_BOOKLET_2024,
      ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
    };
  };
  return { code, name, years: [yearTables(2025, rate2025), yearTables(2024, rate2024)] };
};

// Anne Arundel taxes the first $50,000 ($75,000 joint) at 2.7%, the rest to $400,000 ($480,000 joint) at the
// middle rate, and the remainder at 3.2%.
const anneArundelYear = (year: number, middleRate: number): LocalityYearTables => {
  const rates = [0.027, middleRate, 0.032];
  const single = ladder(rates, [0, 50000, 400000]);
  const joint = ladder(rates, [0, 75000, 480000]);
  return {
    year,
    source: year === 2025 ? MD_BOOKLET_2025 : MD_BOOKLET_2024,
    ordinaryBrackets: { single, mfs: single, mfj: joint, hoh: joint },
  };
};

const ANNE_ARUNDEL: LocalityRules = {
  code: 'anne-arundel',
  name: 'Anne Arundel County',
  years: [anneArundelYear(2025, 0.0294), anneArundelYear(2024, 0.0281)],
};

/**
 * Local tax rates by county for 2025 and 2024. Frederick County is missing: its booklet states a rate for
 * each income band, and a flat-by-band rate that changes every dollar of tax at a cutoff does not fit the
 * bracket model here.
 */
const COUNTIES: LocalityRules[] = [
  flatCounty('allegany', 'Allegany County', 0.0303, 0.0303),
  ANNE_ARUNDEL,
  flatCounty('baltimore-city', 'Baltimore City', 0.032, 0.032),
  flatCounty('baltimore-county', 'Baltimore County', 0.032, 0.032),
  flatCounty('calvert', 'Calvert County', 0.032, 0.03),
  flatCounty('caroline', 'Caroline County', 0.032, 0.032),
  flatCounty('carroll', 'Carroll County', 0.0303, 0.0303),
  flatCounty('cecil', 'Cecil County', 0.0274, 0.0275),
  flatCounty('charles', 'Charles County', 0.0303, 0.0303),
  flatCounty('dorchester', 'Dorchester County', 0.033, 0.032),
  flatCounty('garrett', 'Garrett County', 0.0265, 0.0265),
  flatCounty('harford', 'Harford County', 0.0306, 0.0306),
  flatCounty('howard', 'Howard County', 0.032, 0.032),
  flatCounty('kent', 'Kent County', 0.032, 0.032),
  flatCounty('montgomery', 'Montgomery County', 0.032, 0.032),
  flatCounty('prince-georges', "Prince George's County", 0.032, 0.032),
  flatCounty('queen-annes', "Queen Anne's County", 0.032, 0.032),
  flatCounty('st-marys', "St. Mary's County", 0.032, 0.03),
  flatCounty('somerset', 'Somerset County', 0.032, 0.032),
  flatCounty('talbot', 'Talbot County', 0.024, 0.024),
  flatCounty('washington', 'Washington County', 0.0295, 0.0295),
  flatCounty('wicomico', 'Wicomico County', 0.032, 0.032),
  flatCounty('worcester', 'Worcester County', 0.0225, 0.0225),
];

/**
 * Maryland tax with the county tax on the same taxable net income. The 2024 standard deduction is 15% of
 * Maryland AGI between a minimum and a maximum, and the 2025 amount is flat. The exemption steps down with
 * federal AGI, and it ignores Treasury interest. The 2025 itemized deduction phase-out, credits, and age
 * and blindness exemptions are not modelled. The 2% tax on capital gains applies to the whole gain once
 * federal AGI is over $350,000. Whether it covers qualified dividends is not confirmed, so it does not.
 */
export const MARYLAND: StateRules = {
  code: 'MD',
  name: 'Maryland',
  years: [MD_2025, MD_2024],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [],
  localities: Object.fromEntries(COUNTIES.map((county) => [county.code, county])),
  deduction({ filingStatus, tables, federalAgi, treasuryInterest }) {
    const exemptionAgi = federalAgi - treasuryInterest;
    const exemptions = (filingStatus === 'mfj' ? 2 : 1) * exemptionPerPerson(filingStatus, exemptionAgi);
    const maximum = tables.standardDeduction[filingStatus];
    const standard =
      tables.year === PERCENT_STANDARD_DEDUCTION_YEAR
        ? Math.min(maximum, Math.max(MINIMUM_STANDARD_DEDUCTION[filingStatus], PERCENT_OF_AGI * exemptionAgi))
        : maximum;
    return standard + exemptions;
  },
  additionalTax: ({ tables, federalAgi, netCapitalGain }) =>
    tables.year === CAPITAL_GAIN_SURTAX_YEAR && federalAgi > CAPITAL_GAIN_SURTAX_AGI
      ? CAPITAL_GAIN_SURTAX_RATE * netCapitalGain
      : 0,
};
