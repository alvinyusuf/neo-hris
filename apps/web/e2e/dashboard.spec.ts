import { expect, test, type Page } from '@playwright/test';
import { pickWorkingRange } from './leave-dates';

const DEMO_PASSWORD = 'DemoPassword!123';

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
    await employeePage.getByLabel('Mulai').fill(start);
    await employeePage.getByLabel('Selesai').fill(start);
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
    await page.goto('/dashboard');
    await expect(page.getByRole('main').getByRole('alert'))
      .toHaveText('Anda tidak memiliki akses ke dashboard.');
    await expect(dashboard(page).values).toHaveCount(0);
  });
}
