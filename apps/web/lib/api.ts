import {
  clearSession,
  getAccessToken,
  getPrincipal,
  setAccessToken,
  setPrincipal,
  type Principal,
} from "./session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const TRANSPORT = { "X-Auth-Transport": "web" } as const;

export type ApiProblem = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  errors?: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly problem: ApiProblem;

  constructor(status: number, problem: ApiProblem) {
    super(problem.detail ?? problem.title ?? `Permintaan gagal (${status}).`);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }

  get code(): string | undefined {
    return this.problem.code;
  }
}

export function isRefreshUnavailable(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 503 &&
    error.code === "AUTH_REFRESH_UNAVAILABLE";
}

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const match = document.cookie.split("; ").find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

async function readProblem(response: Response): Promise<ApiProblem> {
  const text = await response.text();
  if (!text) {
    return { status: response.status };
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object") {
      return { status: response.status, ...(parsed as ApiProblem) };
    }
  } catch {
    // Non-JSON body: keep a generic problem without echoing the body.
  }
  return { status: response.status };
}

async function rawFetch(path: string, init: RequestInit): Promise<Response> {
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_API_URL belum dikonfigurasi.");
  }
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  for (const [name, value] of Object.entries(TRANSPORT)) {
    if (!headers.has(name)) {
      headers.set(name, value);
    }
  }
  const token = getAccessToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(`${API_URL}${path}`, { ...init, headers, credentials: "include" });
}

let refreshPromise: Promise<string | null> | null = null;

/** Single-flight refresh; never retries in a loop. */
export function refreshSession(): Promise<string | null> {
  refreshPromise ??= (async () => {
    try {
      const csrf = readCookie("csrf_token");
      const headers: Record<string, string> = { ...TRANSPORT, "Content-Type": "application/json" };
      if (csrf) {
        headers["X-CSRF-Token"] = csrf;
      }
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers,
        body: "{}",
      });
      if (!response.ok) {
        if (response.status === 503) {
          throw new ApiError(response.status, await readProblem(response));
        }
        clearSession();
        return null;
      }
      const body = (await response.json()) as { access_token: string };
      setAccessToken(body.access_token);
      return body.access_token;
    } catch (error) {
      if (isRefreshUnavailable(error)) {
        throw error;
      }
      clearSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  options: { retryOnExpiry?: boolean } = {},
): Promise<T> {
  let response = await rawFetch(path, init);
  if (response.status === 401 && options.retryOnExpiry !== false) {
    const problem = await readProblem(response.clone());
    if (problem.code === "AUTH_TOKEN_EXPIRED") {
      const token = await refreshSession();
      if (token) {
        response = await rawFetch(path, init);
      }
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, await readProblem(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function login(input: {
  company_code: string;
  email: string;
  password: string;
}): Promise<{ must_change_password: boolean }> {
  const response = await rawFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new ApiError(response.status, await readProblem(response));
  }
  const body = (await response.json()) as {
    access_token: string;
    must_change_password: boolean;
  };
  setAccessToken(body.access_token);
  return { must_change_password: body.must_change_password };
}

export async function fetchMe(): Promise<Principal> {
  let me: Principal;
  try {
    me = await apiFetch<Principal>("/auth/me");
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 403 ||
      error.code !== "AUTH_PASSWORD_CHANGE_REQUIRED") {
      throw error;
    }
    // The API withholds the profile until the temporary password is replaced.
    me = {
      user_id: "",
      tenant_id: "",
      role: "",
      permissions: [],
      employee: null,
      must_change_password: true,
    };
  }
  setPrincipal(me);
  return me;
}

export async function bootstrapSession(): Promise<Principal | null> {
  const current = getPrincipal();
  if (current) {
    return current;
  }
  const token = getAccessToken() ?? (await refreshSession());
  if (!token) {
    return null;
  }
  try {
    return await fetchMe();
  } catch (error) {
    if (isRefreshUnavailable(error)) {
      throw error;
    }
    clearSession();
    return null;
  }
}

export async function logout(): Promise<void> {
  const csrf = readCookie("csrf_token");
  await apiFetch<void>("/auth/logout", {
    method: "POST",
    headers: csrf ? { "X-CSRF-Token": csrf } : undefined,
  });
  clearSession();
}

export async function changePassword(input: {
  current_password: string;
  new_password: string;
}): Promise<void> {
  await apiFetch<void>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
