const BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '';
const TOKEN_KEY = 'intervuai.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const token = tokenStore.get();

  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running on port 5000?', 0);
  }

  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401) tokenStore.clear();
    throw new ApiError(payload?.error?.message || `Request failed (${res.status})`, res.status, payload?.error?.details);
  }

  return payload.data;
}

export const api = {
  health: () => request('/health'),

  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  updateProfile: (body) => request('/auth/me', { method: 'PATCH', body }),

  roles: () => request('/roles'),

  createSession: (body) => request('/sessions', { method: 'POST', body }),
  getSession: (id) => request(`/sessions/${id}`),
  listSessions: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== '' && value !== null)
    ).toString();
    return request(`/sessions${query ? `?${query}` : ''}`);
  },
  stats: () => request('/sessions/stats'),
  submitAnswer: (id, body) => request(`/sessions/${id}/answers`, { method: 'POST', body }),
  finishSession: (id) => request(`/sessions/${id}/finish`, { method: 'POST' }),
  practiceAgain: (id, body = {}) => request(`/sessions/${id}/practice-again`, { method: 'POST', body }),
  deleteSession: (id) => request(`/sessions/${id}`, { method: 'DELETE' }),
};
