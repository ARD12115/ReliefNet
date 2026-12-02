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
        const { user, accessToken } = response.data.data;
        get().setAuth(user, accessToken);
        return { success: true };
      } catch (error) {
        return { success: false, error: error.response?.data?.message || 'Login failed' };
      } finally {
        set({ isLoading: false });
      }
    },

    register: async (userData) => {
      set({ isLoading: true });
      try {
        const response = await api.post('/auth/register', userData);
        const { user, accessToken } = response.data.data;
        get().setAuth(user, accessToken);
        return { success: true };
      } catch (error) {
        return { success: false, error: error.response?.data?.message || 'Registration failed' };
      } finally {
        set({ isLoading: false });
      }
    },

    logout: async () => {
      try {
        await api.post('/auth/logout');
      } catch (error) {
        console.error('Logout error:', error);
      } finally {
        get().clearAuth();
      }
    },

    refreshToken: async () => {
      try {
        const response = await api.post('/auth/refresh');
        const { accessToken } = response.data.data;
        set({ accessToken });
        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        return true;
      } catch (error) {
        get().clearAuth();
        return false;
      }
    },

    fetchMe: async () => {
      const { accessToken } = get();
      if (!accessToken) {
        const refreshed = await get().refreshToken();
        if (!refreshed) {
          get().clearAuth();
          return false;
        }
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
