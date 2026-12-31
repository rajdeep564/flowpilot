import axios from 'axios';
import { API_URL } from '@/config/constants';

const api = axios.create({ baseURL: API_URL, withCredentials: true });

// Kept in memory only. The refresh token is in an httpOnly cookie that
// JavaScript cannot read.
let accessToken = null;
let refreshRequest = null;
let onSessionExpired = () => {};

export const setAccessToken = (token) => {
  accessToken = token;
};

export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
};

async function requestNewSession() {
  const { data } = await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
  accessToken = data.accessToken;
  return data.user;
}

// Each refresh token works once, so only one refresh may run at a time.
// refreshRequest covers this tab and navigator.locks covers other open tabs.
export function refreshSession() {
  refreshRequest ??= (
    navigator.locks
      ? navigator.locks.request('flowpilot-refresh', requestNewSession)
      : requestNewSession()
  ).finally(() => {
    refreshRequest = null;
  });
  return refreshRequest;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// When the access token expires, get a new one and repeat the request once.
api.interceptors.response.use(null, async (error) => {
  const { config, response } = error;
  if (response?.status !== 401 || !accessToken || config.isRetry) throw error;
  try {
    await refreshSession();
  } catch (refreshError) {
    if (refreshError.response?.status === 401) {
      accessToken = null;
      onSessionExpired();
    }
    throw refreshError;
  }
  return api({ ...config, isRetry: true });
});

export default api;
