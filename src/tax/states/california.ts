import type { SurchargeRule } from '../surcharges';
import type { FilingStatus, OrdinaryBracket } from '../types';
import type { StateRules, StateYearTables } from './types';

const CA_RATES = [0.01, 0.02, 0.04, 0.06, 0.08, 0.093, 0.103, 0.113, 0.123];

/** Turn the schedule's "over" column into brackets that use the rates above. */
const ladder = (mins: number[]): OrdinaryBracket[] =>
  mins.map((min, i) => ({ rate: CA_RATES[i], min, max: mins[i + 1] ?? Infinity }));

const FTB_2025 = 'FTB 2025 California Tax Rate Schedules and 2025 Personal Income Tax Booklet (Form 540)';
const FTB_2024 = 'FTB 2024 California Tax Rate Schedules and 2024 Personal Income Tax Booklet (Form 540)';

// Schedule X: single and married/RDP filing separately. Schedule Y: joint and qualifying surviving
// spouse. Schedule Z: head of household.
const scheduleX2025 = ladder([0, 11079, 26264, 41452, 57542, 72724, 371479, 445771, 742953]);
const scheduleY2025 = ladder([0, 22158, 52528, 82904, 115084, 145448, 742958, 891542, 1485906]);
const scheduleZ2025 = ladder([0, 22173, 52530, 67716, 83805, 98990, 505208, 606251, 1010417]);

const scheduleX2024 = ladder([0, 10756, 25499, 40245, 55866, 70606, 360659, 432787, 721314]);
const scheduleY2024 = ladder([0, 21512, 50998, 80490, 111732, 141212, 721318, 865574, 1442628]);
const scheduleZ2024 = ladder([0, 21527, 51000, 65744, 81364, 96107, 490493, 588593, 980987]);

const CA_2025: StateYearTables = {
  year: 2025,
  source: FTB_2025,
  ordinaryBrackets: { single: scheduleX2025, mfs: scheduleX2025, mfj: scheduleY2025, hoh: scheduleZ2025 },
  standardDeduction: { single: 5706, mfs: 5706, mfj: 11412, hoh: 11412 },
};

const CA_2024: StateYearTables = {
  year: 2024,
  source: FTB_2024,
  ordinaryBrackets: { single: scheduleX2024, mfs: scheduleX2024, mfj: scheduleY2024, hoh: scheduleZ2024 },
  standardDeduction: { single: 5540, mfs: 5540, mfj: 11080, hoh: 11080 },
};

const BEHAVIORAL_HEALTH_RATE = 0.01;
const BEHAVIORAL_HEALTH_THRESHOLD = 1_000_000;

/** 1% of taxable income over $1,000,000, for every filing status (Form 540 line 62; "Mental Health Services Tax" before 2025). */
function behavioralHealthRule(): SurchargeRule {
  const label = 'Behavioral Health Services Tax';
  return {
    key: 'behavioralHealth',
    label,
    shortLabel: 'BHST',
    rate: BEHAVIORAL_HEALTH_RATE,
    attribution: { kind: 'investment' },
    assess(ctx) {
      const incomeOverThreshold = Math.max(0, ctx.taxableIncome - BEHAVIORAL_HEALTH_THRESHOLD);
      const amount = incomeOverThreshold * BEHAVIORAL_HEALTH_RATE;
      return {
        key: 'behavioralHealth',
        label,
        applies: amount > 0,
        rate: BEHAVIORAL_HEALTH_RATE,
        threshold: BEHAVIORAL_HEALTH_THRESHOLD,
        incomeMeasured: ctx.taxableIncome,
        incomeOverThreshold,
        taxedAmount: incomeOverThreshold,
        amount,
      };
    },
  };
}

export const CALIFORNIA: StateRules = {
  code: 'CA',
  name: 'California',
  years: [CA_2025, CA_2024],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: (_filingStatus: FilingStatus) => [behavioralHealthRule()],
};
