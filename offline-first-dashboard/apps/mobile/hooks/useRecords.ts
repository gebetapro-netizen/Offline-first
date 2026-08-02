import { useCallback } from 'react'
import { useCell, useRow, useSortedRowIds, useStore } from 'tinybase/ui-react'
import {
  newRecordId,
  newMutationId,
  RecordRow,
  RecordSyncState,
  STORE_LOCAL,
  TABLE_DIRTY,
  TABLE_RECORDS,
} from '../lib/schema'
import { useSyncStatus } from './useSyncContext'

/** Newest first. Tombstones stay in the list so they can replicate safely. */
export function useRecordIds(): string[] {
  return useSortedRowIds(TABLE_RECORDS, 'createdAt', true)
}

export function useRecord(rowId: string) {
  return useRow(TABLE_RECORDS, rowId) as Partial<RecordRow>
}

/**
 * Per-row badge state. Pending mutations are deliberately not cleared merely
 * because the TinyBase synchronizer becomes idle; the protocol does not expose
 * a row-level server acknowledgement.
 */
export function useRecordSyncState(rowId: string): RecordSyncState {
  const isDirty = useCell(TABLE_DIRTY, rowId, 'dirty', STORE_LOCAL) as boolean | undefined
  const { isOnline, isSyncing } = useSyncStatus()

  if (!isDirty) return 'synced'
  if (isSyncing) return 'syncing'
  return isOnline ? 'pending' : 'local'
}

export function useRecordActions() {
  const store = useStore()
  const localStore = useStore(STORE_LOCAL)

  const createRecord = useCallback(
    (input: Pick<RecordRow, 'title' | 'body' | 'amount'>) => {
      if (!store || !localStore) return
      const id = newRecordId()
      const mutationId = newMutationId()
      const now = Date.now()

      // Optimistic by construction: the write lands in the local MergeableStore
      // (and SQLite via autosave) immediately, and the CRDT replays it to the
      // server whenever the socket next comes up.
      store.setRow(TABLE_RECORDS, id, {
        ...input,
        createdAt: now,
        updatedAt: now,
        mutationId,
        origin: 'mobile',
      } satisfies RecordRow)

      localStore.setRow(TABLE_DIRTY, id, {
        dirty: true,
        rowId: id,
        operation: 'upsert',
        mutationId,
        queuedAt: now,
        attempts: 0,
      })
      return id
    },
    [store, localStore],
  )

  const deleteRecord = useCallback(
    (rowId: string) => {
      if (!store || !localStore) return
      const existing = store.getRow(TABLE_RECORDS, rowId) as Partial<RecordRow>
      if (!existing.title && !existing.body && existing.amount === undefined) return

      const mutationId = newMutationId()
      const now = Date.now()
      // Never remove the row before the CRDT has had a chance to replicate the
      // delete. The tombstone is deliberately retained for later GC.
      store.setRow(TABLE_RECORDS, rowId, {
        ...existing,
        title: existing.title ?? '',
        body: existing.body ?? '',
        amount: existing.amount ?? 0,
        createdAt: existing.createdAt ?? now,
        updatedAt: now,
        mutationId,
        deletedAt: now,
        origin: existing.origin ?? 'mobile',
      } satisfies RecordRow)
      localStore.setRow(TABLE_DIRTY, rowId, {
        dirty: true,
        rowId,
        operation: 'delete',
        mutationId,
        queuedAt: now,
        attempts: 0,
      })
    },
    [store, localStore],
  )

  return { createRecord, deleteRecord }
}
