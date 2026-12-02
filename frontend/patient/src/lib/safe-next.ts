/**
 * Where to go after signing in or signing up. Only a path on this site is allowed (starts with a single "/"),
 * so the link cannot send a visitor to another website.
 */
export function safeNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  return value;
}

/** The "next" value from the current address, read in the browser only. */
export function nextFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  return safeNext(new URLSearchParams(window.location.search).get('next'));
}
