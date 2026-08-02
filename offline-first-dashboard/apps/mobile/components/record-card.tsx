import { memo } from "react"
import { Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { SyncBadge } from "./sync-badge"
import { useRecord, useRecordSyncState } from "../hooks/useRecords"

type Props = {
  rowId: string
  onPress?: (rowId: string) => void
  onLongPress?: (rowId: string) => void
}

function formatTime(ts: number | undefined) {
  if (!ts) return "--:--"
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

/**
 * Subscribes to a single row rather than the whole table, so a merge that
 * touches one record re-renders only that card.
 */
export const RecordCard = memo(function RecordCard({ rowId, onPress, onLongPress }: Props) {
  const record = useRecord(rowId)
  const syncState = useRecordSyncState(rowId)
  const pending = syncState !== "synced"

  if (record.deletedAt) return null

  const railColor =
    syncState === "synced"
      ? "bg-emerald-400"
      : syncState === "syncing"
        ? "bg-sky-400"
        : syncState === "failed"
          ? "bg-red-400"
          : "bg-orange-400"

  return (
    <Pressable
      onPress={() => onPress?.(rowId)}
      onLongPress={() => onLongPress?.(rowId)}
      accessibilityRole="button"
      accessibilityLabel={`${record.title ?? "Untitled"}, ${pending ? "pending sync" : "synced to cloud"}`}
      className="mb-3 flex-row overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 active:opacity-80"
    >
      {/* Sync rail */}
      <View className={`w-1 ${railColor}`} />

      <View className="flex-1 p-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <Text numberOfLines={1} className="text-base font-semibold text-slate-50">
              {record.title ?? "Untitled"}
            </Text>
            <Text numberOfLines={1} className="mt-0.5 text-xs leading-relaxed text-slate-400">
              {record.body ?? "No details"}
            </Text>
          </View>
          <SyncBadge state={syncState} />
        </View>

        <View className="mt-3 flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <Ionicons name="time-outline" size={12} color="#64748b" />
            <Text className="text-[11px] text-slate-500">{formatTime(record.createdAt)}</Text>
          </View>
          <Text className="text-sm font-semibold tabular-nums text-slate-200">
            ${(record.amount ?? 0).toFixed(2)}
          </Text>
        </View>
      </View>
    </Pressable>
  )
})
