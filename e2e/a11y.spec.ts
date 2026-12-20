import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const findings = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(' | ')}`);
};

test('the page has no automatically detectable accessibility violations', { tag: '@a11y' }, async ({ page }) => {
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await findings(page)).toEqual([]);
});

test(
  'the page with a state and a local tax chosen has no automatically detectable accessibility violations',
  { tag: '@a11y' },
  async ({ page }) => {
    await page.goto('');
    await page.getByLabel('State of residence').selectOption('NY');
    await page.getByLabel('Local tax').selectOption('NYC');
    expect(await findings(page)).toEqual([]);
  },
);
