import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import { openDatabaseSync } from 'expo-sqlite'
import { createMergeableStore, createStore, type MergeableStore, type Store } from 'tinybase'
import { createExpoSqlitePersister } from 'tinybase/persisters/persister-expo-sqlite'
import {
  createWsSynchronizer,
  type WsSynchronizer,
} from 'tinybase/synchronizers/synchronizer-ws-client'
import {
  TABLE_DIRTY,
  TABLE_RECORDS,
  VALUE_LAST_SYNCED_AT,
  VALUE_LAST_SYNC_ATTEMPT_AT,
} from '../lib/schema'

const SYNC_SERVER = process.env.EXPO_PUBLIC_SYNC_SERVER
const SYNC_TOKEN = process.env.EXPO_PUBLIC_SYNC_TOKEN

/** TinyBase status codes: 0 idle, 1 loading, 2 saving. */
type Status = 0 | 1 | 2

export type LocalStore = {
  /** MergeableStore holding the replicated records. */
  store: MergeableStore
  /** Plain Store holding device-local sync metadata. */
  localStore: Store
  isReady: boolean
  isOnline: boolean
  /** True while the synchronizer is actively pushing or pulling. */
  isSyncing: boolean
  /** Force a reconnect + full sync. Resolves when the pass completes. */
  sync: () => Promise<void>
}

export function useLocalStore(roomId: string): LocalStore {
  // Stores are created once and never recreated -- a new identity here would
  // remount every consumer of the Provider below it.
  const store = useMemo(() => createMergeableStore(), [])
  const localStore = useMemo(() => createStore(), [])

  const [isReady, setIsReady] = useState(false)
  const [isOnline, setIsOnline] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)

  const synchronizerRef = useRef<WsSynchronizer<WebSocket> | null>(null)
  const pendingSyncRef = useRef(false)
  const syncListenerRef = useRef<string | null>(null)

  const acknowledgeCompletedMutations = useCallback(
    (attemptedMutations: Map<string, string>) => {
      if (!pendingSyncRef.current) return
      for (const [rowId, attemptedMutationId] of attemptedMutations) {
      const mutation = localStore.getRow(TABLE_DIRTY, rowId)
      const record = store.getRow(TABLE_RECORDS, rowId)
      // A mutation is safe to remove from the retry queue only when the
      // completed TinyBase exchange still contains the exact mutation version
      // we attempted. If another device won the merge, leave it queued.
      if (
        mutation.mutationId === attemptedMutationId &&
        record.mutationId === attemptedMutationId
      ) {
        localStore.delRow(TABLE_DIRTY, rowId)
      }
    }
    if (localStore.getRowIds(TABLE_DIRTY).length === 0) {
      localStore.setValue(VALUE_LAST_SYNCED_AT, Date.now())
    }
    pendingSyncRef.current = false
    },
    [localStore, store],
  )

  const createAuthenticatedWebSocket = useCallback(() => {
    if (!SYNC_SERVER || !SYNC_TOKEN) {
      throw new Error(
        'Missing EXPO_PUBLIC_SYNC_SERVER or EXPO_PUBLIC_SYNC_TOKEN configuration',
      )
    }
    // React Native supports handshake headers as the third constructor
    // argument. The server intentionally does not accept a URL query token.
    const NativeWebSocket = WebSocket as unknown as new (
      url: string,
      protocols?: string | string[],
      options?: { headers?: Record<string, string> },
    ) => WebSocket
    return new NativeWebSocket(`${SYNC_SERVER.replace(/\/+$/, '')}/${roomId}`, [], {
      headers: { Authorization: `Bearer ${SYNC_TOKEN}` },
    })
  }, [roomId])

  const createSynchronizer = useCallback(async () => {
    const synchronizer = await createWsSynchronizer(
      store,
      createAuthenticatedWebSocket(),
      5,
      undefined,
      undefined,
      () => {
        pendingSyncRef.current = false
      },
    )
    return synchronizer
  }, [createAuthenticatedWebSocket, store])

  useEffect(() => {
    let disposed = false
    const listenerIds: string[] = []

    // Persisters and the synchronizer are torn down in reverse order on unmount.
    let recordsPersister: Awaited<ReturnType<typeof startPersistence>>['recordsPersister']
    let metaPersister: Awaited<ReturnType<typeof startPersistence>>['metaPersister']

    async function startPersistence() {
      const db = openDatabaseSync(`${roomId}.db`)

      // MergeableStore only supports JSON serialization, so we pass a table
      // name rather than a tabular DatabasePersisterConfig.
      const recordsPersister = createExpoSqlitePersister(store, db, 'records_json')
      const metaPersister = createExpoSqlitePersister(localStore, db, 'local_meta_json')

      // Load from disk first so the UI paints cached data before the socket
      // is even attempted, then keep saving on every subsequent mutation.
      await recordsPersister.load()
      await recordsPersister.startAutoSave()
      await metaPersister.load()
      await metaPersister.startAutoSave()

      return { recordsPersister, metaPersister }
    }

    async function startSync() {
      if (disposed) return
      try {
        pendingSyncRef.current = true
        localStore.setValue(VALUE_LAST_SYNC_ATTEMPT_AT, Date.now())
        const attemptedMutations = new Map(
          localStore
            .getRowIds(TABLE_DIRTY)
            .map((rowId) => [rowId, localStore.getRow(TABLE_DIRTY, rowId).mutationId] as const)
            .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
        )
        const synchronizer = await createSynchronizer()

        if (disposed) {
          await synchronizer.destroy()
          return
        }

        // Surface push/pull activity so the header can show "Syncing...".
        const listenerId = synchronizer.addStatusListener((_synchronizer, status: Status) => {
            const busy = status !== 0
            setIsSyncing(busy)
          })
        syncListenerRef.current = listenerId
        listenerIds.push(listenerId)

        await synchronizer.startSync()
        acknowledgeCompletedMutations(attemptedMutations)
        synchronizerRef.current = synchronizer
      } catch {
        // Offline at launch is an expected state, not an error: the persisted
        // store is already loaded, so we simply retry when NetInfo reconnects.
        synchronizerRef.current = null
      }
    }

    ;(async () => {
      const persisters = await startPersistence()
      recordsPersister = persisters.recordsPersister
      metaPersister = persisters.metaPersister
      if (disposed) return
      setIsReady(true)
      await startSync()
    })()

    return () => {
      disposed = true
      listenerIds.forEach((id) => synchronizerRef.current?.delListener(id))
      void synchronizerRef.current?.destroy()
      synchronizerRef.current = null
      void recordsPersister?.destroy()
      void metaPersister?.destroy()
    }
  }, [acknowledgeCompletedMutations, createSynchronizer, roomId, store, localStore])

  const sync = useCallback(async () => {
    const existing = synchronizerRef.current
    if (existing) {
      pendingSyncRef.current = true
      localStore.setValue(VALUE_LAST_SYNC_ATTEMPT_AT, Date.now())
      const attemptedMutations = new Map(
        localStore
          .getRowIds(TABLE_DIRTY)
          .map((rowId) => [rowId, localStore.getRow(TABLE_DIRTY, rowId).mutationId] as const)
          .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
      )
      await existing.startSync()
      acknowledgeCompletedMutations(attemptedMutations)
      return
    }
    // The socket died while offline; build a fresh one.
    try {
      pendingSyncRef.current = true
      localStore.setValue(VALUE_LAST_SYNC_ATTEMPT_AT, Date.now())
      const attemptedMutations = new Map(
        localStore
          .getRowIds(TABLE_DIRTY)
          .map((rowId) => [rowId, localStore.getRow(TABLE_DIRTY, rowId).mutationId] as const)
          .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
      )
      const synchronizer = await createSynchronizer()
      const listenerId = synchronizer.addStatusListener((_synchronizer, status: Status) => {
        setIsSyncing(status !== 0)
      })
      syncListenerRef.current = listenerId
      await synchronizer.startSync()
      acknowledgeCompletedMutations(attemptedMutations)
      synchronizerRef.current = synchronizer
    } catch {
      // Still unreachable -- stay in offline mode.
    }
  }, [acknowledgeCompletedMutations, createSynchronizer, localStore])

  // Reconnect on transport recovery. NetInfo fires on cell/wifi changes.
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false)
      setIsOnline((wasOnline) => {
        if (online && !wasOnline) void sync()
        return online
      })
    })
    return unsubscribe
  }, [sync])

  // Reconnect when the app returns from the background, where the OS will have
  // silently killed the WebSocket.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && isOnline) void sync()
    })
    return () => subscription.remove()
  }, [isOnline, sync])

  return { store, localStore, isReady, isOnline, isSyncing, sync }
}
