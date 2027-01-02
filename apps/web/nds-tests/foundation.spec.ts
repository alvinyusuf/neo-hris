import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/nds-playground");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sistem Desain Neora");
});

test("Primary actions preserve contrast through hover and press", async ({ page }) => {
  const save = page.getByRole("button", { name: "Simpan", exact: true });
  await expect(save).toHaveCSS("color", "rgb(255, 255, 255)");
  await save.hover();
  await expect(save).toHaveCSS("background-color", "rgb(7, 43, 181)");
  await page.mouse.down();
  await expect(save).toHaveCSS("background-color", "rgb(6, 37, 148)");
  await page.mouse.up();
  const selected = page.getByRole("button", { name: "Simulasikan proses" });
  await expect(selected).toHaveCSS("background-color", "rgb(238, 242, 255)");
  await expect(selected).toHaveCSS("color", "rgb(8, 50, 206)");
});

test("Dashboard reserves brand color for the current navigation item", async ({ page }) => {
  await page.route("**/auth/refresh", route => route.fulfill({ json: { access_token: "fixture" } }));
  await page.route("**/auth/me", route => route.fulfill({ json: {
    role: "Demo", employee: null, must_change_password: false,
    permissions: ["dashboard:read:tenant", "employee:read:own"],
  } }));
  await page.route("**/dashboard/summary", route => route.fulfill({ json: {
    employee_count: 12, present_today: 9, late_today: 1, pending_leave_requests: 2,
  } }));
  await page.goto("/dashboard");
  const current = page.locator('nav [aria-current="page"]');
  await current.hover();
  await expect(current).toHaveCSS("background-color", "rgb(238, 242, 255)");
  await expect(current).toHaveCSS("border-inline-start-color", "rgb(8, 50, 206)");
  await expect(current.locator("svg")).toHaveCSS("color", "rgb(8, 50, 206)");
  await expect(page.locator("nav a:not([aria-current]) svg")).toHaveCSS("color", "rgb(71, 85, 105)");
  await expect(page.locator("dd").first()).toHaveCSS("color", "rgb(17, 24, 39)");
});

test("Button uses native keyboard activation, focus, and pending semantics", async ({ page }) => {
  const save = page.getByRole("button", { name: "Simpan", exact: true });
  const retry = page.getByRole("button", { name: "Coba lagi", exact: true });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Ulangi simulasi" })).toBeFocused();

  await save.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByLabel("Nomor karyawan")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(save).toBeFocused();
  await expect(save).toHaveCSS("outline-color", "rgb(86, 114, 228)");
  await expect(save).toHaveCSS("outline-width", "2px");
  await save.press("Space");
  await save.press("Enter");
  await expect(page.getByText("Simpan ditekan 2 kali.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tambah draf" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Nonaktif" })).toBeDisabled();
  const send = page.getByRole("button", { name: "Kirim draf" });
  await expect(send).toBeDisabled();
  await expect(send).toHaveAttribute("aria-busy", "true");
  await expect(send).toHaveCSS("opacity", "1");
  await expect(send).toHaveCSS("background-color", "rgb(8, 50, 206)");
  await expect(page.getByRole("status").filter({ hasText: "Sedang mengirim draf" })).toHaveCount(1);
  await page.getByRole("button", { name: "Simulasikan proses" }).click();
  await expect(send).toBeEnabled();
});

test("Text Field exposes label, helper, error, editable and unavailable states", async ({ page }) => {
  const name = page.getByRole("textbox", { name: "Nama lengkap" });
  await expect(name).toHaveAccessibleDescription("Gunakan nama sesuai dokumen.");
  await name.fill("Karyawan Demo");
  await expect(name).toHaveValue("Karyawan Demo");
  const email = page.getByRole("textbox", { name: "Email kerja" });
  await expect(email).toHaveAccessibleDescription("Masukkan alamat email yang lengkap.");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveCSS("border-top-color", "rgb(185, 28, 28)");
  const employeeNumber = page.getByLabel("Nomor karyawan");
  await expect(employeeNumber).toHaveValue("DEMO-001");
  await expect(employeeNumber).toBeEnabled();
  await expect(employeeNumber).not.toBeEditable();
  await expect(page.getByLabel("Departemen")).toBeDisabled();
});

test("Metric Card retains metric semantics, updates status and preserves a zero value", async ({ page }) => {
  await expect(page.getByRole("term").filter({ hasText: "Jumlah karyawan" })).toHaveCount(1);
  await expect(page.getByText("128", { exact: true })).toHaveCSS("font-variant-numeric", "tabular-nums");
  await expect(page.getByRole("status").filter({ hasText: "Memuat ringkasan…" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Belum ada data." })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Ringkasan gagal dimuat." })).toBeVisible();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^0$/ })).toBeVisible();
});

test("NDS loads Inter, reflows at 320 px and at double text size, and reduces motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 850 });
  const fontLoaded = await page.evaluate(async () => {
    const faces = await document.fonts.load('600 16px "Neora Inter"');
    return faces.some(face => face.status === "loaded");
  });
  expect(fontLoaded).toBe(true);
  const send = page.getByRole("button", { name: "Kirim draf" });
  await expect(send.locator('[aria-hidden="true"]')).toHaveCSS("animation-name", "none");
  expect((await send.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(page.getByRole("button", { name: "Simulasikan proses" })).toBeVisible();
});

test("public product entry points render independently of the NDS playground", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("textbox").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sistem Desain Neora" })).toHaveCount(0);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).not.toContain("Neora Inter");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("captures desktop and narrow founder review evidence", async ({ page }, info) => {
  await page.evaluate(() => document.fonts.ready);
  const options = {
    fullPage: true,
    animations: "disabled",
    style: "nextjs-portal { visibility: hidden; }",
  } as const;
  await page.screenshot({ ...options, path: info.outputPath("desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ ...options, path: info.outputPath("narrow.png") });
});
