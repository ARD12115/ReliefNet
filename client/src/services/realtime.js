import api from './api';

const resources = {
  inventory_items: { url: '/inventory', key: 'items' },
  requests: { url: '/requests', key: 'requests' },
  transfers: { url: '/transfers', key: 'transfers' },
  camps: { url: '/camps', key: 'camps' }
};
const pollers = new Map();
const POLL_INTERVAL_MS = 4000;

const getRows = async (table, filter) => {
  const resource = resources[table];
  if (!resource) return [];

  const campMatch = filter?.match(/campId=eq\.([\w-]+)/);
  const params = { limit: 100 };
  if (campMatch && ['inventory_items', 'requests'].includes(table)) params.campId = campMatch[1];

  if (table === 'transfers' && filter?.startsWith('or=')) {
    const campIds = [...new Set([...filter.matchAll(/(?:fromCampId|toCampId)\.eq\.([\w-]+)/g)].map((m) => m[1]))];
    if (campIds.length) {
      const results = await Promise.all(campIds.flatMap((campId) => [
        api.get(resource.url, { params: { ...params, fromCampId: campId } }),
        api.get(resource.url, { params: { ...params, toCampId: campId } })
      ]));
      return [...new Map(results.flatMap((result) => result.data?.data?.[resource.key] || []).map((row) => [row.id, row])).values()];
    }
  }

  const response = await api.get(resource.url, { params });
  return response.data?.data?.[resource.key] || [];
};

const emit = (poller, eventType, current, previous) => {
  for (const listener of poller.listeners) {
    if (listener.event !== '*' && listener.event !== eventType) continue;
    try {
      listener.callback({ eventType, new: current || {}, old: previous || {} });
    } catch (error) {
      console.error('Polling subscriber failed:', error);
    }
  }
};

const poll = async (table, filter, poller) => {
  try {
    const rows = await getRows(table, filter);
    const next = new Map(rows.map((row) => [row.id, row]));
    if (poller.snapshot === null) {
      poller.snapshot = next;
      return;
    }

    for (const [id, row] of next) {
      const previous = poller.snapshot.get(id);
      if (!previous) emit(poller, 'INSERT', row, null);
      else if (JSON.stringify(previous) !== JSON.stringify(row)) emit(poller, 'UPDATE', row, previous);
    }
    for (const [id, row] of poller.snapshot) {
      if (!next.has(id)) emit(poller, 'DELETE', null, row);
    }
    poller.snapshot = next;
  } catch {
    // A failed poll is retried on the next interval; page-level fetches show API errors.
  }
};

export const subscribeToTable = (table, { event = '*', filter, callback }) => {
  if (typeof callback !== 'function' || !resources[table]) return () => {};
  const key = `${table}:${filter || 'all'}`;
  let poller = pollers.get(key);
  if (!poller) {
    poller = { listeners: new Set(), snapshot: null, timer: null };
    pollers.set(key, poller);
    poll(table, filter, poller);
    poller.timer = setInterval(() => poll(table, filter, poller), POLL_INTERVAL_MS);
  }

  const listener = { event, callback };
  poller.listeners.add(listener);
  return () => {
    poller.listeners.delete(listener);
    if (!poller.listeners.size) {
      clearInterval(poller.timer);
      pollers.delete(key);
    }
  };
};

export const subscribeToInventory = (campId, callback) => subscribeToTable('inventory_items', {
  filter: campId ? `campId=eq.${campId}` : undefined, callback
});

export const subscribeToRequests = (campId, callback) => subscribeToTable('requests', {
  filter: campId ? `campId=eq.${campId}` : undefined, callback
});

export const subscribeToTransfers = (campIds, callback) => {
  if (!campIds?.length) return () => {};
  const ids = [...new Set(campIds)];
  const filter = `or=(${ids.map((id) => `fromCampId.eq.${id}`).join(',')},${ids.map((id) => `toCampId.eq.${id}`).join(',')})`;
  return subscribeToTable('transfers', { filter, callback });
};

export const subscribeToAllInventory = (callback) => subscribeToTable('inventory_items', { callback });
export const subscribeToAllRequests = (callback) => subscribeToTable('requests', { callback });
export const subscribeToAllTransfers = (callback) => subscribeToTable('transfers', { callback });
export const subscribeToAllCamps = (callback) => subscribeToTable('camps', { callback });

