import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// Authentication responses and browser storage contain synthetic credentials.
test.use({ trace: 'off' });

const refreshPath = '**/api/v1/auth/refresh';

async function login(page: Page): Promise<string> {
  await page.goto('/login');
  await page.getByLabel('Kode perusahaan').fill('demo');
  await page.getByLabel('Email').fill('admin@demo.test');
  await page.getByLabel('Password').fill('DemoPassword!123');
  const loginResponse = page.waitForResponse('**/api/v1/auth/login');
  await page.getByRole('button', { name: 'Masuk' }).click();
  const response = await loginResponse;
  await expect(page.getByRole('heading', { name: 'Karyawan', exact: true })).toBeVisible();
  return response.url().replace(/\/login$/, '/refresh');
}

function refresh(page: Page, url: string) {
  return page.evaluate(async (endpoint) => {
    const csrf = document.cookie.split('; ').find((cookie) => cookie.startsWith('csrf_token='));
    if (!csrf) throw new Error('Missing CSRF cookie in browser fixture.');
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Transport': 'web',
        'X-CSRF-Token': decodeURIComponent(csrf.slice('csrf_token='.length)),
      },
      body: '{}',
    });
    const body = await response.json() as { access_token?: string; refresh_token?: string };
    return {
      status: response.status,
      accessToken: body.access_token,
      refreshTokenInBody: Object.hasOwn(body, 'refresh_token'),
    };
  }, url);
}

async function retainNextRefresh(page: Page, request: APIRequestContext) {
  const gate = Promise.withResolvers<void>();
  const committed = Promise.withResolvers<number>();

  await page.route(refreshPath, async (route) => {
    // The isolated request context prevents Set-Cookie reaching the browser
    // before the held response is fulfilled.
    try {
      const original = route.request();
      const browserHeaders = await original.allHeaders();
      const headers: Record<string, string> = {};
      for (const name of ['cookie', 'origin', 'x-csrf-token', 'x-auth-transport', 'content-type']) {
        const value = browserHeaders[name];
        if (!value) throw new Error(`Browser refresh is missing the ${name} header.`);
        headers[name] = value;
      }
      const response = await request.post(original.url(), {
        headers,
        data: original.postData() ?? '{}',
      });
      committed.resolve(response.status());
      await gate.promise;
      await route.fulfill({ response });
    } catch (error) {
      committed.reject(error);
      await route.abort();
    }
  }, { times: 1 });
  return { committed: committed.promise, release: () => gate.resolve() };
}

test('late HttpOnly refresh response recovers the newer successor within grace', async ({
  page, request, context,
}) => {
  const refreshUrl = await login(page);
  const readCookie = async () => {
    const cookie = (await context.cookies(refreshUrl)).find(({ name }) => name === 'refresh_token');
    expect(cookie?.httpOnly).toBe(true);
    if (!cookie) throw new Error('Missing HttpOnly refresh cookie.');
    return cookie;
  };

  const initial = await readCookie();
  const heldResponse = await retainNextRefresh(page, request);
  const held = refresh(page, refreshUrl);
  let advanced: Awaited<ReturnType<typeof readCookie>>;
  let immediate: Awaited<ReturnType<typeof readCookie>>;
  try {
    expect(await heldResponse.committed).toBe(200);
    expect((await readCookie()).value === initial.value).toBe(true);

    const retry = await refresh(page, refreshUrl);
    expect(retry.status).toBe(200);
    expect(retry.refreshTokenInBody).toBe(false);
    immediate = await readCookie();
    expect(immediate.value !== initial.value).toBe(true);

    const next = await refresh(page, refreshUrl);
    expect(next.status).toBe(200);
    advanced = await readCookie();
    expect(advanced.value !== immediate.value).toBe(true);
  } finally {
    heldResponse.release();
    await held;
  }

  const late = await held;
  expect(late.status).toBe(200);
  expect(late.refreshTokenInBody).toBe(false);
  expect((await readCookie()).value === immediate.value).toBe(true);

  const recovered = await refresh(page, refreshUrl);
  expect(recovered.status).toBe(200);
  expect(recovered.refreshTokenInBody).toBe(false);
  expect((await readCookie()).value === advanced.value).toBe(true);

  const meUrl = refreshUrl.replace(/\/refresh$/, '/me');
  const principalStatus = (token: string | undefined) =>
    page.evaluate(async ({ url, accessToken }) => {
      if (!accessToken) throw new Error('Missing access token in browser fixture.');
      return (await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}`, 'X-Auth-Transport': 'web' },
        credentials: 'include',
      })).status;
    }, { url: meUrl, accessToken: token });
  expect(await principalStatus(recovered.accessToken)).toBe(200);
  // Fetch from another tab so the logout navigation cannot cancel this response.
  const otherTab = await context.newPage();
  await otherTab.goto('/login');
  const secondTabGate = await retainNextRefresh(otherTab, request);
  const inFlight = refresh(otherTab, refreshUrl);
  try {
    expect(await secondTabGate.committed).toBe(200);
    const logoutPath = '**/api/v1/auth/logout';
    await page.route(logoutPath, async (route) => {
      await route.fulfill({
        status: 401,
        headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
        },
        json: { status: 401, code: 'AUTH_TOKEN_EXPIRED' },
      });
    }, { times: 1 });
    const expired = page.waitForResponse((response) =>
      response.url().endsWith('/auth/logout') && response.status() === 401);
    const logoutResponse = page.waitForResponse((response) =>
      response.url().endsWith('/auth/logout') && response.status() === 204);
    await page.getByRole('button', { name: 'Keluar' }).click();
    await expired;
    expect((await logoutResponse).status()).toBe(204);
    await expect(page).toHaveURL(/\/login/);
    // Batch 3C.2 F1: assert the cleared jar here, inside the gate, where logout-clear is deterministic.
    // After release, the held 200 legitimately re-applies same-value csrf_token + revoked refresh cookie
    // (accepted 3C.1c resurrection); the server-side revocation assertions after the finally remain the evidence.
    expect((await context.cookies(refreshUrl)).some(({ name }) => name === 'csrf_token')).toBe(false);
  } finally {
    secondTabGate.release();
    await inFlight;
  }
  expect(await principalStatus((await inFlight).accessToken)).toBe(401);
  expect(await principalStatus(late.accessToken)).toBe(401);
  expect(await principalStatus(recovered.accessToken)).toBe(401);
});

test('temporary refresh outage keeps the cookie and waits for a manual restore', async ({
  page, context,
}) => {
  const url = await login(page);
  const cookieValue = async () =>
    (await context.cookies(url)).find(({ name }) => name === 'refresh_token')?.value;
  const original = await cookieValue();
  expect(Boolean(original)).toBe(true);

  let refreshCalls = 0;
  await page.route(refreshPath, async (route) => {
    refreshCalls += 1;
    if (refreshCalls > 1) {
      await route.continue();
      return;
    }
    const origin = new URL(page.url()).origin;
    await route.fulfill({
      status: 503,
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
      },
      json: { status: 503, code: 'AUTH_REFRESH_UNAVAILABLE' },
    });
  });

  await page.reload();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Layanan sesi sementara tidak tersedia.');
  await expect(page).toHaveURL(/\/employees/);
  expect(refreshCalls).toBe(1);
  expect((await cookieValue()) === original).toBe(true);

  await page.getByRole('button', { name: 'Coba pulihkan sesi' }).click();
  await expect(page.getByRole('heading', { name: 'Karyawan', exact: true })).toBeVisible();
  expect(refreshCalls).toBe(2);
});
