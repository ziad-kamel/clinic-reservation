// Small API client shared by the screens of this app.
// The backend sets its session cookies (HTTP-only). Every request sends them with credentials,
// and a 401 triggers one refresh, then one retry (D-131).
// Each request also names its session type, so this app's cookies stay apart from the other app's (D-181).

// On a phone or another laptop on the Wi-Fi, "localhost" means that device itself. When the page was opened
// from another host and the configured API address is localhost, call the API on the page's own host instead.
function resolveApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
  if (typeof window === 'undefined') return configured;
  const localHosts = ['localhost', '127.0.0.1'];
  const api = new URL(configured);
  if (!localHosts.includes(api.hostname) || localHosts.includes(window.location.hostname))
    return configured;
  api.hostname = window.location.hostname;
  return api.toString().replace(/\/$/, '');
}

export const API_URL = resolveApiUrl();
export const CLINIC_ID = process.env.NEXT_PUBLIC_CLINIC_ID ?? '';

const SESSION_HEADERS = { 'X-Session-Type': 'patient' };

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

// These routes must not trigger a refresh: a 401 there means "wrong credentials" or "no session".
const NO_REFRESH = ['/auth/patients/login', '/auth/staff/login', '/auth/refresh', '/auth/logout'];

// Shared by concurrent requests, so a burst of 401s causes only one refresh call.
let refreshing: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include', headers: SESSION_HEADERS })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function apiFetch<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const send = () =>
    fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      credentials: 'include',
      headers: {
        ...SESSION_HEADERS,
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });

  let res = await send();
  if (res.status === 401 && !NO_REFRESH.includes(path) && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

// Fetches a file (for example a PDF) with the same session and refresh rules, and returns it as a Blob.
export async function apiBlob(path: string): Promise<Blob> {
  const send = () => fetch(`${API_URL}${path}`, { credentials: 'include', headers: SESSION_HEADERS });

  let res = await send();
  if (res.status === 401 && !NO_REFRESH.includes(path) && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  return res.blob();
}
