import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const rowFor = (name: string) => screen.getByRole('row', { name: new RegExp(name, 'i') });

describe('App', () => {
  it('shows a comparison table for the default profile', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /tax-equivalent yield/i })).toBeInTheDocument();
    const corporate = within(rowFor('corporate bond')).getByTestId('yield').textContent!;
    // 22% federal bracket, no NIIT: 3.5% / (1 - 0.22) = 4.49%.
    expect(parseFloat(corporate)).toBeGreaterThan(4.48);
    expect(parseFloat(corporate)).toBeLessThan(4.5);
  });

  it('updates when the anchor yield changes', async () => {
    const user = userEvent.setup();
    render(<App />);
    const before = within(rowFor('corporate bond')).getByTestId('yield').textContent;
    const anchor = screen.getByLabelText(/^yield/i);
    await user.clear(anchor);
    await user.type(anchor, '2');
    expect(within(rowFor('corporate bond')).getByTestId('yield').textContent).not.toBe(before);
  });

  it('keeps working when a field is cleared', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.clear(screen.getByLabelText(/^wages/i));
    expect(within(rowFor('corporate bond')).getByTestId('yield')).toBeInTheDocument();
  });

  it('marks the anchor product with a checked radio and no other row', () => {
    render(<App />);
    expect(within(rowFor('in-state municipal')).getByRole('radio')).toBeChecked();
    expect(within(rowFor('corporate bond')).getByRole('radio')).not.toBeChecked();
  });
});

describe('App with a state', () => {
  const yieldText = (name: string) => within(rowFor(name)).getByTestId('yield').textContent;

  it('prices the two municipal rows the same with no state', () => {
    render(<App />);
    expect(yieldText('out-of-state municipal')).toBe(yieldText('in-state municipal'));
  });

  it('prices an out-of-state municipal bond above an in-state one for a Californian', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(parseFloat(yieldText('out-of-state municipal')!)).toBeGreaterThan(
      parseFloat(yieldText('in-state municipal')!),
    );
  });
});

describe('App state tables note', () => {
  it('says which year of state tables is used when the chosen year is not published', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(screen.queryByRole('note')).toBeNull();
    await user.selectOptions(screen.getByLabelText(/tax year/i), '2026');
    expect(screen.getByRole('note')).toHaveTextContent(/2025 tables are used/);
  });
});

describe('App defaults and layout', () => {
  it('starts with $100,000 of wages and $10,000 invested', () => {
    render(<App />);
    expect(screen.getByLabelText(/^wages/i)).toHaveValue('100000');
    expect(screen.getByLabelText(/amount invested/i)).toHaveValue('10000');
  });

  it('renders the same cells and a radio in every row, so choosing a product moves nothing', () => {
    render(<App />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    rows.forEach((row) => {
      expect(within(row).getAllByRole('cell')).toHaveLength(7);
      expect(within(row).getByRole('radio')).toBeInTheDocument();
    });
  });
});

describe('App federal and state tax columns', () => {
  const cell = (name: string, column: string) => within(rowFor(name)).getByTestId(column).textContent;

  it('shows a dash for state tax when no state is chosen', () => {
    render(<App />);
    expect(cell('corporate bond', 'state-tax')).toBe('—');
    expect(cell('corporate bond', 'federal-tax')).toMatch(/^\$[1-9]/);
  });

  it('splits the tax by jurisdiction for a Californian', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(cell('out-of-state municipal', 'federal-tax')).toMatch(/^\$0/);
    expect(cell('out-of-state municipal', 'state-tax')).toMatch(/^\$[1-9]/);
    expect(cell('treasury', 'state-tax')).toMatch(/^\$0/);
    expect(cell('treasury', 'federal-tax')).toMatch(/^\$[1-9]/);
  });
});

describe('App row selection', () => {
  it('selects a product when its row is clicked and keeps every other row the same', async () => {
    const user = userEvent.setup();
    render(<App />);
    const names = ['in-state municipal', 'out-of-state municipal', 'treasury', 'corporate bond', 'certificate'];
    const yields = () => names.map((n) => within(rowFor(n)).getByTestId('yield').textContent);
    const before = yields();
    await user.click(rowFor('corporate bond'));
    expect(within(rowFor('corporate bond')).getByRole('radio')).toBeChecked();
    expect(within(rowFor('in-state municipal')).getByRole('radio')).not.toBeChecked();
    expect(screen.getByLabelText(/product you are looking at/i)).toHaveValue('corporate');
    expect(yields()).toEqual(before);
  });

  it('selects a product from its radio with the keyboard', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(rowFor('treasury')).getByRole('radio'));
    expect(screen.getByLabelText(/product you are looking at/i)).toHaveValue('treasury');
  });
});

describe('App locality', () => {
  it('offers New York City only after New York is chosen', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.queryByLabelText(/locality/i)).toBeNull();
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(screen.queryByLabelText(/locality/i)).toBeNull();
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'NY');
    expect(screen.getByLabelText(/locality/i)).toBeInTheDocument();
  });

  it('adds city tax to the out-of-state municipal row and resets when the state changes', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'NY');
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toBe('—');
    await user.selectOptions(screen.getByLabelText(/locality/i), 'NYC');
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toMatch(/^\$[1-9]/);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toBe('—');
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'NY');
    expect(screen.getByLabelText(/locality/i)).toHaveValue('');
  });
  it('has no typed rate box where the locality list covers local tax, and keeps it elsewhere', async () => {
    const user = userEvent.setup();
    render(<App />);
    const typedRate = () => screen.queryByRole('textbox', { name: /local tax rate/i });
    expect(typedRate(), 'no state').toBeInTheDocument();
    for (const state of ['NY', 'MD']) {
      await user.selectOptions(screen.getByLabelText(/state of residence/i), state);
      expect(typedRate(), state).toBeNull();
    }
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'PA');
    expect(typedRate(), 'PA').toBeInTheDocument();
  });

  it('applies a typed local tax rate to taxable interest only', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(within(rowFor('corporate bond')).getByTestId('local-tax').textContent).toBe('—');
    await user.type(screen.getByRole('textbox', { name: /local tax rate/i }), '3.74');
    expect(within(rowFor('corporate bond')).getByTestId('local-tax').textContent).toMatch(/^\$[1-9]/);
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toMatch(/^\$[1-9]/);
    expect(within(rowFor('treasury')).getByTestId('local-tax').textContent).toMatch(/^\$0/);
    expect(within(rowFor('in-state municipal')).getByTestId('local-tax').textContent).toMatch(/^\$0/);
  });
});

describe('App highest rates', () => {
  it('assumes very high wages, disables the wages box, and raises the yield a taxable bond needs', async () => {
    const user = userEvent.setup();
    render(<App />);
    const before = parseFloat(within(rowFor('corporate bond')).getByTestId('yield').textContent!);
    await user.click(screen.getByLabelText(/max rate/i));
    expect(screen.getByLabelText(/^wages/i)).toBeDisabled();
    expect(parseFloat(within(rowFor('corporate bond')).getByTestId('yield').textContent!)).toBeGreaterThan(
      before + 0.5,
    );
    await user.click(screen.getByLabelText(/max rate/i));
    expect(screen.getByLabelText(/^wages/i)).toBeEnabled();
  });
});

describe('App share link', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('copies a link that carries the form', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    await user.click(screen.getByRole('button', { name: /copy link/i }));
    const link = await navigator.clipboard.readText();
    expect(link).toContain('#v=1');
    expect(link).toContain('state=CA');
    expect(screen.getByRole('status')).toHaveTextContent(/link copied/i);
  });

  it('says Copied on the button for a moment, then goes back to Copy link', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<App />);
      await user.click(screen.getByRole('button', { name: 'Copy link' }));
      expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
      await act(() => vi.advanceTimersByTimeAsync(2500));
      expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a typed local rate in a link for a state whose localities cover local tax', () => {
    window.location.hash = '#v=1&state=NY&lrate=3.74&wages=250000&amount=40000&product=treasury&yield=4.1';
    render(<App />);
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toBe('—');
  });

  it('fills the form from a link in the address bar', () => {
    window.location.hash =
      '#v=1&filing=mfj&y=2024&state=NY&local=NYC&wages=250000&amount=40000&product=treasury&yield=4.1';
    render(<App />);
    expect(screen.getByLabelText(/filing status/i)).toHaveValue('mfj');
    expect(screen.getByLabelText(/tax year/i)).toHaveValue('2024');
    expect(screen.getByLabelText(/state of residence/i)).toHaveValue('NY');
    expect(screen.getByLabelText(/locality$/i)).toHaveValue('NYC');
    expect(screen.getByLabelText(/^wages/i)).toHaveValue('250000');
    expect(screen.getByLabelText(/amount invested/i)).toHaveValue('40000');
    expect(screen.getByLabelText(/product you are looking at/i)).toHaveValue('treasury');
    expect(screen.getByLabelText(/^yield/i)).toHaveValue('4.1');
  });

  it('ignores an unusable link', () => {
    window.location.hash = '#v=9&wages=1';
    render(<App />);
    expect(screen.getByLabelText(/^wages/i)).toHaveValue('100000');
  });
});

describe('App disclosures', () => {
  it('lists what the calculator does not model', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /what this does not model/i })).toBeInTheDocument();
    expect(screen.getByText(/alternative minimum tax/i)).toBeInTheDocument();
  });
});

describe('App saved scenarios', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  const saveAs = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.type(screen.getByPlaceholderText('Name this scenario'), name);
    await user.click(screen.getByRole('button', { name: 'Save' }));
  };

  it('saves the form and fills it back in when the scenario is loaded', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.clear(screen.getByLabelText(/^wages/i));
    await user.type(screen.getByLabelText(/^wages/i), '250000');
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    await saveAs(user, 'High earner');

    await user.clear(screen.getByLabelText(/^wages/i));
    await user.type(screen.getByLabelText(/^wages/i), '40000');
    await user.selectOptions(screen.getByLabelText(/state of residence/i), '');
    await user.click(screen.getByRole('button', { name: 'High earner' }));

    expect(screen.getByLabelText(/^wages/i)).toHaveValue('250000');
    expect(screen.getByLabelText(/state of residence/i)).toHaveValue('CA');
    expect(screen.getByRole('button', { name: 'High earner' })).toHaveAttribute('aria-current', 'true');
  });

  it('drops the highlight when any field is edited after a scenario is loaded', async () => {
    const user = userEvent.setup();
    render(<App />);
    await saveAs(user, 'Plan');
    const plan = () => screen.getByRole('button', { name: 'Plan' });
    expect(plan()).toHaveAttribute('aria-current', 'true');

    await user.type(screen.getByLabelText(/^wages/i), '5');
    expect(plan()).toHaveAttribute('aria-current', 'false');

    await user.click(plan());
    expect(plan()).toHaveAttribute('aria-current', 'true');
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(plan()).toHaveAttribute('aria-current', 'false');

    await user.click(plan());
    await user.click(screen.getByLabelText(/max rate/i));
    expect(plan()).toHaveAttribute('aria-current', 'false');
  });

  it('drops the highlight when a table row changes the product, and Update highlights the scenario again', async () => {
    const user = userEvent.setup();
    render(<App />);
    await saveAs(user, 'Plan');
    await user.click(within(rowFor('treasury')).getByRole('radio'));
    expect(screen.getByRole('button', { name: 'Plan' })).toHaveAttribute('aria-current', 'false');

    await user.click(screen.getByRole('button', { name: 'Update' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Update' }));
    expect(screen.getByRole('button', { name: 'Plan' })).toHaveAttribute('aria-current', 'true');
  });

  it('keeps saved scenarios after a reload', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await saveAs(user, 'Kept');
    unmount();
    render(<App />);
    expect(screen.getByRole('button', { name: 'Kept' })).toBeInTheDocument();
  });

  it('asks before it overwrites a scenario with the same name', async () => {
    const user = userEvent.setup();
    render(<App />);
    await saveAs(user, 'Plan');
    await user.clear(screen.getByLabelText(/^wages/i));
    await user.type(screen.getByLabelText(/^wages/i), '90000');
    await saveAs(user, 'Plan');
    expect(screen.getByRole('heading', { name: 'Overwrite scenario?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.clear(screen.getByLabelText(/^wages/i));
    await user.click(screen.getByRole('button', { name: 'Plan' }));
    expect(screen.getByLabelText(/^wages/i)).toHaveValue('100000');
  });

  it('updates a scenario only after the user confirms', async () => {
    const user = userEvent.setup();
    render(<App />);
    await saveAs(user, 'Plan');
    await user.clear(screen.getByLabelText(/^wages/i));
    await user.type(screen.getByLabelText(/^wages/i), '90000');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Update' }));
    await user.clear(screen.getByLabelText(/^wages/i));
    await user.click(screen.getByRole('button', { name: 'Plan' }));
    expect(screen.getByLabelText(/^wages/i)).toHaveValue('90000');
  });

  it('renames a scenario and keeps it selected', async () => {
    const user = userEvent.setup();
    render(<App />);
    await saveAs(user, 'Old');
    await user.click(screen.getByRole('button', { name: 'Rename Old' }));
    const field = screen.getByLabelText('New name');
    await user.clear(field);
    await user.type(field, 'New');
    await user.click(screen.getByRole('button', { name: 'Rename' }));
    expect(screen.queryByRole('button', { name: 'Old' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New' })).toHaveAttribute('aria-current', 'true');
  });

  it('deletes a scenario only after the user confirms', async () => {
    const user = userEvent.setup();
    render(<App />);
    await saveAs(user, 'Gone');
    await user.click(screen.getByRole('button', { name: 'Delete Gone' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Gone' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Gone' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.queryByRole('button', { name: 'Gone' })).not.toBeInTheDocument();
    expect(screen.getByText('No scenarios yet')).toBeInTheDocument();
  });

  it('does not select a scenario that was never saved', () => {
    render(<App />);
    expect(screen.getByText('No scenarios yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Rename|Delete) / })).not.toBeInTheDocument();
  });
});

describe('App number fields', () => {
  it('shows each unit beside the number and keeps it out of the label', () => {
    render(<App />);
    for (const [label, unit] of [
      ['Wages', '$'],
      ['Amount invested', '$'],
      ['Local tax rate', '%'],
      ['Yield', '%'],
    ] as const) {
      const input = screen.getByLabelText(label, { exact: true });
      expect(input.parentElement, label).toHaveTextContent(unit);
    }
    expect(screen.getByLabelText('Product you are looking at').parentElement).not.toHaveTextContent(/[$%]/);
  });

  it('ignores letters, and keeps a typed decimal, in a number field', async () => {
    const user = userEvent.setup();
    render(<App />);
    const invested = screen.getByLabelText('Amount invested');
    await user.clear(invested);
    await user.type(invested, '12a5,000.5');
    expect(invested).toHaveValue('125000.5');
    await user.clear(screen.getByLabelText('Yield'));
    await user.type(screen.getByLabelText('Yield'), '4.115');
    expect(screen.getByLabelText('Yield')).toHaveValue('4.115');
  });
});

describe('App field help', () => {
  it('gives the 2026 Philadelphia rate for the local tax rate box and warns that a bank CD is taxed there', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'About Local tax rate' }));
    const help = screen.getByText(/Philadelphia/);
    expect(help).toHaveTextContent('3.735% (2026)');
    expect(help).not.toHaveTextContent('3.74%');
    expect(help).toHaveTextContent(/CD/);
  });

  const maxRateHelp = /Max rate ignores this amount/;

  it('opens a field explanation from its info button, and not from hovering the label', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByText(maxRateHelp)).not.toBeVisible();

    await user.hover(screen.getByText('Wages'));
    expect(screen.getByText(maxRateHelp), 'hover does not open it').not.toBeVisible();

    await user.click(screen.getByRole('button', { name: 'About Wages' }));
    expect(screen.getByText(maxRateHelp)).toBeVisible();

    await user.keyboard('{Escape}');
    expect(screen.getByText(maxRateHelp)).not.toBeVisible();
  });
});
