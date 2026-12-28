import { readFile } from 'node:fs/promises';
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

test('renders dashboard metrics and changes date range', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Descàrregues i ús de Gnosi' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Clics, visites i descàrregues' })).toBeVisible();
  await expect(page.getByText('Noves descàrregues d’instal·ladors')).toBeVisible();
  await expect(page.getByText('Aquestes dades no permeten calcular quin percentatge de visites', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Activitat del repositori' })).toBeVisible();
  await expect(page.locator('.rating strong')).toHaveText('4,7 de 5');
  await expect(page.getByRole('heading', { name: 'Patrocinis' })).toBeVisible();
  await page.getByRole('button', { name: '7 dies' }).click();
  await expect(page.getByRole('button', { name: '7 dies' })).toHaveAttribute('aria-pressed', 'true');
});

test('switches the complete dashboard between Catalan, Spanish, and English', async ({ page }) => {
  await page.goto('/');
  await page.locator('.dashboard-locale-picker summary').click();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Descargas y uso de Gnosi' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Clics, visitas y descargas' })).toBeVisible();
  await page.locator('.dashboard-locale-picker summary').click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Gnosi downloads and usage' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Clicks, views and downloads' })).toBeVisible();
  await expect(page.getByTitle('partial')).toContainText('GitHub Sponsors');
  await expect(page.getByTitle('Actualització pendent')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Gnosi downloads and usage' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Desa les dades' }).click();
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
  await page.getByRole('heading', { name: 'Descàrregues i ús de Gnosi' }).click();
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


test('shares language in both directions on the branded Gnosi domain', async ({ page, baseURL }) => {
  const origin = 'https://gnosi.temenosismael.org';
  await page.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('https://**/*', (route) => route.abort());
  await page.route(`${origin}/**`, async (route) => {
    const url = new URL(route.request().url());
    const publicFile: Record<string, string> = {
      '/gnosi/': 'gnosi/index.html',
      '/gnosi/index.fr.html': 'gnosi/index.fr.html',
      '/gnosi/index.es.html': 'gnosi/index.es.html',
      '/language-picker.js': 'language-picker.js',
    };
    if (publicFile[url.pathname]) {
      const file = new URL(`../../../${publicFile[url.pathname]}`, import.meta.url);
      await route.fulfill({
        body: await readFile(file),
        contentType: url.pathname.endsWith('.js') ? 'application/javascript' : 'text/html',
      });
    } else if (url.pathname === '/api/dashboard') {
      await route.fulfill({ json: demoData });
    } else if (url.pathname === '/dashboard/' || url.pathname === '/dashboard-addresses.ts' || /^\/(?:@|src\/|node_modules\/)/.test(url.pathname)) {
      const path = url.pathname === '/dashboard/' ? '/' : url.pathname;
      const response = await page.request.get(`${baseURL}${path}${url.search}`);
      await route.fulfill({ response });
    } else {
      await route.abort();
    }
  });
  // An explicit localized route must stay put, even if the browser prefers Catalan.
  await page.goto(`${origin}/gnosi/index.es.html`);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.evaluate(() => localStorage.setItem('site-language:/', 'es'));
  await page.locator('.locale-picker summary').click();
  await page.locator('.locale-picker a[hreflang="fr"]').click();
  await expect(page).toHaveURL(`${origin}/gnosi/index.fr.html`);

  await page.goto(`${origin}/dashboard/`);
  const summary = page.locator('.dashboard-locale-picker summary');
  await expect(summary).toHaveText('Français');
  await summary.click();
  await page.getByRole('button', { name: 'Español', exact: true }).click();
  await expect(summary).toHaveText('Español');
  await page.goto(`${origin}/gnosi/`);
  await expect(page).toHaveURL(`${origin}/gnosi/index.es.html`);
});

test('shows only mature returns and distinguishes missing data', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('.usage-panel')).toContainText('Dades no disponibles');
  await page.route('**/api/dashboard?**', route => route.fulfill({ json: {
    ...demoData, usage: { today: '2026-12-14', eligible: 4, retained: 1, active: 23, macos: 23, history: [{date:'2026-12-14',count:3}] },
  }}));
  await page.reload();
  await expect(page.locator('.usage-history [role=img]')).toHaveAttribute('title','2026-12-14 · 3');
  await expect(page.locator('.support-visits a')).toHaveAttribute('href','https://github.com/sponsors/ismigar');
  await expect(page.locator('.usage-return')).toContainText('(1/4)');
  await expect(page.locator('.usage-panel')).toContainText('macOS 23');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});


test('uses the requested UTC window for downloads and activity', async ({page}) => {
  await page.route('**/api/dashboard?**', route => {
    const query = new URL(route.request().url()).searchParams;
    const from = query.get('from')!, to = query.get('to')!;
    const days = 1 + (Date.parse(to) - Date.parse(from)) / 86400000;
    const history = Array.from({length: days}, (_,i) => ({
      date: new Date(Date.parse(from) + i*86400000).toISOString().slice(0,10), count: 1,
    }));
    return route.fulfill({json: {
      ...demoData, range: {from,to},
      downloads: {...demoData.downloads, newInstallerDownloadsInPeriod:days},
      usage: {today:to, active:days, history},
      timeline: history.map(({date}) => ({date, downloads:1, releaseViews:42})),
    }});
  });
  await page.goto('/');
  for (const days of [30,7,90]) {
    await page.locator('.range-switch button').getByText(days+' dies').click();
    await expect(page.locator('.hero-stat strong')).toHaveText(String(days));
    await expect(page.locator('.usage-history [role=img]')).toHaveCount(days);
    await expect(page.locator('.usage-panel dd').first()).toHaveText(String(days));
    await expect(page.locator('.chart-caption strong')).toHaveText(days+' en el període');
  }
  await page.locator('.metric-tabs button').getByText('14 d').click();
  await expect(page.locator('.chart-caption strong')).toHaveText(/ · 42$/);
});

test('All includes initial counters even without a single dated increase', async ({page}) => {
  await page.route('**/api/dashboard?**', route => {
    const all = new URL(route.request().url()).searchParams.get('range') === 'all';
    return route.fulfill({json: {
      ...demoData,
      downloads: {...demoData.downloads, installerDownloads:17, newInstallerDownloadsInPeriod:0},
      journey: [{id:'downloads', value:all ? 17 : 0}],
      timeline: demoData.timeline.map(p => ({...p, downloads:0})),
    }});
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Tot',exact:true}).click();
  await expect(page.locator('.hero-stat strong')).toHaveText('17');
  await expect(page.locator('.funnel-meta strong')).toHaveText('17');
  await expect(page.locator('.downloads-panel')).toContainText('17 instal·ladors');
  await expect(page.locator('.timeline-panel')).toContainText('17 en total · 0 amb data · 17 sense data');
  await page.getByRole('button',{name:'7 dies'}).click();
  await expect(page.locator('.hero-stat strong')).toHaveText('0');
});

test('distinguishes known days, complete intervals and uncertain overlap', async ({page}) => {
  await page.route('**/api/dashboard?**', route => {
    const params = new URL(route.request().url()).searchParams;
    const end = Date.parse(params.get('to')!);
    const date = (age:number) => new Date(end-age*86400000).toISOString().slice(0,10);
    const included = params.get('from')! <= date(7);
    return route.fulfill({json: {...demoData,
      downloads: {...demoData.downloads, newInstallerDownloadsInPeriod:included ? 12 : 4,
        installerIntervals:[{from:date(7),to:date(6),count:8,included}]},
      timeline:[{date:date(6),downloads:4}],
    }});
  });
  await page.goto('/');
  await expect(page.locator('.hero-stat strong')).toHaveText('12');
  await expect(page.locator('.timeline-panel')).toContainText('12 en total · 4 amb dia conegut · 8 amb interval');
  await page.getByRole('button',{name:'7 dies'}).click();
  await expect(page.locator('.hero-stat strong')).toHaveText('4');
  await expect(page.locator('.hero-stat')).toContainText('Fins a 8 més');
  await page.locator('.download-intervals summary').click();
  await expect(page.locator('.download-intervals li')).toContainText('Fora del recompte');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
