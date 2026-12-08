import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import {
  subscribeToInventory,
  subscribeToRequests,
  subscribeToTransfers,
  subscribeToAllInventory,
  subscribeToAllRequests,
  subscribeToAllTransfers,
  subscribeToAllCamps
} from '../services/realtime';

const useLatest = (value) => {
  const ref = useRef(value);
  ref.current = value;
  return ref;
};

export const useSocket = () => {
  const { isAuthenticated } = useAuthStore();
  return { isConnected: isAuthenticated, joinCamp: () => {}, leaveCamp: () => {} };
};

export const useInventorySocket = (campId, callbacks = {}) => {
  const callbackRef = useLatest(callbacks);
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    if (!campId) { setIsConnected(false); return undefined; }
    const unsubscribe = subscribeToInventory(campId, (payload) => {
      setIsConnected(true);
      const names = payload.eventType === 'DELETE'
        ? ['onInventoryDeleted', 'onInventoryUpdated']
        : ['onInventoryUpdated', 'onInventoryBulkUpdated'];
      for (const name of names) callbackRef.current[name]?.(payload);
    });
    setIsConnected(true);
    return () => { unsubscribe(); setIsConnected(false); };
  }, [campId]);
  return { isConnected };
};

export const useRequestSocket = (campId, callbacks = {}) => {
  const callbackRef = useLatest(callbacks);
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    if (!campId) { setIsConnected(false); return undefined; }
    const unsubscribe = subscribeToRequests(campId, (payload) => {
      setIsConnected(true);
      for (const name of ['onRequestCreated', 'onRequestUpdated']) callbackRef.current[name]?.(payload);
    });
    setIsConnected(true);
    return () => { unsubscribe(); setIsConnected(false); };
  }, [campId]);
  return { isConnected };
};

export const useTransferSocket = (campId, callbacks = {}) => {
  const callbackRef = useLatest(callbacks);
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    const isNetworkRole = ['dispatcher', 'admin'].includes(user?.role);
    const unsubscribe = isNetworkRole
      ? subscribeToAllTransfers((payload) => dispatchTransferCallbacks(payload, callbackRef))
      : campId ? subscribeToTransfers([campId], (payload) => dispatchTransferCallbacks(payload, callbackRef)) : () => {};
    setIsConnected(Boolean(isNetworkRole || campId));
    return () => { unsubscribe(); setIsConnected(false); };
  }, [campId, user?.role]);
  return { isConnected };
};

const dispatchTransferCallbacks = (payload, callbackRef) => {
  const names = payload.eventType === 'INSERT'
    ? ['onTransferCreated', 'onMatchFound']
    : ['onTransferUpdated', 'onTransferAssigned'];
  for (const name of names) callbackRef.current[name]?.(payload);
};

export const useAdminSocket = (callbacks = {}) => {
  const callbackRef = useLatest(callbacks);
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    if (user?.role !== 'admin') { setIsConnected(false); return undefined; }
    const onChange = (payload, name) => {
      setIsConnected(true);
      callbackRef.current[name]?.(payload);
      callbackRef.current.onStatsUpdated?.();
    };
    const unsubscribers = [
      subscribeToAllInventory((payload) => onChange(payload, 'onInventoryUpdated')),
      subscribeToAllRequests((payload) => onChange(payload, payload.eventType === 'INSERT' ? 'onRequestCreated' : 'onRequestUpdated')),
      subscribeToAllTransfers((payload) => onChange(payload, payload.eventType === 'INSERT' ? 'onTransferCreated' : 'onTransferUpdated')),
      subscribeToAllCamps((payload) => onChange(payload, payload.eventType === 'INSERT' ? 'onCampCreated' : 'onCampUpdated'))
    ];
    setIsConnected(true);
    return () => { unsubscribers.forEach((unsubscribe) => unsubscribe()); setIsConnected(false); };
  }, [user?.role]);
  return { isConnected };
};

export const useDispatcherSocket = (callbacks = {}) => {
  const callbackRef = useLatest(callbacks);
  const { user } = useAuthStore();
  const [isConnected, setIsConnected] = useState(false);
  useEffect(() => {
    if (user?.role !== 'dispatcher') { setIsConnected(false); return undefined; }
    const unsubscribers = [
      subscribeToAllRequests((payload) => {
        const name = payload.eventType === 'INSERT' ? 'onRequestCreated' : 'onRequestUpdated';
        callbackRef.current[name]?.(payload);
      }),
      subscribeToAllTransfers((payload) => dispatchTransferCallbacks(payload, callbackRef))
    ];
    setIsConnected(true);
    return () => { unsubscribers.forEach((unsubscribe) => unsubscribe()); setIsConnected(false); };
  }, [user?.role]);
  return { isConnected };
};

