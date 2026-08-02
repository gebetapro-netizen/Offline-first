---
name: Offline dashboard queue
description: Durable mutation and tombstone rules for offline-first record synchronization
---

TinyBase synchronizer idle state is not proof of per-row server acknowledgment. Keep a device-local mutation queue keyed by mutation version, snapshot attempted versions per sync pass, and clear only matching versions. Represent deletes as CRDT tombstones until safe garbage collection.

**Why:** Clearing all dirty rows on idle can silently lose writes, and raw local deletes can be resurrected by a later merge.

**How to apply:** Treat true server acknowledgment as a separate protocol concern if stronger delivery guarantees are needed; the current CRDT version check prevents accidental acknowledgment of edits made during a sync pass.