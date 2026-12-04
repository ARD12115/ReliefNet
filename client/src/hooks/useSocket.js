import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import {
  subscribeToInventory,
  subscribeToRequests,
  subscribeToTransfers,
  subscribeToAllInventory,
  subscribeToAllRequests,
  subscribeToAllTransfers,
  subscribeToAllCamps
} from '../services/supabase';

let isInitialized = false;

export const useSocket = () => {
  const { accessToken, isAuthenticated, user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (isAuthenticated && accessToken) {
      setIsConnected(true);
    } else {
      setIsConnected(false);
    }
  }, [isAuthenticated, accessToken]);

  // Supabase Realtime is connectionless - no explicit connect/disconnect needed.
  // Subscriptions are managed per-hook via subscribeTo* functions.

  return {
    isConnected,
    joinCamp: () => {},
    leaveCamp: () => {}
  };
};

export const useInventorySocket = (campId, callbacks = {}) => {
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!campId) return;

    const channels = [];

    if (callbacks.onInventoryUpdated) {
      channels.push(
        subscribeToInventory(campId, (payload) => {
          setIsConnected(true);
          callbacks.onInventoryUpdated(payload);
        })
      );
    }
    if (callbacks.onInventoryBulkUpdated) {
      channels.push(
        subscribeToInventory(campId, (payload) => {
          setIsConnected(true);
          callbacks.onInventoryBulkUpdated(payload);
        })
      );
    }
    if (callbacks.onInventoryDeleted) {
      channels.push(
        subscribeToInventory(campId, (payload) => {
          setIsConnected(true);
          callbacks.onInventoryDeleted(payload);
        })
      );
    }

    return () => {
      channels.forEach((ch) => ch());
    };
  }, [campId, callbacks]);

  return { isConnected };
};

export const useRequestSocket = (campId, callbacks = {}) => {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!campId) return;

    const channels = [];

    if (callbacks.onRequestCreated) {
      channels.push(
        subscribeToRequests(campId, (payload) => {
          setIsConnected(true);
          callbacks.onRequestCreated(payload);
        })
      );
    }
    if (callbacks.onRequestUpdated) {
      channels.push(
        subscribeToRequests(campId, (payload) => {
          setIsConnected(true);
          callbacks.onRequestUpdated(payload);
        })
      );
    }

    return () => {
      channels.forEach((ch) => ch());
    };
  }, [campId, callbacks]);

  return { isConnected };
};

export const useTransferSocket = (campId, callbacks = {}) => {
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const campIds = campId ? [campId] : [];
    if (user?.role === 'dispatcher' || user?.role === 'admin') {
      // Dispatchers and admins see all transfers
      const allChannel = subscribeToAllTransfers((payload) => {
        setIsConnected(true);
        if (callbacks.onTransferCreated && payload.eventType === 'INSERT') {
          callbacks.onTransferCreated(payload);
        }
        if (callbacks.onTransferUpdated && payload.eventType === 'UPDATE') {
          callbacks.onTransferUpdated(payload);
        }
        if (callbacks.onTransferAssigned && payload.eventType === 'UPDATE') {
          callbacks.onTransferAssigned(payload);
        }
        if (callbacks.onMatchFound && payload.eventType === 'INSERT') {
          callbacks.onMatchFound(payload);
        }
      });
      channels.push(allChannel);
    } else if (campIds.length > 0) {
      // Coordinators see transfers for their camp
      channels.push(
        subscribeToTransfers(campIds, (payload) => {
          setIsConnected(true);
          if (callbacks.onTransferCreated && payload.eventType === 'INSERT') {
            callbacks.onTransferCreated(payload);
          }
          if (callbacks.onTransferUpdated && payload.eventType === 'UPDATE') {
            callbacks.onTransferUpdated(payload);
          }
          if (callbacks.onTransferAssigned && payload.eventType === 'UPDATE') {
            callbacks.onTransferAssigned(payload);
          }
          if (callbacks.onMatchFound && payload.eventType === 'INSERT') {
            callbacks.onMatchFound(payload);
          }
        })
      );
    }

    return () => {
      channels.forEach((ch) => ch());
    };
  }, [campId, user, callbacks]);

  return { isConnected };
};

export const useAdminSocket = (callbacks = {}) => {
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (user?.role !== 'admin') return;

    const channels = [];

    if (callbacks.onInventoryUpdated) {
      channels.push(
        subscribeToAllInventory((payload) => {
          setIsConnected(true);
          callbacks.onInventoryUpdated(payload);
        })
      );
    }
    if (callbacks.onRequestCreated) {
      channels.push(
        subscribeToAllRequests((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'INSERT') {
            callbacks.onRequestCreated(payload);
          }
        })
      );
    }
    if (callbacks.onRequestUpdated) {
      channels.push(
        subscribeToAllRequests((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'UPDATE') {
            callbacks.onRequestUpdated(payload);
          }
        })
      );
    }
    if (callbacks.onTransferCreated) {
      channels.push(
        subscribeToAllTransfers((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'INSERT') {
            callbacks.onTransferCreated(payload);
          }
        })
      );
    }
    if (callbacks.onTransferUpdated) {
      channels.push(
        subscribeToAllTransfers((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'UPDATE') {
            callbacks.onTransferUpdated(payload);
          }
        })
      );
    }
    if (callbacks.onCampCreated) {
      channels.push(
        subscribeToAllCamps((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'INSERT') {
            callbacks.onCampCreated(payload);
          }
        })
      );
    }
    if (callbacks.onCampUpdated) {
      channels.push(
        subscribeToAllCamps((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'UPDATE') {
            callbacks.onCampUpdated(payload);
          }
        })
      );
    }
    if (callbacks.onStatsUpdated) {
      // Stats are derived data; refetch on any table change
      channels.push(
        subscribeToAllInventory(() => {
          setIsConnected(true);
          callbacks.onStatsUpdated();
        })
      );
      channels.push(
        subscribeToAllRequests(() => {
          setIsConnected(true);
          callbacks.onStatsUpdated();
        })
      );
      channels.push(
        subscribeToAllTransfers(() => {
          setIsConnected(true);
          callbacks.onStatsUpdated();
        })
      );
    }

    return () => {
      channels.forEach((ch) => ch());
    };
  }, [user, callbacks]);

  return { isConnected };
};

export const useDispatcherSocket = (callbacks = {}) => {
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (user?.role !== 'dispatcher') return;

    const channels = [];

    if (callbacks.onRequestCreated) {
      channels.push(
        subscribeToAllRequests((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'INSERT') {
            callbacks.onRequestCreated(payload);
          }
        })
      );
    }
    if (callbacks.onRequestUpdated) {
      channels.push(
        subscribeToAllRequests((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'UPDATE') {
            callbacks.onRequestUpdated(payload);
          }
        })
      );
    }
    if (callbacks.onTransferCreated) {
      channels.push(
        subscribeToAllTransfers((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'INSERT') {
            callbacks.onTransferCreated(payload);
          }
        })
      );
    }
    if (callbacks.onTransferUpdated) {
      channels.push(
        subscribeToAllTransfers((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'UPDATE') {
            callbacks.onTransferUpdated(payload);
          }
        })
      );
    }
    if (callbacks.onTransferAssigned) {
      channels.push(
        subscribeToAllTransfers((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'UPDATE') {
            callbacks.onTransferAssigned(payload);
          }
        })
      );
    }
    if (callbacks.onMatchFound) {
      channels.push(
        subscribeToAllTransfers((payload) => {
          setIsConnected(true);
          if (payload.eventType === 'INSERT') {
            callbacks.onMatchFound(payload);
          }
        })
      );
    }

    return () => {
      channels.forEach((ch) => ch());
    };
  }, [user, callbacks]);

  return { isConnected };
};
