/**
 * Shared TinyBase schema + id constants.
 *
 * Two stores are used:
 *
 *  - The DEFAULT store is a MergeableStore. It holds the actual records and is
 *    the only store handed to the WsSynchronizer, so every cell in here is
 *    replicated to the Cloudflare Durable Object and merged as a CRDT.
 *
 *  - The LOCAL store (`STORE_LOCAL`) is a plain Store that is persisted to
 *    SQLite but never synchronized. It holds a durable mutation queue which
 *    must stay device-local -- if it were in the mergeable store, another
 *    device would receive our pending flags and retry metadata.
 */

export const STORE_LOCAL = 'local'

/** Tables in the synchronized (mergeable) store. */
export const TABLE_RECORDS = 'records'

/** Tables in the local-only store. */
export const TABLE_DIRTY = 'mutations'

/** Values in the local-only store. */
export const VALUE_LAST_SYNCED_AT = 'lastSyncedAt'
export const VALUE_LAST_SYNC_ATTEMPT_AT = 'lastSyncAttemptAt'

export type RecordRow = {
  title: string
  body: string
  amount: number
  createdAt: number
  updatedAt: number
  /** Stable id for the local mutation that last changed this row. */
  mutationId: string
  /** A tombstone timestamp. Tombstoned rows remain in the CRDT until GC. */
  deletedAt?: number
  /** Device that authored the row, useful for debugging merges. */
  origin: string
}

export type MutationRow = {
  rowId: string
  operation: 'upsert' | 'delete'
  mutationId: string
  queuedAt: number
  attempts: number
  lastAttemptAt?: number
}

/**
 * Derived, per-row sync state. This is *not* stored -- it is computed from the
 * local dirty table plus the live connection state.
 */
export type RecordSyncState = 'local' | 'pending' | 'syncing' | 'synced' | 'failed'

/** Whole-app connection state shown in the header. */
export type ConnectionState = 'online' | 'offline' | 'syncing'

export const newMutationId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const newRecordId = newMutationId
