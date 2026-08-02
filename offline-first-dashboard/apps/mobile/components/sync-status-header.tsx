import { useEffect, useRef } from "react"
import { Animated, Easing, Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { useSyncStatus } from "../hooks/useSyncContext"

function formatRelative(ts: number | null | undefined) {
  if (!ts) return "never"
  const diff = Math.floor((Date.now() - ts) / 1000)
  if (diff < 60) return "just now"
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  return `${Math.floor(diff / 3600)}h ago`
}

export function SyncStatusHeader() {
  // Reactive read: re-renders on transport changes and on every dirty-row
  // flag/clear in the local store.
  const { isOnline, isSyncing, pendingCount, lastSyncedAt, sync } = useSyncStatus()
  const pulse = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!isSyncing && isOnline) {
      pulse.setValue(0)
      return
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [isSyncing, isOnline, pulse])

  const dotOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] })

  const label = isSyncing ? "Syncing…" : isOnline ? "Online — Synced" : "Offline — Pending"

  return (
    <View className="border-b border-slate-800/70 bg-slate-950 px-5 pb-5 pt-3">
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-slate-500">Field Ops</Text>
          <Text className="mt-1 text-2xl font-bold tracking-tight text-slate-50">Dashboard</Text>
        </View>

        <Pressable
          onPress={() => void sync()}
          accessibilityRole="button"
          accessibilityLabel={`Connection status: ${label}. Tap to retry sync.`}
          className="active:opacity-70"
        >
          <View
            className={`flex-row items-center gap-2 rounded-full border px-3 py-2 ${
              isOnline ? "border-emerald-500/30 bg-emerald-500/10" : "border-orange-500/30 bg-orange-500/10"
            }`}
          >
            <Animated.View
              style={{ opacity: dotOpacity }}
              className={`h-2 w-2 rounded-full ${isOnline ? "bg-emerald-400" : "bg-orange-400"}`}
            />
            <Text className={`text-xs font-semibold ${isOnline ? "text-emerald-300" : "text-orange-300"}`}>
              {label}
            </Text>
            <Ionicons
              name={isOnline ? "cloud-done-outline" : "cloud-offline-outline"}
              size={14}
              color={isOnline ? "#6ee7b7" : "#fdba74"}
            />
          </View>
        </Pressable>
      </View>

      <View className="mt-4 flex-row items-center gap-4">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="time-outline" size={13} color="#64748b" />
          <Text className="text-xs text-slate-500">Last sync {formatRelative(lastSyncedAt)}</Text>
        </View>
        {pendingCount > 0 ? (
          <View className="flex-row items-center gap-1.5 rounded-md bg-orange-500/10 px-2 py-1">
            <Ionicons name="arrow-up-circle-outline" size={13} color="#fdba74" />
            <Text className="text-xs font-medium text-orange-300">
              {pendingCount} record{pendingCount === 1 ? "" : "s"} queued
            </Text>
          </View>
        ) : (
          <View className="flex-row items-center gap-1.5">
            <Ionicons name="checkmark-circle-outline" size={13} color="#34d399" />
            <Text className="text-xs text-slate-500">Queue empty</Text>
          </View>
        )}
      </View>
    </View>
  )
}
