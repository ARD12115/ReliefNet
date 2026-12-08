import axios from 'axios';

let refreshPromise = null;

const serverBase = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const api = axios.create({
  baseURL: serverBase,
  headers: {
    'Content-Type': 'application/json'
  },
  withCredentials: true,
  timeout: 15000
});

// Request interceptor for auth
api.interceptors.request.use(
  (config) => {
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Retry once on pure network errors (no response) before giving up
    if (!error.response && originalRequest && !originalRequest._networkRetry) {
      originalRequest._networkRetry = true;
      await new Promise((r) => setTimeout(r, 800));
      return api(originalRequest);
    }

    const isAuthEndpoint = /\/auth\/(login|register|refresh|logout)$/.test(originalRequest?.url || '');
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !originalRequest._skipAuthRefresh && !isAuthEndpoint) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = (async () => {
            const { data } = await api.post('/auth/refresh', {}, { _skipAuthRefresh: true });
            const { accessToken } = data?.data || {};
            if (!accessToken) throw new Error('Session refresh failed');
            const meResponse = await api.get('/auth/me', {
              headers: { Authorization: `Bearer ${accessToken}` },
              _skipAuthRefresh: true
            });
            const user = meResponse.data?.data?.user;
            if (!user) throw new Error('Unable to restore the user profile');
            return { accessToken, user };
          })().finally(() => { refreshPromise = null; });
        }
        const { accessToken, user } = await refreshPromise;
        api.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reliefnet:auth-refreshed', { detail: { user, accessToken } }));
        }
        return api(originalRequest);
      } catch (refreshError) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reliefnet:auth-expired'));
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

