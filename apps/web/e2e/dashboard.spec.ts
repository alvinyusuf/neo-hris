import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pickWorkingRange } from './leave-dates';

const DEMO_PASSWORD = 'DemoPassword!123';
const SUMMARY_URL = '**/api/v1/dashboard/summary';
const EVIDENCE_DIR = process.env.DASHBOARD_EVIDENCE_DIR;

async function capture(page: Page, name: string) {
  if (!EVIDENCE_DIR) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: resolve(EVIDENCE_DIR, `${name}.png`),
    fullPage: true,
    animations: 'disabled',
    style: 'nextjs-portal { visibility: hidden; }',
  });
}

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Kode perusahaan').fill('demo');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).toHaveURL(/\/employees$/);
}

function dashboard(page: Page) {
  const indicators = page.locator('.dashboard-indicators');
  return {
    labels: indicators.locator('dt'),
    values: indicators.locator('dd'),
  };
}

test('HR dashboard renders the four tenant counts and reads a new pending leave request', async ({
  browser,
  page,
}) => {
  await login(page, 'hr@demo.test');
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(dashboard(page).labels).toHaveText([
    'Jumlah karyawan',
    'Hadir hari ini',
    'Terlambat hari ini',
    'Pengajuan cuti menunggu',
  ]);
  await expect(dashboard(page).values).toHaveText(['2', '0', '0', '0']);

  const employeeContext = await browser.newContext();
  try {
    const employeePage = await employeeContext.newPage();
    await login(employeePage, 'employee@demo.test');
    await employeePage.getByRole('link', { name: 'Cuti', exact: true }).click();
    const start = pickWorkingRange(new Date(Date.UTC(new Date().getUTCFullYear(), 3, 6))).start;
    await employeePage.getByLabel('Jenis cuti').selectOption({ label: 'Annual Leave' });
    await employeePage.getByLabel('Mulai', { exact: true }).fill(start);
    await employeePage.getByLabel('Selesai', { exact: true }).fill(start);
    await employeePage.getByRole('button', { name: 'Kirim pengajuan' }).click();
    const requestRow = employeePage.getByRole('row').filter({ hasText: start });
    await expect(requestRow).toContainText('PENDING');

    try {
      await page.reload();
      await expect(dashboard(page).values).toHaveText(['2', '0', '0', '1']);
    } finally {
      await requestRow.getByRole('button', { name: 'Batalkan', exact: true }).click();
      await expect(requestRow).toContainText('CANCELLED');
    }

    await page.reload();
    await expect(dashboard(page).values).toHaveText(['2', '0', '0', '0']);
  } finally {
    await employeeContext.close();
  }
});

test('dashboard redirects an unauthenticated visitor to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await expect(dashboard(page).values).toHaveCount(0);
});

for (const role of ['manager', 'employee']) {
  test(`${role} cannot open the tenant dashboard`, async ({ page }) => {
    await login(page, `${role}@demo.test`);
    await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Pengaturan' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Cuti', exact: true })).toBeVisible();
    await page.goto('/dashboard');
    await expect(page.getByRole('main').getByRole('alert'))
      .toHaveText('Anda tidak memiliki akses ke dashboard.');
    await expect(dashboard(page).values).toHaveCount(0);
  });
}

test('dashboard distinguishes loading, valid zero, request failure and reload recovery', async ({ page }) => {
  await login(page, 'hr@demo.test');
  const release = Promise.withResolvers<void>();
  const origin = new URL(page.url()).origin;
  const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' };
  await page.route(SUMMARY_URL, async route => {
    await release.promise;
    await route.fulfill({
      headers,
      json: { employee_count: 0, present_today: 0, late_today: 0, pending_leave_requests: 0 },
    });
  });
  try {
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page.getByRole('status').getByText('Memuat ringkasan dashboard…')).toBeVisible();
    await expect(dashboard(page).values).toHaveCount(0);
    await capture(page, 'loading');
  } finally {
    release.resolve();
  }
  await expect(page.getByText('Belum ada data untuk ringkasan dashboard.')).toBeVisible();
  await expect(dashboard(page).values).toHaveText(['0', '0', '0', '0']);
  await capture(page, 'zero-values');

  await page.unroute(SUMMARY_URL);
  await page.route(SUMMARY_URL, route => route.fulfill({ status: 503, headers, json: {} }));
  await page.reload();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Gagal memuat ringkasan dashboard.');
  await expect(dashboard(page).values).toHaveCount(0);
  await capture(page, 'request-failure');

  await page.unroute(SUMMARY_URL);
  await page.route(SUMMARY_URL, route => route.fulfill({ status: 403, headers, json: {} }));
  await page.reload();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Anda tidak memiliki akses ke dashboard.');
  await expect(dashboard(page).values).toHaveCount(0);
  await page.unroute(SUMMARY_URL);
  await page.reload();
  await expect(dashboard(page).values).toHaveText(['2', '0', '0', '0']);
  await capture(page, 'reload-recovery');
});

test('dashboard and responsive shell reflow and support keyboard navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, 'admin@demo.test');
  const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
  const dashboardLink = nav.getByRole('link', { name: 'Dashboard' });
  await dashboardLink.click();
  await expect(dashboardLink).toHaveAttribute('aria-current', 'page');
  await expect(dashboard(page).values).toHaveCount(4);

  const main = page.getByRole('main');
  const sidebar = page.getByRole('button', { name: 'Menu utama Neora' });
  const expandedWidth = await main.evaluate(element => element.getBoundingClientRect().width);
  await expect(sidebar).toHaveAttribute('aria-expanded', 'true');
  await expect(sidebar.locator('img')).toHaveAttribute('src', /neora-logo-primary/);
  await sidebar.focus();
  await page.keyboard.press('Enter');
  await expect(sidebar).toHaveAttribute('aria-expanded', 'false');
  await expect(sidebar.locator('img')).toHaveAttribute('src', /neora-app-icon-light/);
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeVisible();
  await expect(sidebar).toBeFocused();
  await expect(nav).toBeVisible();
  await expect(dashboardLink).toBeVisible();
  await expect(dashboardLink).toHaveAttribute('title', 'Dashboard');
  await expect(dashboardLink.getByText('Dashboard')).toBeHidden();
  expect(await main.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(expandedWidth);
  await expect(dashboard(page).values).toHaveCount(4);
  await capture(page, 'sidebar-minimized');
  await page.keyboard.press('Space');
  await expect(sidebar).toHaveAttribute('aria-expanded', 'true');
  await expect(dashboardLink).toHaveAttribute('aria-current', 'page');

  const viewports = [[1440, 'desktop', 2], [1280, 'laptop', 2], [768, 'tablet', 2], [390, 'mobile', 1]] as const;
  for (const [width, name, columns] of viewports) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    const renderedColumns = await page.locator('.dashboard-indicators').evaluate(
      grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length,
    );
    expect(renderedColumns).toBe(columns);
    await capture(page, name);
  }

  const menu = page.getByRole('button', { name: 'Menu utama Neora' });
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(dashboardLink).toHaveAttribute('aria-current', 'page');
  await capture(page, 'mobile-navigation');
  await page.keyboard.press('Tab');
  await expect(dashboardLink).toBeFocused();
  await expect(dashboardLink).toHaveCSS('outline-color', 'rgb(86, 114, 228)');
  await expect(dashboardLink).not.toHaveCSS('outline-style', 'none');
  await capture(page, 'keyboard-focus');
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');

  await page.setViewportSize({ width: 320, height: 800 });
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(dashboard(page).values).toHaveCount(4);
  const skip = page.getByRole('link', { name: 'Lewati ke konten utama' });
  await skip.focus();
  await skip.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('heading', { name: 'Dashboard', level: 1 }).scrollIntoViewIfNeeded();
  await capture(page, 'narrow-text-200');
});

test('admin shell preserves existing routes, detail navigation and logout', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await login(page, 'admin@demo.test');
  const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
  await expect(nav.getByRole('link')).toHaveText(['Dashboard', 'Karyawan', 'Kehadiran', 'Pengaturan']);
  await page.getByRole('link', { name: 'Detail', exact: true }).first().click();
  await expect(page).toHaveURL(/\/employees\/[^/]+$/, { timeout: 20_000 });
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Karyawan' })).toHaveAttribute('aria-current', 'location');
  for (const [path, heading] of [['attendance', 'Kehadiran'], ['leave', 'Cuti'],
    ['settings', 'Pengaturan'], ['change-password', 'Ubah password']]) {
    await page.goto('/' + path);
    await expect(page.getByRole('main').getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('restricted principal keeps the mandatory password redirect and hides shell destinations', async ({ page }) => {
  await login(page, 'hr@demo.test');
  await page.route('**/api/v1/auth/me', async route => {
    const response = await route.fetch();
    const principal = await response.json();
    await route.fulfill({ response, json: { ...principal, must_change_password: true } });
  });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/change-password$/);
  await expect(page.getByRole('heading', { name: 'Ubah password' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeVisible();
  await expect(dashboard(page).values).toHaveCount(0);
});
