import { useEffect, useMemo, useState } from 'react';
import { CopyButton, Field, NumberInput, PartHeader, ScenarioManager, SiteHeader, ThemeToggle } from 'ledger-kit';
import { scenarioStore } from './scenarioStore';
import { FILING_STATUS_LABELS, FILING_STATUSES } from 'ledger-tax/tax/filingStatus';
import { formatCurrency, formatPercent } from 'ledger-tax/tax/format';
import { calculateTax } from 'ledger-tax/tax/calculate';
import { normalizeInput } from 'ledger-tax/tax/input';
import type { FilingStatus, TaxInput } from 'ledger-tax/tax/types';
import { AVAILABLE_YEARS } from 'ledger-tax/tax/years';
import { STATE_CODES, STATES, isStateCode, type StateCode } from 'ledger-tax/tax/states';
import {
  DEFAULT_FORM,
  encodeForm,
  numberFromText,
  parseAmount,
  parseFormHash,
  profileWages,
  textFromNumber,
  type FormState,
} from './formState';
import { equivalentYields, PRODUCT_KINDS, type EquivalentYield, type ProductKind } from './tey/equivalentYield';

const PRODUCT_LABELS: Record<ProductKind, string> = {
  inStateMuni: 'In-state municipal bond',
  outOfStateMuni: 'Out-of-state municipal bond',
  treasury: 'Treasury / agency bond',
  corporate: 'Corporate bond',
  cd: 'Certificate of deposit (CD)',
};

export default function App() {
  const [initial] = useState<FormState>(() => parseFormHash(window.location.hash) ?? DEFAULT_FORM);
  const [filingStatus, setFilingStatus] = useState<FilingStatus>(initial.filingStatus);
  const [taxYear, setTaxYear] = useState(initial.taxYear);
  const [state, setState] = useState<StateCode | null>(initial.state);
  const [locality, setLocality] = useState<string | null>(initial.locality);
  const [localRate, setLocalRate] = useState(initial.localRate);
  const [wages, setWages] = useState(initial.wages);
  const [holding, setHolding] = useState(initial.holding);
  const [anchorKind, setAnchorKind] = useState<ProductKind>(initial.anchorKind);
  const [anchorYield, setAnchorYield] = useState(initial.anchorYield);
  const [highestRates, setHighestRates] = useState(initial.highestRates);
  const [linkCopied, setLinkCopied] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);

  useEffect(() => {
    if (!linkCopied) return;
    const timer = setTimeout(() => setLinkCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [linkCopied]);

  const localities = state ? STATES[state].localities : undefined;
  // Where a locality list covers local tax, a typed rate would add to it, so only the list applies.
  const typedLocalRate = localities ? 0 : parseAmount(localRate) / 100;

  const { rows, stateTablesYear } = useMemo(() => {
    const profile: TaxInput = normalizeInput({
      filingStatus,
      taxYear,
      state,
      locality,
      localRate: typedLocalRate,
      deduction: null,
      wages: profileWages({ ...DEFAULT_FORM, wages, highestRates }),
      retirementIncome: 0,
      interest: 0,
      treasuryInterest: 0,
      nonQualifiedDividends: 0,
      shortTermGains: 0,
      qualifiedDividends: 0,
      longTermGains: 0,
      inStateMuniInterest: 0,
      outOfStateMuniInterest: 0,
    });
    return {
      stateTablesYear: calculateTax(profile).stateTablesYear,
      rows: equivalentYields({
        profile,
        holding: parseAmount(holding),
        anchor: { kind: anchorKind, yield: parseAmount(anchorYield) / 100 },
      }),
    };
  }, [filingStatus, taxYear, state, locality, typedLocalRate, wages, highestRates, holding, anchorKind, anchorYield]);

  /** Make a row's product the one you are looking at. Its yield becomes the typed yield, so no other row moves. */
  const form: FormState = {
    filingStatus,
    taxYear,
    state,
    locality,
    localRate,
    wages,
    holding,
    anchorKind,
    anchorYield,
    highestRates,
  };

  const loadForm = (next: FormState) => {
    setFilingStatus(next.filingStatus);
    setTaxYear(next.taxYear);
    setState(next.state);
    setLocality(next.locality);
    setLocalRate(next.localRate);
    setWages(next.wages);
    setHolding(next.holding);
    setAnchorKind(next.anchorKind);
    setAnchorYield(next.anchorYield);
    setHighestRates(next.highestRates);
  };

  const copyLink = async () => {
    const link = `${window.location.origin}${window.location.pathname}#${encodeForm(form)}`;
    await navigator.clipboard.writeText(link);
    setLinkCopied(true);
  };

  const selectProduct = (row: EquivalentYield) => {
    setSelectedScenario(null);
    setAnchorKind(row.kind);
    setAnchorYield(String(+(row.yield * 100).toFixed(4)));
  };

  return (
    <>
      <SiteHeader
        heading="Tax-equivalent yield calculator"
        subtitle="The yield each product needs to leave the same after-tax dollars, from the tax on your actual holding."
      >
        <a href="https://github.com/agrberg/tax-equivalent-yield">Source code</a>
        <ThemeToggle />
      </SiteHeader>

      <main className="page">
        <PartHeader part="I" title="Your situation" />
        <p className="mb-4 mt-0 text-sm italic text-ink-muted">
          Everything is computed in your browser. Nothing is sent anywhere.
        </p>
        {/* Any edit leaves the loaded scenario behind, so its highlight goes. Change events bubble to here. */}
        <div className="grid gap-x-6 sm:grid-cols-2" onChange={() => setSelectedScenario(null)}>
          <Field label="Filing status">
            {(control) => (
              <select
                {...control}
                value={filingStatus}
                onChange={(e) => setFilingStatus(e.target.value as FilingStatus)}
              >
                {FILING_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {FILING_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Tax year">
            {(control) => (
              <select {...control} value={taxYear} onChange={(e) => setTaxYear(Number(e.target.value))}>
                {AVAILABLE_YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="State of residence">
            {(control) => (
              <select
                {...control}
                value={state ?? ''}
                onChange={(e) => {
                  setState(isStateCode(e.target.value) ? e.target.value : null);
                  setLocality(null);
                }}
              >
                <option value="">None (federal tax only)</option>
                {STATE_CODES.map((code) => (
                  <option key={code} value={code}>
                    {STATES[code].name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {localities && (
            <Field label="Locality">
              {(control) => (
                <select {...control} value={locality ?? ''} onChange={(e) => setLocality(e.target.value || null)}>
                  <option value="">None</option>
                  {Object.values(localities).map((place) => (
                    <option key={place.code} value={place.code}>
                      {place.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          {!localities && (
            <Field
              label="Local tax rate"
              help="A city, county, or school-district tax on the interest you earn, or 0 if there is none. Some places tax interest at a different rate than wages. E.g. Philadelphia's School Income Tax is 3.735% (2026) and applies to some interest, so check whether your bond qualifies. It does not tax Treasuries, Pennsylvania bonds, or interest on a CD bought from a bank. The calculator leaves out the first two but taxes every CD, so a bank CD shows more local tax than you would owe."
            >
              {(control) => (
                <NumberInput
                  {...control}
                  decimals={3}
                  allowBlank
                  suffix="%"
                  placeholder="0"
                  value={numberFromText(localRate)}
                  onValue={(value) => setLocalRate(textFromNumber(value))}
                />
              )}
            </Field>
          )}
          <Field
            label="Wages"
            help="Max rate ignores this amount and assumes $100,000,000 of wages, above every bracket and surtax threshold."
          >
            {(control) => (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <NumberInput
                    {...control}
                    decimals={2}
                    allowBlank
                    prefix="$"
                    disabled={highestRates}
                    value={numberFromText(wages)}
                    onValue={(value) => setWages(textFromNumber(value))}
                  />
                </div>
                <label className="button toggle shrink-0">
                  <input type="checkbox" checked={highestRates} onChange={(e) => setHighestRates(e.target.checked)} />
                  Max rate
                </label>
              </div>
            )}
          </Field>
          <Field label="Amount invested">
            {(control) => (
              <NumberInput
                {...control}
                decimals={2}
                allowBlank
                prefix="$"
                value={numberFromText(holding)}
                onValue={(value) => setHolding(textFromNumber(value))}
              />
            )}
          </Field>
          <Field label="Product you are looking at">
            {(control) => (
              <select {...control} value={anchorKind} onChange={(e) => setAnchorKind(e.target.value as ProductKind)}>
                {PRODUCT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {PRODUCT_LABELS[kind]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Yield">
            {(control) => (
              <NumberInput
                {...control}
                decimals={3}
                allowBlank
                suffix="%"
                value={numberFromText(anchorYield)}
                onValue={(value) => setAnchorYield(textFromNumber(value))}
              />
            )}
          </Field>
          <div className="flex items-start">
            <CopyButton
              label="Copy link"
              copied={linkCopied}
              onClick={() => {
                void copyLink();
              }}
            />
            <span role="status" className="sr-only">
              {linkCopied ? 'Link copied' : ''}
            </span>
          </div>
        </div>

        <PartHeader part="II" title="Saved scenarios" />
        <p className="mb-4 mt-0 text-sm italic text-ink-muted">Saved in this browser only.</p>
        <ScenarioManager
          current={form}
          store={scenarioStore}
          selectedName={selectedScenario}
          onSelectedNameChange={setSelectedScenario}
          onLoad={loadForm}
        />

        {state && stateTablesYear !== taxYear && (
          <p role="note" className="mt-6 text-sm italic text-ink-muted">
            {STATES[state].name} has not published {taxYear} tax tables here, so the {stateTablesYear} tables are used.
          </p>
        )}

        <PartHeader part="III" title="Equivalent yields" />
        <p className="mb-4 mt-0 text-sm italic text-ink-muted">
          Each row is the yield that leaves the same dollars after tax as the selected product. Click a row to select
          it.
        </p>
        <div className="overflow-x-auto">
          <table className="ledger-table ledger-table--stack sm:min-w-[40rem] sm:table-fixed">
            <colgroup>
              <col className="w-[26%]" />
              <col className="w-[12%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[11%]" />
              <col className="w-[12%]" />
            </colgroup>
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Yield needed</th>
                <th className="num">Federal tax</th>
                <th className="num">State tax</th>
                <th className="num">Local tax</th>
                <th className="num">Total tax rate</th>
                <th className="num">After-tax yield</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const selected = row.kind === anchorKind;
                return (
                  <tr
                    key={row.kind}
                    onClick={() => selectProduct(row)}
                    aria-current={selected || undefined}
                    className="cursor-pointer hover:bg-paper-raised aria-[current=true]:hover:bg-marker-fill"
                  >
                    <td>
                      <label className="button toggle w-full sm:w-64">
                        <input
                          type="radio"
                          name="product"
                          aria-label={PRODUCT_LABELS[row.kind]}
                          checked={selected}
                          onChange={() => selectProduct(row)}
                        />
                        {PRODUCT_LABELS[row.kind]}
                      </label>
                    </td>
                    <td className="num font-bold" data-label="Yield needed" data-testid="yield">
                      {formatPercent(row.yield, 2)}
                    </td>
                    <td className="num" data-label="Federal tax" data-testid="federal-tax">
                      {formatCurrency(row.federalTax)}
                      <span className="ledger-table__sub">{formatPercent(row.federalTaxRate, 1)}</span>
                    </td>
                    <td className="num" data-label="State tax" data-testid="state-tax">
                      {state ? (
                        <>
                          {formatCurrency(row.stateTax)}
                          <span className="ledger-table__sub">{formatPercent(row.stateTaxRate, 1)}</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="num" data-label="Local tax" data-testid="local-tax">
                      {locality || typedLocalRate > 0 ? (
                        <>
                          {formatCurrency(row.localTax)}
                          <span className="ledger-table__sub">{formatPercent(row.localTaxRate, 1)}</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="num" data-label="Total tax rate">
                      {formatPercent(row.blendedTaxRate, 1)}
                    </td>
                    <td className="num" data-label="After-tax yield">
                      {formatPercent(row.afterTaxYield, 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <section>
          <PartHeader part="IV" title="What this does not model" />
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Bond prices, calls, and sales. Each product pays its yield and returns principal at maturity.</li>
            <li>
              The federal alternative minimum tax, which can tax interest on some private-activity municipal bonds.
            </li>
            <li>Municipal interest that raises the tax on Social Security benefits or Medicare premiums.</li>
            <li>Tax credits and itemized deductions. State and federal tax use the standard deduction.</li>
            <li>
              Local taxes beyond New York City and Maryland counties. In other states, use the local tax rate box.
            </li>
          </ul>
        </section>
      </main>

      <footer className="site-footer">
        <p className="m-0">This is not tax advice. Check the result against your own return.</p>
      </footer>
    </>
  );
}
