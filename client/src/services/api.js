import axios from 'axios';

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
    if (!error.response && !originalRequest._networkRetry) {
      originalRequest._networkRetry = true;
      await new Promise((r) => setTimeout(r, 800));
      return api(originalRequest);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Refresh the access token via the backend /auth/refresh endpoint
        const base = serverBase.replace(/\/api$/, '');
        const refreshRes = await axios.post(`${base}/auth/refresh`, {}, { withCredentials: true });
        if (refreshRes.data?.success && refreshRes.data?.data?.accessToken) {
          const accessToken = refreshRes.data.data.accessToken;
          const authData = JSON.parse(localStorage.getItem('reliefnet-auth'));
          if (authData) {
            authData.state.accessToken = accessToken;
            localStorage.setItem('reliefnet-auth', JSON.stringify(authData));
          }
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, clear auth and redirect to login
        localStorage.removeItem('reliefnet-auth');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;