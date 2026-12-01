// Small API client shared by the screens of this app.
// The backend sets its session cookies (HTTP-only). Every request sends them with credentials,
// and a 401 triggers one refresh, then one retry (D-131).

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
export const CLINIC_ID = process.env.NEXT_PUBLIC_CLINIC_ID ?? '';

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
  refreshing ??= fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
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
      headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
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

// Sends a multipart form (for example a file upload). Same session and refresh rules as apiFetch.
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  const send = () =>
    fetch(`${API_URL}${path}`, { method: 'POST', credentials: 'include', body: form });

  let res = await send();
  if (res.status === 401 && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  return (await res.json()) as T;
}

// Fetches a file (for example a PDF) with the same session and refresh rules, and returns it as a Blob.
export async function apiBlob(path: string): Promise<Blob> {
  const send = () => fetch(`${API_URL}${path}`, { credentials: 'include' });

  let res = await send();
  if (res.status === 401 && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  return res.blob();
}
