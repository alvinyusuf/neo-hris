import { expect, test } from "@playwright/test";

test("Leave calendar crosses leap day by keyboard and preserves native ISO form values", async ({ page }) => {
  await page.route("**/auth/refresh", route => route.fulfill({ json: { access_token: "fixture" } }));
  await page.route("**/auth/me", route => route.fulfill({ json: {
    role: "Demo", employee: null, must_change_password: false, permissions: ["leave_request:read:own"],
  } }));
  await page.route(/\/leave\/(types|balances|requests)(\?.*)?$/, route => route.fulfill({ json: { data: [] } }));
  await page.goto("/leave");

  const start = page.getByLabel("Mulai", { exact: true });
  const end = page.getByLabel("Selesai", { exact: true });
  const open = page.getByRole("button", { name: "Buka kalender tanggal mulai", exact: true });
  const calendar = page.getByRole("dialog");
  const selected = calendar.getByRole("button", { pressed: true });
  await expect(start).toHaveAttribute("type", "date");
  await start.fill("2028-02-29");
  await end.fill("2028-03-02");

  await open.press("Enter");
  await expect(selected).toHaveText("29");
  await expect(selected).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(calendar.locator("button:focus")).toHaveText("1");
  await expect(start).toHaveValue("2028-02-29");
  await page.keyboard.press("Enter");
  await expect(calendar).toBeHidden();
  await expect(start).toHaveValue("2028-03-01");

  await open.click();
  await expect(selected).toHaveText("1");
  await page.keyboard.press("ArrowRight");
  await expect(calendar.locator("button:focus")).toHaveText("2");
  await page.keyboard.press("Escape");
  await expect(calendar).toBeHidden();
  await expect(open).toBeFocused();
  const values = await page.getByRole("form", { name: "Ajukan cuti" }).evaluate(form =>
    Object.fromEntries(new FormData(form as HTMLFormElement)),
  );
  expect(values).toMatchObject({ start_date: "2028-03-01", end_date: "2028-03-02" });
});
