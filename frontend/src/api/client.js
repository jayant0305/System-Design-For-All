const BASE = import.meta.env.VITE_API_BASE_URL || '/api';

let accessToken = null;
export const setAccessToken = (token) => { accessToken = token; };
export const getAccessToken = () => accessToken;

let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };

async function rawRequest(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  return res;
}

export async function api(path, options = {}) {
  let res = await rawRequest(path, options);

  // one silent refresh-and-retry on 401 (skip for auth endpoints themselves)
  if (res.status === 401 && !path.startsWith('/auth/')) {
    const refreshed = await rawRequest('/auth/refresh', { method: 'POST' });
    if (refreshed.ok) {
      const data = await refreshed.json();
      setAccessToken(data.access_token);
      res = await rawRequest(path, options);
    } else {
      setAccessToken(null);
      onSessionExpired();
    }
  }

  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail || detail; } catch { /* not json */ }
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return res.json();
}
