import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { pickWorkingRange } from './leave-dates';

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

test('a provisioned employee can complete the live mandatory password change', async ({ browser, page }) => {
  const id = randomUUID();
  const employeeName = `QA Employee ${id}`;
  const email = `qa-${id}@demo.test`;
  const temporaryPassword = `Temporary-${id}`;

  await login(page, 'hr@demo.test');
  await page.getByRole('button', { name: 'Tambah karyawan' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tambah karyawan' });
  await dialog.getByLabel('NIP', { exact: true }).fill(`QA-${id.slice(0, 12)}`);
  await dialog.getByLabel('Nama lengkap').fill(employeeName);
  await dialog.getByLabel('Tanggal masuk', { exact: true }).fill('2024-02-29');
  await dialog.getByRole('button', { name: 'Simpan karyawan' }).click();
  await page.getByRole('link', { name: employeeName, exact: true }).click();
  await page.getByLabel('Email login').fill(email);
  await page.getByLabel('Password sementara').fill(temporaryPassword);
  await page.getByRole('button', { name: 'Buat akun' }).click();
  await expect(page.getByText('Akun login dibuat.', { exact: false })).toBeVisible();

  const employee = await browser.newPage();
  try {
    const baseUrl = new URL(page.url()).origin;
    await employee.goto(`${baseUrl}/login`);
    await employee.getByLabel('Kode perusahaan').fill('demo');
    await employee.getByLabel('Email').fill(email);
    await employee.getByLabel('Password').fill(temporaryPassword);
    await employee.getByRole('button', { name: 'Masuk' }).click();
    await expect(employee).toHaveURL(/\/change-password$/);
    await employee.goto(`${baseUrl}/dashboard`);
    await expect(employee).toHaveURL(/\/change-password$/);
    await expect(employee.locator('aside nav a')).toHaveCount(0);
    await expect(employee.getByRole('button', { name: 'Keluar', exact: true })).toBeVisible();

    const newPassword = `Permanent-${id}`;
    await employee.getByLabel('Password saat ini').fill(temporaryPassword);
    await employee.getByLabel('Password baru', { exact: true }).fill(newPassword);
    await employee.getByLabel('Konfirmasi password baru').fill(newPassword);
    await employee.locator('form button[type="submit"]').click();
    await expect(employee).toHaveURL(/\/employees$/);
    await expect(employee.getByRole('link', { name: 'Karyawan', exact: true })).toBeVisible();
  } finally {
    await employee.close();
  }
});

test('shows an error for invalid credentials', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Kode perusahaan').fill('demo');
  await page.getByLabel('Email').fill('admin@demo.test');
  await page.getByLabel('Password').fill('WrongPassword!123');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(/invalid|gagal|kredensial/i);
});

test('HR sees the matching employee name and NIP in both attendance tables', async ({ page }) => {
  const employeeA = {
    employee_id: 'fixture-employee-a',
    employee: { full_name: 'Karyawan Uji Pertama', employee_no: 'QA-101' },
  };
  const employeeB = {
    employee_id: 'fixture-employee-b',
    employee: { full_name: 'Karyawan Uji Kedua', employee_no: 'QA-202' },
  };
  const unavailable = { employee_id: 'fixture-unavailable', employee: null };
  const events = [
    { id: 'event-b', ...employeeB, type: 'OUT', occurred_at: '2026-01-07T09:30:00Z', work_location_id: 'Lokasi B' },
    { id: 'event-a', ...employeeA, type: 'IN', occurred_at: '2026-01-07T01:30:00Z', work_location_id: 'Lokasi A' },
    { id: 'event-unavailable', ...unavailable, type: 'IN', occurred_at: '2026-01-07T01:00:00Z', work_location_id: 'Lokasi C' },
  ];
  const day = {
    first_clock_in_at: '2026-01-07T01:30:00Z',
    last_clock_out_at: null,
    is_late: false,
    late_minutes: 0,
  };
  const days = [
    { id: 'day-a', ...day, ...employeeA, work_date: '2026-01-07' },
    { id: 'day-b', ...day, ...employeeB, work_date: '2026-01-06', is_late: true, late_minutes: 8 },
    { id: 'day-unavailable', ...day, employee_id: unavailable.employee_id, work_date: '2026-01-05' },
  ];
  await page.route(/\/api\/v1\/attendance\/(events|days)\?/, async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get('include_employee')).toBe('true');
    expect(url.searchParams.get('limit')).toBe('50');
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    await route.fulfill({ response, json: { data: url.pathname.endsWith('/events') ? events : days } });
  });

  await login(page, 'hr@demo.test');
  await page.getByRole('link', { name: 'Kehadiran' }).click();

  const eventRows = page.getByRole('region', { name: 'Event kehadiran' }).locator('tbody tr');
  const dayRows = page.getByRole('region', { name: 'Ringkasan harian' }).locator('tbody tr');
  await expect(eventRows).toHaveCount(3);
  await expect(dayRows).toHaveCount(3);
  await expect(eventRows.nth(0).getByRole('cell')).toHaveText([
    'Karyawan Uji Kedua (QA-202)', /2026/, 'OUT', 'Lokasi B',
  ]);
  await expect(eventRows.nth(1)).toContainText('Karyawan Uji Pertama (QA-101)');
  await expect(eventRows.nth(1)).toContainText('Lokasi A');
  await expect(eventRows.nth(2)).toContainText('Identitas karyawan tidak tersedia');
  await expect(dayRows.nth(0)).toContainText('Karyawan Uji Pertama (QA-101)');
  await expect(dayRows.nth(0)).toContainText('2026-01-07');
  await expect(dayRows.nth(1)).toContainText('Karyawan Uji Kedua (QA-202)');
  await expect(dayRows.nth(1)).toContainText('Ya (8 menit)');
  await expect(dayRows.nth(2)).toContainText('Identitas karyawan tidak tersedia');
});

test('employee submits leave and manager approves the exact request through the web UI', async ({
  browser,
  page,
}) => {
  // globalSetup reseeds the demo fixture. Dates are derived from the current
  // year (never a hardcoded year) and both days are working weekdays, so the
  // test is calendar-independent while still deterministic.
  const { start, end } = pickWorkingRange(
    new Date(Date.UTC(new Date().getUTCFullYear(), 2, 2)),
  );

  await login(page, 'employee@demo.test');
  await page.goto('/leave');
  await page.getByLabel('Jenis cuti').selectOption({ label: 'Annual Leave' });
  await page.getByLabel('Mulai', { exact: true }).fill(start);
  await page.getByLabel('Selesai', { exact: true }).fill(end);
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
