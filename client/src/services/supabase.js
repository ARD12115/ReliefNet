import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let supabase;
if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL or Anon Key not configured. Realtime features will be disabled.');
} else {
  supabase = createClient(supabaseUrl, supabaseAnonKey);
}
export { supabase };

/**
 * Subscribe to realtime changes on a Supabase table.
 * Calls the callback whenever a row is inserted, updated, or deleted matching the filter.
 * Returns an unsubscribe function.
 */
export function subscribeToTable(
  table,
  { event = '*', filter, callback }
) {
  if (!supabaseUrl || !supabaseAnonKey) {
    return () => {};
  }

  let channel = supabase.channel(`${table}-realtime`);

  channel = channel.on(
    'postgres_changes',
    {
      event,
      schema: 'public',
      table,
      ...(filter ? { filter } : {})
    },
    (payload) => {
      callback(payload);
    }
  );

  channel.subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribe to inventory changes for a specific camp.
 */
export function subscribeToInventory(campId, callback) {
  return subscribeToTable('inventory_items', {
    event: '*',
    filter: `campId=eq.${campId}`,
    callback
  });
}

/**
 * Subscribe to request changes for a specific camp.
 */
export function subscribeToRequests(campId, callback) {
  return subscribeToTable('requests', {
    event: '*',
    filter: `campId=eq.${campId}`,
    callback
  });
}

/**
 * Subscribe to transfer changes for specific camps (from or to).
 */
export function subscribeToTransfers(campIds, callback) {
  if (!campIds || campIds.length === 0) {
    return () => {};
  }

  const filters = campIds.map((id) => `fromCampId.eq.${id}`).join(',');
  const toFilters = campIds.map((id) => `toCampId.eq.${id}`).join(',');
  const combinedFilter = `or=(${filters},${toFilters})`;

  return subscribeToTable('transfers', {
    event: '*',
    filter: combinedFilter,
    callback
  });
}

/**
 * Subscribe to all inventory changes (admin/dispatcher view).
 */
export function subscribeToAllInventory(callback) {
  return subscribeToTable('inventory_items', { event: '*' }, callback);
}

/**
 * Subscribe to all request changes (admin/dispatcher view).
 */
export function subscribeToAllRequests(callback) {
  return subscribeToTable('requests', { event: '*' }, callback);
}

/**
 * Subscribe to all transfer changes (admin/dispatcher view).
 */
export function subscribeToAllTransfers(callback) {
  return subscribeToTable('transfers', { event: '*' }, callback);
}

/**
 * Subscribe to all camp changes (admin view).
 */
export function subscribeToAllCamps(callback) {
  return subscribeToTable('camps', { event: '*' }, callback);
}
