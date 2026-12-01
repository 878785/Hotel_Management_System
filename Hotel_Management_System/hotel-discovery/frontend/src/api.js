// API helper with JWT — API base configurable via VITE_API_URL (Vercel) or '' (local dev proxy)
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const API = BASE + '/api';

// Prefix relative asset paths (e.g. /uploads/...) with the API origin in production
export function assetUrl(u) {
  if (!u) return u;
  if (/^(https?:)?\/\//.test(u) || u.startsWith('data:')) return u;
  return BASE + u;
}

export function getToken() {
  return localStorage.getItem('token');
}
export function setAuth(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}
export function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}
export function getUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
}

async function request(path, { method = 'GET', body, formData, auth = true } = {}) {
  const headers = {};
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, {
    method,
    headers,
    body: formData ? formData : body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
  postForm: (p, formData) => request(p, { method: 'POST', formData }),
};

// Public hotel image fallback
export const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="100%" height="100%" fill="#e2e8f0"/><text x="50%" y="50%" font-size="40" fill="#94a3b8" text-anchor="middle" dominant-baseline="middle">🏨 No photo</text></svg>`
  );
