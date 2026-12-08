import { create } from 'zustand';
import api from '../services/api';
import React from 'react';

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
        await api.post('/auth/logout');
      } catch (error) {
        // Backend may be unreachable; still clear local state
      }
      get().clearAuth();
    },

    refreshToken: async () => {
      try {
        const response = await api.post('/auth/refresh');
        const { data: loginData } = response;
        if (loginData.success && loginData.data) {
          get().setAuth(loginData.data.user, loginData.data.accessToken);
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
    const { fetchMe } = useAuthStore.getState();
    fetchMe();
  }, []);

  return children;
};
