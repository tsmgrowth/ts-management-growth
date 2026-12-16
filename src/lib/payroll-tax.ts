// In-house US federal + Florida payroll tax withholding engine. Every figure below is sourced from an
// official government publication, fetched and quoted on the date noted. Re-check `taxFiguresVerified`
// each year — these numbers change annually (the IRS brackets and Social Security wage base every year
// without fail; the Florida reemployment tax rate is experience-rated per employer and the state mails
// a new rate notice annually).
//
// Scope of this v1 engine (read before relying on it):
//  - Supports only a Form W-4 (2020 or later) where the Step 2 "multiple jobs / spouse works" checkbox is
//    NOT checked (the "Standard withholding" percentage-method tables). The IRS publishes a separate,
//    higher set of tables for when that box IS checked, which are not implemented here. An employee who
//    checks that box must be flagged for manual withholding calculation (by the assigned payroll lead or
//    an outside CPA) rather than run through this engine — `federalIncomeTaxWithholdingCents` throws
//    `ManualReviewRequiredError` in that case rather than silently computing a wrong number.
//  - "Single", "Married filing separately" and "Head of household" all use the same withholding table and
//    the same Step 1 adjustment amount — the IRS groups them together for this purpose, so this engine
//    models filing status as only "mfj" | "single_or_other".
//  - FUTA assumes Florida stays a non-credit-reduction state and that Florida reemployment tax is paid in
//    full and on time (both true as of the figures below); if either changes, the net FUTA rate used here
//    (0.6%) would need to drop toward the full 6.0% gross rate for the affected year.
//  - This models gross wages as a single "FICA/FUTA/reemployment taxable wages" figure. Pre-tax benefit
//    deductions (401(k), health insurance, etc.) are not modeled in v1 — if those are offered, taxable
//    wages for each tax may need to differ from gross pay, which is a future enhancement.
//  - Does not store or depend on a full Social Security Number. Only the last 4 digits are modeled
//    anywhere in this payroll system (see the `employees` table) — a full SSN is not safe to store in
//    this database without dedicated field-level encryption that does not exist yet. That is a deliberate
//    decision, not an oversight: decide with the owner how full SSNs/TINs will be captured and stored
//    before this goes live for real filings (a dedicated encrypted vault, or a process that never touches
//    this web app's database at all).

export const taxFiguresVerified = "2026-12-16" as const;
export const taxFigureSources = {
  socialSecurityAndMedicare: "IRS Publication 15 (2026), https://www.irs.gov/pub/irs-pdf/p15.pdf — \"The social security wage base limit is $184,500\"; \"The rate of social security tax on taxable wages is 6.2% each for the employer and employee\"; \"The Medicare tax rate is 1.45% each for the employee and employer... There is no wage base limit for Medicare tax.\"",
  socialSecurityWageBaseCrossCheck: "Social Security Administration contribution and benefit base table, https://www.ssa.gov/oact/cola/cbb.html — 2026 row: $184,500.",
  additionalMedicare: "IRS \"Questions and Answers for the Additional Medicare Tax\", https://www.irs.gov/businesses/small-businesses-self-employed/questions-and-answers-for-the-additional-medicare-tax — employers \"must withhold Additional Medicare Tax... from wages... in excess of $200,000 in a calendar year, without regard to the individual's filing status\"; rate is 0.9%.",
  futa: "IRS Instructions for Form 940 (2026), https://www.irs.gov/instructions/i940 — \"The FUTA tax is 6.0% (0.060) for 2026\"; \"Most employers receive a maximum credit of up to 5.4% (0.054)\" (net 0.6%); \"For tax year 2026, California is the only credit reduction state\" (Florida is not listed); wage base \"the first $7,000 you pay to each employee during a calendar year\".",
  federalIncomeTaxWithholding: "IRS Publication 15-T (2026), https://www.irs.gov/pub/irs-prior/p15t--2026.pdf — \"For use in 2026\", Percentage Method Tables for Automated Payroll Systems, Standard Withholding Rate Schedules (Step 2 box not checked), and the Step 1 adjustment amounts ($8,600 single/MFS/HoH, $12,900 MFJ) from the computational-bridge worksheet.",
  floridaReemployment: "Florida Dept. of Revenue, \"Employer Guide to Reemployment Tax\" (form RT-800002) — $7,000 taxable wage base per employee per year; 2.7% initial rate for new employers. NOTE: the copy fetched for this build is not dated 2026 — Florida mails each registered employer an annual Rate Notice (form RT-6), and the owner should confirm the current year's assigned rate there (it changes per employer based on claims history) rather than assuming 2.7% applies indefinitely.",
} as const;

export class ManualReviewRequiredError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ManualReviewRequiredError";
  }
}

export type FilingStatus = "mfj" | "single_or_other";
export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";

export const payPeriodsPerYear: Record<PayFrequency, number> = {
  weekly: 52,
  biweekly: 26,
  semimonthly: 24,
  monthly: 12,
};

// --- Social Security (FICA) ---
export const SS_RATE = 0.062;
export const SS_WAGE_BASE_CENTS = 184_500_00;

// --- Medicare (FICA) ---
export const MEDICARE_RATE = 0.0145;
export const ADDITIONAL_MEDICARE_RATE = 0.009;
export const ADDITIONAL_MEDICARE_THRESHOLD_CENTS = 200_000_00;

// --- FUTA (employer-paid only; never withheld from the employee) ---
export const FUTA_RATE = 0.006; // net rate: 6.0% gross less the 5.4% credit, see taxFigureSources.futa
export const FUTA_WAGE_BASE_CENTS = 7_000_00;

// --- Florida reemployment tax (employer-paid only; Florida has no state income tax at all) ---
export const FL_REEMPLOYMENT_WAGE_BASE_CENTS = 7_000_00;
export const FL_REEMPLOYMENT_DEFAULT_NEW_EMPLOYER_RATE = 0.027;

// --- Federal income tax withholding: 2026 Percentage Method, Standard Withholding (Step 2 not checked) ---
type Bracket = { threshold: number; base: number; rate: number };

// All figures in cents. "threshold"/"base" are the annual wage threshold and tentative-tax base for that
// bracket; "rate" applies to the amount of adjusted annual wage above threshold.
const STEP1_ADJUSTMENT_CENTS: Record<FilingStatus, number> = {
  mfj: 12_900_00,
  single_or_other: 8_600_00,
};

const BRACKETS: Record<FilingStatus, Bracket[]> = {
  mfj: [
    { threshold: 0, base: 0, rate: 0 },
    { threshold: 19_300_00, base: 0, rate: 0.1 },
    { threshold: 44_100_00, base: 2_480_00, rate: 0.12 },
    { threshold: 120_100_00, base: 11_600_00, rate: 0.22 },
    { threshold: 230_700_00, base: 35_932_00, rate: 0.24 },
    { threshold: 422_850_00, base: 82_048_00, rate: 0.32 },
    { threshold: 531_750_00, base: 116_896_00, rate: 0.35 },
    { threshold: 788_000_00, base: 206_583_50, rate: 0.37 },
  ],
  single_or_other: [
    { threshold: 0, base: 0, rate: 0 },
    { threshold: 7_500_00, base: 0, rate: 0.1 },
    { threshold: 19_900_00, base: 1_240_00, rate: 0.12 },
    { threshold: 57_900_00, base: 5_800_00, rate: 0.22 },
    { threshold: 113_200_00, base: 17_966_00, rate: 0.24 },
    { threshold: 209_275_00, base: 41_024_00, rate: 0.32 },
    { threshold: 263_725_00, base: 58_448_00, rate: 0.35 },
    { threshold: 648_100_00, base: 192_979_25, rate: 0.37 },
  ],
};

function bracketFor(filingStatus: FilingStatus, adjustedAnnualWageCents: number): Bracket {
  const rows = BRACKETS[filingStatus];
  let found = rows[0];
  for (const row of rows) {
    if (adjustedAnnualWageCents >= row.threshold) found = row;
    else break;
  }
  return found;
}

/** The handful of W-4 fields this engine needs, already parsed to cents where relevant. */
export type W4 = {
  filingStatus: FilingStatus;
  /** Step 2 checkbox on Form W-4. Not supported — see the module doc comment. */
  multipleJobsCheckbox: boolean;
  /** Step 3 of Form W-4: total annual dependent-credit dollar amount the employee entered. */
  step3CreditCents: number;
  /** Step 4(a): other annual income not from jobs. */
  step4aCents: number;
  /** Step 4(b): annual deductions beyond the standard deduction. */
  step4bCents: number;
  /** Step 4(c): extra withholding requested per pay period. */
  step4cCents: number;
};

const round = (n: number) => Math.round(n);

/** Federal income tax to withhold this pay period, in cents. Throws ManualReviewRequiredError if the
 * employee's W-4 has the Step 2 box checked (unsupported — see module doc comment). */
export function federalIncomeTaxWithholdingCents(periodWagesCents: number, frequency: PayFrequency, w4: W4): number {
  if (w4.multipleJobsCheckbox) {
    throw new ManualReviewRequiredError(
      "This employee's W-4 has the Step 2 (multiple jobs / spouse works) box checked. This engine only implements the Standard Withholding tables; route this employee's withholding to the assigned payroll lead or an outside CPA instead of running it through this calculator."
    );
  }
  const periods = payPeriodsPerYear[frequency];
  const annualized = periodWagesCents * periods + w4.step4aCents - w4.step4bCents - STEP1_ADJUSTMENT_CENTS[w4.filingStatus];
  const adjustedAnnualWageCents = Math.max(0, annualized);
  const bracket = bracketFor(w4.filingStatus, adjustedAnnualWageCents);
  const tentativeAnnualCents = bracket.base + bracket.rate * (adjustedAnnualWageCents - bracket.threshold);
  const annualAfterCreditCents = Math.max(0, tentativeAnnualCents - w4.step3CreditCents);
  const perPeriodCents = annualAfterCreditCents / periods;
  return round(perPeriodCents) + w4.step4cCents;
}

/** Employee-side Social Security withholding for this pay period, given wages already paid this calendar
 * year (so the wage base cap is respected across pay periods). Employer owes the same amount (matching). */
export function socialSecurityCents(ytdWagesCents: number, periodWagesCents: number): number {
  const remainingRoom = Math.max(0, SS_WAGE_BASE_CENTS - ytdWagesCents);
  const taxable = Math.min(periodWagesCents, remainingRoom);
  return round(taxable * SS_RATE);
}

/** Employee-side Medicare withholding this period: the uncapped 1.45% plus the 0.9% Additional Medicare
 * Tax on cumulative wages above $200,000/year (employer never withholds the additional 0.9% for itself). */
export function medicareEmployeeCents(ytdWagesCents: number, periodWagesCents: number): number {
  const base = periodWagesCents * MEDICARE_RATE;
  const newYtd = ytdWagesCents + periodWagesCents;
  let additionalTaxable = 0;
  if (ytdWagesCents >= ADDITIONAL_MEDICARE_THRESHOLD_CENTS) additionalTaxable = periodWagesCents;
  else if (newYtd > ADDITIONAL_MEDICARE_THRESHOLD_CENTS) additionalTaxable = newYtd - ADDITIONAL_MEDICARE_THRESHOLD_CENTS;
  return round(base + additionalTaxable * ADDITIONAL_MEDICARE_RATE);
}

/** Employer-side Medicare match: 1.45% only, uncapped, never the additional 0.9%. */
export function medicareEmployerCents(periodWagesCents: number): number {
  return round(periodWagesCents * MEDICARE_RATE);
}

/** Employer-only FUTA for this period, respecting the $7,000/year wage base. */
export function futaEmployerCents(ytdWagesCents: number, periodWagesCents: number): number {
  const remainingRoom = Math.max(0, FUTA_WAGE_BASE_CENTS - ytdWagesCents);
  const taxable = Math.min(periodWagesCents, remainingRoom);
  return round(taxable * FUTA_RATE);
}

/** Employer-only Florida reemployment tax for this period, respecting the $7,000/year wage base. `rate`
 * defaults to the new-employer rate but should be overridden with the employer's current DOR-assigned
 * experience rate once one exists. */
export function flReemploymentEmployerCents(ytdWagesCents: number, periodWagesCents: number, rate = FL_REEMPLOYMENT_DEFAULT_NEW_EMPLOYER_RATE): number {
  const remainingRoom = Math.max(0, FL_REEMPLOYMENT_WAGE_BASE_CENTS - ytdWagesCents);
  const taxable = Math.min(periodWagesCents, remainingRoom);
  return round(taxable * rate);
}

export type PayrollItemCalc = {
  grossCents: number;
  federalIncomeTaxCents: number;
  socialSecurityEmployeeCents: number;
  medicareEmployeeCents: number;
  socialSecurityEmployerCents: number;
  medicareEmployerCents: number;
  futaEmployerCents: number;
  flReemploymentEmployerCents: number;
  netPayCents: number;
};

/** Everything needed to compute one employee's pay for one pay period. `ytd*Cents` are each tax's own
 * taxable-wage YTD figure (gross wages already paid this calendar year, before this period) — kept
 * separate per tax in case pre-tax deductions are added later and the taxable base diverges per tax. */
export function computePayrollItem(
  grossCents: number,
  frequency: PayFrequency,
  w4: W4,
  ytd: { socialSecurityCents: number; medicareCents: number; futaCents: number; flReemploymentCents: number },
  flReemploymentRate?: number
): PayrollItemCalc {
  const federalIncomeTaxCents = federalIncomeTaxWithholdingCents(grossCents, frequency, w4);
  const socialSecurityEmployeeCents = socialSecurityCents(ytd.socialSecurityCents, grossCents);
  const medicareEmployee = medicareEmployeeCents(ytd.medicareCents, grossCents);
  const socialSecurityEmployerCents = socialSecurityEmployeeCents; // matching contribution
  const medicareEmployer = medicareEmployerCents(grossCents);
  const futa = futaEmployerCents(ytd.futaCents, grossCents);
  const flReemployment = flReemploymentEmployerCents(ytd.flReemploymentCents, grossCents, flReemploymentRate);
  const netPayCents = grossCents - federalIncomeTaxCents - socialSecurityEmployeeCents - medicareEmployee;
  return {
    grossCents,
    federalIncomeTaxCents,
    socialSecurityEmployeeCents,
    medicareEmployeeCents: medicareEmployee,
    socialSecurityEmployerCents,
    medicareEmployerCents: medicareEmployer,
    futaEmployerCents: futa,
    flReemploymentEmployerCents: flReemployment,
    netPayCents,
  };
}
