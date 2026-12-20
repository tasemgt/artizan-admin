// src/api/axiosClient.js
// Port of FLC axiosClient — adapted for Artizan admin roles.

import axios from 'axios';

export const BASE_URL = import.meta.env.VITE_API_URL ?? 'https://api.artizan.app';

const axiosClient = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Inject token from localStorage on each request
axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('artizan_admin_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Session handling. The access token lasts 15 minutes; on a 401 from the
// backend's JWT check (error.code === 'UNAUTHORIZED') we renew it once with
// the stored refresh token and retry the request. Only if that fails is the
// session over (clear it, back to login). Other 401s are business errors
// (wrong current password = INVALID_PASSWORD, wrong login =
// INVALID_CREDENTIALS) and are passed to the caller untouched. Same scheme
// as artizan-app's apiClient.ts.
const REFRESH_KEY = 'artizan_admin_refresh_token';

function endSession() {
  localStorage.removeItem('artizan_admin_token');
  localStorage.removeItem('artizan_admin_user');
  localStorage.removeItem(REFRESH_KEY);
  window.location.href = '/login';
}

let refreshing = null; // one refresh at a time, shared by parallel requests

async function refreshAccessToken() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  const user = JSON.parse(localStorage.getItem('artizan_admin_user') ?? 'null');
  if (!refreshToken || !user) throw new Error('No session to refresh');
  const path = user.role === 'super_admin' ? '/auth/admin/refresh' : '/auth/community/refresh';
  // Plain axios, not axiosClient: no interceptors, no loop.
  const { data } = await axios.post(`${BASE_URL}/api/v1${path}`, { refreshToken });
  localStorage.setItem('artizan_admin_token', data.data.token);
  localStorage.setItem(REFRESH_KEY, data.data.refreshToken);
  axiosClient.defaults.headers.common.Authorization = `Bearer ${data.data.token}`;
  return data.data.token;
}

axiosClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isSessionError = error.response?.status === 401 && error.response?.data?.error?.code === 'UNAUTHORIZED';
    if (!isSessionError) return Promise.reject(error);
    if (original?._retried) { endSession(); return Promise.reject(error); }
    try {
      refreshing = refreshing ?? refreshAccessToken().finally(() => { refreshing = null; });
      const token = await refreshing;
      original._retried = true;
      original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
      return axiosClient(original);
    } catch {
      endSession();
      return Promise.reject(error);
    }
  },
);

export default axiosClient;
