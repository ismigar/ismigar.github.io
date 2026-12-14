import { expect, test } from '@playwright/test';
import { demoData } from '../../src/demo';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/dashboard?**', async (route) => {
    await route.fulfill({ json: demoData });
  });
  await page.route('**/api/sync?source=github', async (route) => {
    await route.fulfill({ json: { synced: 'github' } });
  });
  await page.route('**/api/import/alternativeto', async (route) => {
    await route.fulfill({ json: { imported: true } });
  });
});

test('renders the complete growth story and changes date range', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'De la descoberta a la comunitat' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'De la descoberta a la descàrrega' })).toBeVisible();
  await expect(page.getByText('Noves descàrregues d’instal·ladors')).toBeVisible();
  await expect(page.getByText('Aquestes xifres no formen un embut de conversió', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Participació i confiança' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Patrocinis' })).toBeVisible();
  await page.getByRole('button', { name: '7 dies' }).click();
  await expect(page.getByRole('button', { name: '7 dies' })).toHaveAttribute('aria-pressed', 'true');
});

test('switches the complete dashboard between Catalan, Spanish, and English', async ({ page }) => {
  await page.goto('/');
  await page.locator('.dashboard-locale-picker summary').click();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Del descubrimiento a la comunidad' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Del descubrimiento a la descarga' })).toBeVisible();
  await page.locator('.dashboard-locale-picker summary').click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'From discovery to community' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'From discovery to download' })).toBeVisible();
  await expect(page.getByTitle('partial')).toContainText('GitHub Sponsors');
  await expect(page.getByTitle('Actualització pendent')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'From discovery to community' })).toBeVisible();
});

test('runs an authenticated GitHub synchronization and refreshes the dashboard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sincronitza GitHub' }).click();
  await expect(page.getByRole('status')).toHaveText('GitHub actualitzat', { timeout: 10_000 });
});

test('imports a manual AlternativeTo snapshot', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Actualitza les dades' }).click();
  await page.getByLabel('Likes').fill('1');
  await page.getByRole('button', { name: 'Desa el snapshot' }).click();
  await expect(page.getByRole('status')).toHaveText('AlternativeTo actualitzat');
});

test('keeps the dashboard readable on a mobile viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile');
  await page.goto('/');
  await expect(page.locator('.app-shell')).toBeVisible();
  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(horizontalOverflow).toBe(false);
});

test('uses the website language dropdown between period and account', async ({ page }) => {
  await page.goto('/');
  const picker = page.locator('.dashboard-locale-picker');
  const summary = picker.locator('summary');
  await expect(summary).toHaveText('Català');
  const period = await page.locator('.range-switch').boundingBox();
  const language = await picker.boundingBox();
  const account = await page.locator('.avatar').boundingBox();
  expect(period!.x + period!.width).toBeLessThan(language!.x);
  expect(language!.x + language!.width).toBeLessThan(account!.x);

  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(picker.locator('li button')).toHaveText(['Català', 'English', 'Español', 'Français']);
  await expect(picker.getByRole('button', { name: 'Català' })).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(picker).not.toHaveAttribute('open', '');
  await expect(summary).toBeFocused();
  await summary.click();
  await page.getByRole('heading', { name: 'De la descoberta a la comunitat' }).click();
  await expect(picker).not.toHaveAttribute('open', '');
});

test('shares the saved website language without overriding it with an older dashboard choice', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('site-language:/gnosi/', 'fr');
    localStorage.setItem('gnosi_growth_locale', 'es');
    localStorage.setItem('site-language:/tracacad/', 'ca');
  });
  await page.goto('/');
  const summary = page.locator('.dashboard-locale-picker summary');
  await expect(summary).toHaveText('Français');
  await summary.click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(summary).toHaveText('English');
  expect(await page.evaluate(() => ({
    gnosi: localStorage.getItem('site-language:/gnosi/'),
    traca: localStorage.getItem('site-language:/tracacad/'),
  }))).toEqual({ gnosi: 'en', traca: 'ca' });
});
