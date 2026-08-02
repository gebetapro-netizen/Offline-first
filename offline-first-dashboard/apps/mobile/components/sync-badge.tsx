import { useEffect, useRef } from "react"
import { Animated, Easing, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import type { RecordSyncState } from "../lib/schema"

const VARIANTS: Record<
  RecordSyncState,
  { label: string; wrapper: string; text: string; icon: keyof typeof Ionicons.glyphMap; color: string }
> = {
  local: {
    label: "Local only",
    wrapper: "border-orange-500/30 bg-orange-500/10",
    text: "text-orange-300",
    icon: "phone-portrait-outline",
    color: "#fdba74",
  },
  syncing: {
    label: "Uploading",
    wrapper: "border-sky-500/30 bg-sky-500/10",
    text: "text-sky-300",
    icon: "sync-outline",
    color: "#7dd3fc",
  },
  pending: {
    label: "Pending",
    wrapper: "border-sky-500/30 bg-sky-500/10",
    text: "text-sky-300",
    icon: "time-outline",
    color: "#7dd3fc",
  },
  synced: {
    label: "Cloud",
    wrapper: "border-emerald-500/30 bg-emerald-500/10",
    text: "text-emerald-300",
    icon: "cloud-done-outline",
    color: "#6ee7b7",
  },
  failed: {
    label: "Retry needed",
    wrapper: "border-red-500/30 bg-red-500/10",
    text: "text-red-300",
    icon: "alert-circle-outline",
    color: "#fca5a5",
  },
}

export function SyncBadge({ state }: { state: RecordSyncState }) {
  const variant = VARIANTS[state]
  const spin = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (state !== "syncing") return
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }),
    )
    loop.start()
    return () => loop.stop()
  }, [state, spin])

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] })

  return (
    <View className={`flex-row items-center gap-1 rounded-full border px-2 py-1 ${variant.wrapper}`}>
      <Animated.View style={state === "syncing" ? { transform: [{ rotate }] } : undefined}>
        <Ionicons name={variant.icon} size={11} color={variant.color} />
      </Animated.View>
      <Text className={`text-[10px] font-semibold uppercase tracking-wide ${variant.text}`}>{variant.label}</Text>
    </View>
  )
}
