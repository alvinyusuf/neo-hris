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

test('employee submits leave and manager approves it through the web UI', async ({
  browser,
  page,
}) => {
  const offsetDays = 400 + Math.floor(Math.random() * 2000);
  const start = new Date(Date.now() + offsetDays * 86_400_000);
  while (start.getUTCDay() === 0 || start.getUTCDay() === 6) {
    start.setUTCDate(start.getUTCDate() + 1);
  }
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  const format = (value: Date) => value.toISOString().slice(0, 10);

  await login(page, 'employee@demo.test');
  await page.goto('/leave');
  await page.getByLabel('Jenis cuti').selectOption({ label: 'Annual Leave' });
  await page.getByLabel('Mulai').fill(format(start));
  await page.getByLabel('Selesai').fill(format(end));
  await page.getByRole('button', { name: 'Kirim pengajuan' }).click();
  await expect(page.getByText('Pengajuan cuti dikirim.')).toBeVisible();
  await expect(page.getByText('PENDING').first()).toBeVisible();

  // A separate browser context keeps the two sessions independent.
  const managerContext = await browser.newContext();
  const managerPage = await managerContext.newPage();
  await login(managerPage, 'manager@demo.test');
  await managerPage.goto('/leave');
  await managerPage.getByRole('button', { name: 'Setujui' }).first().click();
  await expect(managerPage.getByText('Aksi approve berhasil.')).toBeVisible();
  await expect(managerPage.getByText('APPROVED').first()).toBeVisible();
  await managerContext.close();
});
