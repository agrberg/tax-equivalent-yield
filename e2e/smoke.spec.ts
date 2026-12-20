import { expect, test } from '@playwright/test';

test('the page loads with a strict content security policy and no outside request', async ({ page }) => {
  const origins = new Set<string>();
  const violations: string[] = [];
  page.on('request', (request) => origins.add(new URL(request.url()).origin));
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) violations.push(message.text());
  });

  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');

  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    /default-src 'self'/,
  );
  expect(violations).toEqual([]);
  expect([...origins]).toEqual([new URL(page.url()).origin]);
});

test('saving, renaming, and deleting a scenario works under the content security policy', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) violations.push(message.text());
  });

  await page.goto('');
  await page.getByPlaceholder('Name this scenario').fill('Plan A');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Plan A', exact: true })).toHaveAttribute('aria-current', 'true');

  await page.getByRole('button', { name: 'Rename Plan A' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('New name').fill('Plan B');
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Plan B', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Delete Plan B' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No scenarios yet')).toBeVisible();
  expect(violations).toEqual([]);
});

test('the page describes itself for search results in one short sentence', async ({ page }) => {
  await page.goto('');
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description?.length ?? 0).toBeGreaterThan(50);
  expect(description?.length ?? 0).toBeLessThanOrEqual(160);
});
