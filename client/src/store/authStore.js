import { create } from 'zustand';
import { supabase } from '../services/supabase';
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
        // Try Supabase first (may be unreachable in some environments)
        if (supabase) {
          try {
            const { data, error } = await supabase.auth.signInWithPassword({
              email,
              password,
            });
            if (error) throw error;
            const { user, session } = data;
            if (!session?.access_token) throw new Error('No session returned');
            await get().syncProfile(user.id, session.access_token);
            return { success: true };
          } catch (supabaseError) {
            // DNS/network errors mean Supabase is unreachable — fall back immediately
            const isNetworkError =
              supabaseError?.message?.includes('ERR_NAME_NOT_RESOLVED') ||
              supabaseError?.message?.includes('fetch failed') ||
              supabaseError?.message?.includes('net::') ||
              supabaseError?.status === 0;
            if (!isNetworkError) throw supabaseError;
            console.warn('Supabase unreachable, falling back to JWT login');
          }
        }
        // Fallback to JWT backend login
        try {
          const response = await api.post('/auth/login', { email, password });
          const { data: loginData } = response;
          if (loginData.success && loginData.data) {
            get().setAuth(loginData.data.user, loginData.data.accessToken);
            return { success: true };
          }
          throw new Error(loginData?.message || 'JWT login failed');
        } catch (jwtError) {
          return { success: false, error: jwtError.message || 'Login failed' };
        }
      } finally {
        set({ isLoading: false });
      }
    },

    register: async (userData) => {
      const { name, email, password, role, campId, phone } = userData;
      set({ isLoading: true });
      try {
        // Try Supabase first (may be unreachable in some environments)
        if (supabase) {
          try {
            const { data, error } = await supabase.auth.signUp({
              email,
              password,
              options: {
                data: { name, role, campId, phone },
              },
            });
            if (error) throw error;
            const { user, session } = data;
            if (session?.access_token) {
              await get().syncProfile(user.id, session.access_token);
            }
            return { success: true };
          } catch (supabaseError) {
            const isNetworkError =
              supabaseError?.message?.includes('ERR_NAME_NOT_RESOLVED') ||
              supabaseError?.message?.includes('fetch failed') ||
              supabaseError?.message?.includes('net::') ||
              supabaseError?.status === 0;
            if (!isNetworkError) throw supabaseError;
            console.warn('Supabase unreachable, registration via Supabase unavailable');
            return { success: false, error: 'Supabase unreachable. Please try again later.' };
          }
        }
        return { success: false, error: 'Supabase not configured' };
      } catch (error) {
        return { success: false, error: error.message || 'Registration failed' };
      } finally {
        set({ isLoading: false });
      }
    },

    logout: async () => {
      try {
        await supabase.auth.signOut();
      } catch (error) {
        console.error('Logout error:', error);
      } finally {
        get().clearAuth();
      }
    },

    /**
     * Notify the backend of a Supabase-authenticated user so it can
     * look up or create the backend profile (role, camp, etc.).
     */
    syncProfile: async (supabaseAuthId, accessToken) => {
      try {
        const response = await api.post(
          '/auth/supabase-callback',
          { supabaseAuthId },
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        const { user, accessToken: backendToken } = response.data.data;
        get().setAuth(user, backendToken || accessToken);
        return true;
      } catch (error) {
        const { data: { user: supaUser } } = await supabase.auth.getUser();
        get().setAuth(
          {
            id: supaUser.id,
            email: supaUser.email,
            name: supaUser.user_metadata?.name || '',
            role: null,
            campId: null,
          },
          accessToken
        );
        return false;
      }
    },

    refreshToken: async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        const { session } = data;
        if (!session?.access_token) return false;
        await get().syncProfile(session.user.id, session.access_token);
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

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        if (session?.access_token) {
          await get().syncProfile(session.user.id, session.access_token);
        }
      } else if (event === 'SIGNED_OUT') {
        get().clearAuth();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return children;
}