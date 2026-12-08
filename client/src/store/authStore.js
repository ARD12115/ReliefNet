import { create } from 'zustand';
import api from '../services/api';
import React from 'react';

let sessionRestorePromise = null;

export const useAuthStore = create(
  (set, get) => ({
    user: null,
    accessToken: null,
    isAuthenticated: false,
    isLoading: false,

    setAuth: (user, accessToken) => {
      set({ user, accessToken, isAuthenticated: true });
      if (accessToken) {
        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
      }
    },

    clearAuth: () => {
      set({ user: null, accessToken: null, isAuthenticated: false });
      delete api.defaults.headers.common['Authorization'];
    },

    setLoading: (isLoading) => set({ isLoading }),

    updateUser: (userData) => set((state) => ({
      user: state.user ? { ...state.user, ...userData } : null
    })),

    login: async (email, password) => {
      set({ isLoading: true });
      try {
        const response = await api.post('/auth/login', { email, password });
        const { data: loginData } = response;
        if (loginData.success && loginData.data) {
          get().setAuth(loginData.data.user, loginData.data.accessToken);
          return { success: true };
        }
        throw new Error(loginData?.message || 'Login failed');
      } catch (error) {
        return { success: false, error: error.message || 'Login failed' };
      } finally {
        set({ isLoading: false });
      }
    },

    register: async (userData) => {
      const { name, email, password, role, campId, phone } = userData;
      set({ isLoading: true });
      try {
        const response = await api.post('/auth/register', {
          name, email, password, role, campId, phone
        });
        const { data: loginData } = response;
        if (loginData.success && loginData.data) {
          get().setAuth(loginData.data.user, loginData.data.accessToken);
          return { success: true };
        }
        throw new Error(loginData?.message || 'Registration failed');
      } catch (error) {
        return { success: false, error: error.message || 'Registration failed' };
      } finally {
        set({ isLoading: false });
      }
    },

    logout: async () => {
      try {
        await api.post('/auth/logout', {}, {
          headers: get().accessToken ? { Authorization: `Bearer ${get().accessToken}` } : {}
        });
      } catch {
        // Clear local state even if the server cannot be reached.
      } finally {
        get().clearAuth();
      }
    },

    refreshToken: async () => {
      try {
        const response = await api.post('/auth/refresh');
        const { data: loginData } = response;
        const accessToken = loginData?.data?.accessToken;
        if (loginData.success && accessToken) {
          api.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
          const meResponse = await api.get('/auth/me', {
            headers: { Authorization: `Bearer ${accessToken}` },
            _skipAuthRefresh: true
          });
          get().setAuth(meResponse.data.data.user, accessToken);
          return true;
        }
        return false;
      } catch (error) {
        get().clearAuth();
        return false;
      }
    },

    fetchMe: async () => {
      const { accessToken } = get();
      if (!accessToken) {
        get().clearAuth();
        return false;
      }

      try {
        const response = await api.get('/auth/me');
        set({ user: response.data.data.user, isAuthenticated: true });
        return true;
      } catch (error) {
        get().clearAuth();
        return false;
      }
    }
  })
);

export const AuthProvider = ({ children }) => {
  React.useEffect(() => {
    const onAuthRefreshed = (event) => {
      const { user, accessToken } = event.detail || {};
      if (user && accessToken) useAuthStore.getState().setAuth(user, accessToken);
    };
    const onAuthExpired = () => useAuthStore.getState().clearAuth();
    window.addEventListener('reliefnet:auth-refreshed', onAuthRefreshed);
    window.addEventListener('reliefnet:auth-expired', onAuthExpired);

    const restoreSession = async () => {
      useAuthStore.getState().setLoading(true);
      try {
        const { accessToken, fetchMe, refreshToken } = useAuthStore.getState();
        if (!accessToken || !(await fetchMe())) await refreshToken();
      } finally {
        useAuthStore.getState().setLoading(false);
      }
    };
    if (!sessionRestorePromise) {
      sessionRestorePromise = restoreSession().finally(() => { sessionRestorePromise = null; });
    }

    return () => {
      window.removeEventListener('reliefnet:auth-refreshed', onAuthRefreshed);
      window.removeEventListener('reliefnet:auth-expired', onAuthExpired);
    };
  }, []);

  return children;
};

