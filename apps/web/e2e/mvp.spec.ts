import { expect, test, type Page } from '@playwright/test';

const DEMO_PASSWORD = 'DemoPassword!123';

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Kode perusahaan').fill('demo');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Masuk' }).click();
  // Wait for the post-login navigation before the next action.
  await expect(page).toHaveURL(/\/employees/);
}

test('redirects unauthenticated users to login', async ({ page }) => {
  await page.goto('/employees');
  await expect(page).toHaveURL(/\/login/);
});

test('logs in, restores the session on reload, and logs out', async ({ page }) => {
  await login(page, 'admin@demo.test');
  await expect(page).toHaveURL(/\/employees/);
  await expect(page.getByRole('heading', { name: 'Karyawan', exact: true })).toBeVisible();
  await expect(page.getByText('Demo Employee')).toBeVisible();

  // Access token is in memory; reload restores via the HttpOnly refresh cookie.
  await page.reload();
  await expect(page).toHaveURL(/\/employees/);
  await expect(page.getByRole('heading', { name: 'Karyawan', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('shows an error for invalid credentials', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Kode perusahaan').fill('demo');
  await page.getByLabel('Email').fill('admin@demo.test');
  await page.getByLabel('Password').fill('WrongPassword!123');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(/invalid|gagal|kredensial/i);
});

test('employee submits leave and manager approves the exact request through the web UI', async ({
  browser,
  page,
}) => {
  // globalSetup reseeds the demo fixture. Dates are derived from the current
  // year (never a hardcoded year) and adjusted to weekdays, so the test is
  // calendar-independent while still deterministic.
  const startDate = new Date(Date.UTC(new Date().getUTCFullYear(), 2, 2));
  while (startDate.getUTCDay() === 0 || startDate.getUTCDay() === 6) {
    startDate.setUTCDate(startDate.getUTCDate() + 1);
  }
  const endDate = new Date(startDate);
  endDate.setUTCDate(endDate.getUTCDate() + 1);
  const start = startDate.toISOString().slice(0, 10);
  const end = endDate.toISOString().slice(0, 10);

  await login(page, 'employee@demo.test');
  await page.goto('/leave');
  await page.getByLabel('Jenis cuti').selectOption({ label: 'Annual Leave' });
  await page.getByLabel('Mulai').fill(start);
  await page.getByLabel('Selesai').fill(end);
  await page.getByRole('button', { name: 'Kirim pengajuan' }).click();
  await expect(page.getByText('Pengajuan cuti dikirim.')).toBeVisible();

  const employeeRow = page.getByRole('row', { name: new RegExp(start) });
  await expect(employeeRow).toContainText('PENDING');

  // A separate browser context keeps the two sessions independent.
  const managerContext = await browser.newContext();
  const managerPage = await managerContext.newPage();
  await login(managerPage, 'manager@demo.test');
  await managerPage.goto('/leave');
  const managerRow = managerPage.getByRole('row', { name: new RegExp(start) });
  await expect(managerRow).toContainText('PENDING');
  await managerRow.getByRole('button', { name: 'Setujui' }).click();
  await expect(managerPage.getByText('Aksi approve berhasil.')).toBeVisible();
  await expect(managerRow).toContainText('APPROVED');
  await managerContext.close();

  // Employee side: the same request is approved and the balance moved.
  await page.reload();
  await expect(page.getByRole('row', { name: new RegExp(start) })).toContainText('APPROVED');
  const balanceCells = page.getByRole('row', { name: /Annual Leave/ }).getByRole('cell');
  await expect(balanceCells.nth(3)).toHaveText('2'); // used
  await expect(balanceCells.nth(4)).toHaveText('0'); // pending
  await expect(balanceCells.nth(5)).toHaveText('10'); // available
});
