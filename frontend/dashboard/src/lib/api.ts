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

const SESSION_HEADERS = { 'X-Session-Type': 'staff' };

// A chef-admin picks a role to view as (ziad, 30 Dec). The choice is kept in this browser and sent on every request.
export const VIEW_AS_STORAGE_KEY = 'clinic.viewAs';

function viewAsHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const role = window.localStorage.getItem(VIEW_AS_STORAGE_KEY);
  return role ? { 'X-View-As-Role': role } : {};
}

export class ApiError extends Error {
  /** The message the API sent in its error body, when it sent one (for example a rule the form broke). */
  readonly serverMessage?: string;

  constructor(
    readonly status: number,
    serverMessage?: string,
  ) {
    super(`Request failed with status ${status}`);
    this.name = 'ApiError';
    this.serverMessage = serverMessage;
  }
}

// Reads the message from a Nest error body: { message: string } or { message: string[] }. Never throws.
async function serverMessageOf(res: Response): Promise<string | undefined> {
  try {
    const body = (await res.json()) as { message?: unknown };
    if (typeof body.message === 'string') return body.message;
    if (Array.isArray(body.message)) return body.message.join(' ');
  } catch {
    // No JSON body: the status alone is what we have.
  }
  return undefined;
}

// These routes must not trigger a refresh: a 401 there means "wrong credentials" or "no session".
const NO_REFRESH = ['/auth/patients/login', '/auth/staff/login', '/auth/refresh', '/auth/logout'];

// Shared by concurrent requests, so a burst of 401s causes only one refresh call.
let refreshing: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: SESSION_HEADERS,
  })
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
        ...viewAsHeaders(),
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });

  let res = await send();
  if (res.status === 401 && !NO_REFRESH.includes(path) && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status, await serverMessageOf(res));
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

// Sends a multipart form (for example a file upload). Same session and refresh rules as apiFetch.
export async function apiUpload<T>(
  path: string,
  form: FormData,
  method: 'POST' | 'PUT' = 'POST',
): Promise<T> {
  const send = () =>
    fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include',
      headers: SESSION_HEADERS,
      body: form,
    });

  let res = await send();
  if (res.status === 401 && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status, await serverMessageOf(res));
  }
  return (await res.json()) as T;
}

// Fetches a file (for example a PDF) with the same session and refresh rules, and returns it as a Blob.
export async function apiBlob(path: string): Promise<Blob> {
  const send = () =>
    fetch(`${API_URL}${path}`, { credentials: 'include', headers: SESSION_HEADERS });

  let res = await send();
  if (res.status === 401 && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status);
  }
  return res.blob();
}

// Downloads a file the API sends as an attachment (card 7.4). Same session and refresh rules as apiFetch.
export async function apiDownload(path: string, fallbackName: string): Promise<void> {
  const send = () =>
    fetch(`${API_URL}${path}`, { credentials: 'include', headers: SESSION_HEADERS });
  let res = await send();
  if (res.status === 401 && (await refreshSession())) {
    res = await send();
  }
  if (!res.ok) {
    throw new ApiError(res.status, await serverMessageOf(res));
  }
  const named = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '');
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = named?.[1] ?? fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Opens a report's print view in a new window and starts the print dialog, so the user can save it as PDF (D-201).
// The window opens at once, inside the click, so the browser does not block it as a pop-up.
export async function apiPrint(path: string): Promise<void> {
  const win = window.open('', '_blank');
  const send = () =>
    fetch(`${API_URL}${path}`, { credentials: 'include', headers: SESSION_HEADERS });
  try {
    let res = await send();
    if (res.status === 401 && (await refreshSession())) {
      res = await send();
    }
    if (!res.ok) {
      throw new ApiError(res.status, await serverMessageOf(res));
    }
    const html = await res.text();
    if (!win) {
      throw new Error('The print window was blocked.');
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    await win.document.fonts?.ready.catch(() => undefined);
    win.focus();
    win.print();
  } catch (error) {
    win?.close();
    throw error;
  }
}
