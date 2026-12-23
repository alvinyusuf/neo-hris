export type Principal = {
  user_id: string;
  tenant_id: string;
  role: string;
  permissions: string[];
  employee: { id: string; employee_no: string; full_name: string } | null;
  must_change_password: boolean;
};

let accessToken: string | null = null;
let principal: Principal | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getPrincipal(): Principal | null {
  return principal;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
  emit();
}

export function setPrincipal(value: Principal | null): void {
  principal = value;
  emit();
}

export function clearSession(): void {
  accessToken = null;
  principal = null;
  emit();
}
