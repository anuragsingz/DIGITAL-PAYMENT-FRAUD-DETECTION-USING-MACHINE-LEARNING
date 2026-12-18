const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export function getStoredToken() {
  return localStorage.getItem('fg_token');
}

export function setStoredSession(token, user) {
  localStorage.setItem('fg_token', token);
  localStorage.setItem('fg_user', JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem('fg_token');
  localStorage.removeItem('fg_user');
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('fg_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    clearStoredSession();
    if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
      window.dispatchEvent(new CustomEvent('fg:unauthorized'));
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      (typeof data === 'object' && data?.detail) ||
      (typeof data === 'string' && data) ||
      `Request failed (${response.status})`;
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
  }

  return data;
}

export const api = {
  health: () => request('/api/health'),

  // Auth
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (full_name, email, password) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password }),
    }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),

  // Dashboard & Analytics
  getDashboardStats: () => request('/api/dashboard/stats'),
  getFraudAnalytics: () => request('/api/analytics/fraud'),
  getModelMetrics: () => request('/api/model/metrics'),

  // Prediction
  predictTransaction: (payload) =>
    request('/api/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictBatch: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/api/predict/batch', {
      method: 'POST',
      body: formData,
    });
  },

  // Transactions
  getTransactions: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/api/transactions?${qs.toString()}`);
  },
  getTransactionDetail: (id) => request(`/api/transactions/${id}`),

  // Admin
  getAdminUsers: () => request('/api/admin/users'),
  updateAdminUser: (userId, payload) =>
    request(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAdminAlerts: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/api/admin/alerts?${qs.toString()}`);
  },
  updateAdminAlert: (alertId, alert_status) =>
    request(`/api/admin/alerts/${alertId}`, {
      method: 'PATCH',
      body: JSON.stringify({ alert_status }),
    }),
  getAdminLogs: (limit = 50) => request(`/api/admin/logs?limit=${limit}`),
};
