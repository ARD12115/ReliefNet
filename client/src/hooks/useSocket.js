import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';

// Supabase realtime removed — JWT-only auth backed by Neon DB.
// These hooks are no-op stubs kept so existing page imports don't break.
// Realtime is handled by client-side re-fetch on page load per TRD.

export const useSocket = () => {
  const { accessToken, isAuthenticated } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (isAuthenticated && accessToken) {
      setIsConnected(true);
    } else {
      setIsConnected(false);
    }
  }, [isAuthenticated, accessToken]);

  return {
    isConnected,
    joinCamp: () => {},
    leaveCamp: () => {}
  };
};

export const useInventorySocket = (campId, callbacks = {}) => {
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    setIsConnected(Boolean(campId));
  }, [campId]);
  return { isConnected };
};

export const useRequestSocket = (campId, callbacks = {}) => {
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    setIsConnected(Boolean(campId));
  }, [campId]);
  return { isConnected };
};

export const useTransferSocket = (campId, callbacks = {}) => {
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    setIsConnected(Boolean(campId));
  }, [campId]);
  return { isConnected };
};

export const useAdminSocket = (callbacks = {}) => {
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    setIsConnected(true);
  }, []);
  return { isConnected };
};

export const useDispatcherSocket = (callbacks = {}) => {
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    setIsConnected(true);
  }, []);
  return { isConnected };
};
