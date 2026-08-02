import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useRowIds, useValue } from 'tinybase/ui-react'
import {
  STORE_LOCAL,
  TABLE_DIRTY,
  VALUE_LAST_SYNCED_AT,
  type ConnectionState,
} from '../lib/schema'

type SyncContextValue = {
  isOnline: boolean
  isSyncing: boolean
  sync: () => Promise<void>
}

const SyncContext = createContext<SyncContextValue | null>(null)

export function SyncProvider({
  isOnline,
  isSyncing,
  sync,
  children,
}: SyncContextValue & { children: ReactNode }) {
  const value = useMemo(() => ({ isOnline, isSyncing, sync }), [isOnline, isSyncing, sync])
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}

function useSyncContext() {
  const context = useContext(SyncContext)
  if (!context) {
    throw new Error('useSyncContext must be used inside <SyncProvider>')
  }
  return context
}

/**
 * Whole-app sync state, combining transport reachability, synchronizer
 * activity, and the number of rows still flagged dirty in the local store.
 */
export function useSyncStatus() {
  const { isOnline, isSyncing, sync } = useSyncContext()

  // Reactive: re-renders whenever a row is flagged or cleared.
  const dirtyIds = useRowIds(TABLE_DIRTY, STORE_LOCAL)
  const lastSyncedAt = useValue(VALUE_LAST_SYNCED_AT, STORE_LOCAL) as number | undefined

  const pendingCount = dirtyIds.length
  const state: ConnectionState = !isOnline
    ? 'offline'
    : isSyncing || pendingCount > 0
      ? 'syncing'
      : 'online'

  return { state, isOnline, isSyncing, pendingCount, lastSyncedAt, sync }
}
